function authorize(...roles) {
  return (req, res, next) => {
    const role = req.headers["x-user-role"];
    if (!roles.includes(role)) {
      return res.status(403).json({ error: "Insufficient permissions" });
    }
    next();
  };
}

module.exports = authorize;
