// Parses backend errors shaped like:
// { error: "Validation failed", details: [{ field: "durationMin", message: "..." }] }
export function parseApiError(error, fallbackMessage = "Something went wrong.") {
  const responseData = error?.response?.data;

  if (!responseData) {
    return {
      message: error?.message || fallbackMessage,
      fieldErrors: {},
    };
  }

  const fieldErrors = {};
  if (Array.isArray(responseData.details)) {
    for (const item of responseData.details) {
      if (item.field && !fieldErrors[item.field]) {
        fieldErrors[item.field] = item.message;
      }
    }
  }

  return {
    message: responseData.error || fallbackMessage,
    fieldErrors,
  };
}
