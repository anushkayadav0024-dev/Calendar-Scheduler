const AppError = require("../utils/appError");

// Reusable Zod validation middleware.
// source can be "body" (default), "query", or "params".
function validate(schema, source = "body") {
  return (req, res, next) => {
    const result = schema.safeParse(req[source]);

    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      }));
      return next(new AppError(400, "Validation failed", details));
    }

    // Replace input with Zod-parsed data (trimmed, lowercased, defaulted)
    req[source] = result.data;
    return next();
  };
}

module.exports = validate;
