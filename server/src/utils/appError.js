// Custom error class for expected HTTP errors (400, 401, 404, 409, etc.).
// Services can throw new AppError(409, "Email already in use") and the
// centralized error handler turns it into a clean JSON response.
class AppError extends Error {
  constructor(statusCode, message, details = undefined) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
  }
}

module.exports = AppError;
