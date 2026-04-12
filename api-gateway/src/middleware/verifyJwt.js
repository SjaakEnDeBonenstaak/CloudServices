const jwt = require("jsonwebtoken");

const PUBLIC_ROUTES = [
  { method: "POST", path: "/auth/register" },
  { method: "POST", path: "/auth/login" },
];

function verifyJwt(req, res, next) {
  const isPublic = PUBLIC_ROUTES.some(
    (r) => r.method === req.method && req.path.startsWith(r.path)
  );
  if (isPublic) return next();

  const header = req.headers["authorization"];
  if (!header || !header.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Missing or invalid Authorization header" });
  }

  const token = header.slice(7);
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.headers["x-user-id"] = payload.sub;
    req.headers["x-user-role"] = payload.role;
    if (payload.email) req.headers["x-user-email"] = payload.email;
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired token" });
  }
}

module.exports = verifyJwt;
