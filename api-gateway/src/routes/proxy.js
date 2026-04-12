const { createProxyMiddleware } = require("http-proxy-middleware");
const CircuitBreaker = require("opossum");

const SERVICES = {
  "/auth":        process.env.AUTH_SERVICE_URL,
  "/targets":     process.env.TARGET_SERVICE_URL,
  "/submissions": process.env.SUBMISSION_SERVICE_URL,
  "/scores":      process.env.SCORE_SERVICE_URL,
  "/contests":    process.env.CLOCK_SERVICE_URL,
};

const BREAKER_OPTIONS = {
  timeout: 5000,
  errorThresholdPercentage: 50,
  resetTimeout: 10000,
};

function buildProxies(app) {
  for (const [prefix, target] of Object.entries(SERVICES)) {
    const proxy = createProxyMiddleware({
      target,
      changeOrigin: true,
      pathRewrite: (path) => `${prefix}${path}`,
      on: {
        proxyReq(proxyReq) {
          proxyReq.setHeader("x-service-token", process.env.SERVICE_TOKEN);
        },
      },
    });

    const breaker = new CircuitBreaker(
      (req, res, next) => proxy(req, res, next),
      BREAKER_OPTIONS
    );

    breaker.fallback((req, res) => {
      res.status(503).json({ error: `Service ${prefix} temporarily unavailable` });
    });

    app.use(prefix, (req, res, next) => {
      breaker.fire(req, res, next).catch(() => {
        res.status(503).json({ error: `Service ${prefix} temporarily unavailable` });
      });
    });
  }
}

module.exports = buildProxies;
