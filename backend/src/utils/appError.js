/**
 * Custom operational error class for predictable HTTP error responses.
 */
class AppError extends Error {
  /**
   * @param {string} message - Safe error message for clients.
   * @param {number} [statusCode=500] - HTTP status code.
   */
  constructor(message, statusCode = 500) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.isOperational = true;

    Error.captureStackTrace(this, this.constructor);
  }
}

module.exports = AppError;
