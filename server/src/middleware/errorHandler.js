// Handles requests that don't match any defined route.
function notFoundHandler(req, res, next) {
  res.status(404).json({
    error: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

// Centralized Express error-handling middleware (must have 4 parameters).
// Any error passed to next(err) — or thrown synchronously — lands here.
function errorHandler(err, req, res, next) {
  // Expected application errors thrown via AppError
  if (err.statusCode) {
    const body = { error: err.message };
    if (err.details) {
      body.details = err.details;
    }
    return res.status(err.statusCode).json(body);
  }

  // Invalid JSON syntax sent in request body
  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return res.status(400).json({ error: "Invalid JSON payload" });
  }

  // Prisma unique constraint error (fallback for race conditions)
  if (err.code === "P2002") {
    const fields = Array.isArray(err.meta?.target)
      ? err.meta.target.join(", ")
      : "field";
    return res.status(409).json({
      error: `A record with that ${fields} already exists`,
    });
  }

  // JWT errors
  if (err.name === "JsonWebTokenError" || err.name === "TokenExpiredError") {
    return res.status(401).json({ error: "Invalid or expired token" });
  }

  // Unexpected errors: log details on the server, send a safe message to clients
  console.error("Unhandled error:", err);
  return res.status(500).json({ error: "Internal server error" });
}

module.exports = { notFoundHandler, errorHandler };
