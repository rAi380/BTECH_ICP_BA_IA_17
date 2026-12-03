class ApiError extends Error {
  /**
   * Custom operational error for consistent API error responses.
   * @param {number} statusCode - HTTP status code
   * @param {string} code - Machine-readable error code (e.g. VALIDATION_ERROR)
   * @param {string} message - Human-readable error message
   */
  constructor(statusCode, code, message) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = true;

    Error.captureStackTrace(this, this.constructor);
  }
}

module.exports = ApiError;
