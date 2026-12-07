const env = require('../config/environment');
const AppError = require('../utils/appError');
const { sanitizeSensitiveText } = require('../utils/sanitize');

/**
 * 404 handler for unmatched routes.
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
function notFoundHandler(req, res, next) {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
}

/**
 * Centralized Express error-handling middleware.
 * Never exposes database credentials, environment secrets, or unsafe internal errors.
 *
 * @param {Error & {statusCode?: number, status?: number, isOperational?: boolean, errors?: Array, code?: string}} err
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let statusCode = err.statusCode || err.status || 500;
  let message = err.message || 'Internal server error';

  // Handle malformed JSON request bodies from express.json()
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    statusCode = 400;
    message = 'Invalid JSON payload in request body';
  }

  // Handle Prisma unique constraint violation safely without leaking internal fields
  if (err && err.code === 'P2002') {
    statusCode = 409;
    message = 'A record with the provided unique details already exists';
  }

  const isServerError = statusCode >= 500;
  const safeMessage =
    isServerError && !env.isDevelopment && !err.isOperational
      ? 'Internal server error'
      : sanitizeSensitiveText(message);

  // Log server errors or unexpected failures safely
  if (isServerError || env.isDevelopment) {
    console.error(`[Error] ${statusCode} ${req.method} ${req.originalUrl}: ${sanitizeSensitiveText(err.message)}`);
  }

  const responseBody = {
    success: false,
    message: safeMessage || 'Internal server error',
  };

  if (Array.isArray(err.errors) && err.errors.length > 0) {
    responseBody.errors = err.errors;
  }

  if (env.isDevelopment) {
    responseBody.error = {
      name: err.name || 'Error',
      stack: sanitizeSensitiveText(err.stack || ''),
    };
  }

  res.status(statusCode).json(responseBody);
}

module.exports = {
  notFoundHandler,
  errorHandler,
};
