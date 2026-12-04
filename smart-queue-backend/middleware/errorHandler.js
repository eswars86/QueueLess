const errorHandler = (error, _req, res, _next) => {
  if (error.type === "entity.parse.failed") {
    return res.status(400).json({ message: "Request body must contain valid JSON." });
  }
  if (error.name === "CastError") {
    return res.status(400).json({ message: "A supplied identifier or value is invalid." });
  }
  if (error.name === "ValidationError") {
    return res.status(400).json({
      message: "Request data is invalid.",
      errors: Object.values(error.errors).map(({ path, message }) => ({
        field: path,
        message,
      })),
    });
  }
  if (error.code === 11000) {
    return res.status(409).json({ message: "A record with these values already exists." });
  }

  const statusCode = Number.isInteger(error.statusCode) ? error.statusCode : 500;
  if (statusCode >= 500) {
    console.error("Request failed:", error.name || "Error");
  }
  return res.status(statusCode).json({
    message:
      statusCode >= 500
        ? "An unexpected server error occurred."
        : error.message,
  });
};

module.exports = errorHandler;
