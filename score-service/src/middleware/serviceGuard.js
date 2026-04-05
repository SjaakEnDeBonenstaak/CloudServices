function serviceGuard(req, res, next) {
  if (req.headers["x-service-token"] !== process.env.SERVICE_TOKEN) {
    return res.status(403).json({ error: "Direct access not allowed. Use the API Gateway." });
  }
  next();
}

module.exports = serviceGuard;
