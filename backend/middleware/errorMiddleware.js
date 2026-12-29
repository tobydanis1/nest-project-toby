function notFound(req, res, next) {
  const err = new Error(`Route not found: ${req.originalUrl}`);
  err.statusCode = 404;
  next(err);
}

function errorHandler(err, req, res, _next) {
  const status = err.statusCode || (res.statusCode >= 400 ? res.statusCode : 500);
  res.status(status).json({
    message: err.message || "Internal server error",
  });
}

function requireAdminKey(req, res, next) {
  const expected = process.env.ADMIN_KEY;
  if (!expected) {
    return res.status(500).json({ message: "ADMIN_KEY is not configured on the server" });
  }
  const provided = req.headers["x-admin-key"];
  if (!provided || provided !== expected) {
    return res.status(401).json({ message: "Invalid or missing admin key" });
  }
  next();
}

module.exports = { notFound, errorHandler, requireAdminKey };
