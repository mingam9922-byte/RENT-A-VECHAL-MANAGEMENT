const AppError = require('../utils/appError');
const { cleanupUploadedFiles } = require('./upload.middleware');

/**
 * Formats Zod validation issues into a 400 AppError.
 *
 * @param {import('zod').ZodError} zodError
 * @param {string} message
 * @returns {AppError}
 */
function buildValidationError(zodError, message = 'Validation failed') {
  const errors = zodError.issues.map((issue) => ({
    field: issue.path.join('.') || 'request',
    message: issue.message,
  }));

  const err = new AppError(message, 400);
  err.errors = errors;
  return err;
}

/**
 * Validates req.body against a Zod schema and strips unknown properties.
 * Cleans up any uploaded files if body validation fails.
 *
 * @param {import('zod').ZodSchema} schema
 * @returns {import('express').RequestHandler}
 */
function validateBody(schema) {
  return async (req, res, next) => {
    const parsed = schema.safeParse(req.body);

    if (!parsed.success) {
      if (Array.isArray(req.uploadedImages) && req.uploadedImages.length > 0) {
        await cleanupUploadedFiles(req.uploadedImages);
      }
      return next(buildValidationError(parsed.error));
    }

    req.body = parsed.data;
    return next();
  };
}

/**
 * Validates req.params against a Zod schema.
 *
 * @param {import('zod').ZodSchema} schema
 * @returns {import('express').RequestHandler}
 */
function validateParams(schema) {
  return (req, res, next) => {
    const parsed = schema.safeParse(req.params);
    if (!parsed.success) {
      return next(buildValidationError(parsed.error, 'Invalid route parameter'));
    }

    req.params = parsed.data;
    return next();
  };
}

/**
 * Validates req.query against a Zod schema.
 *
 * @param {import('zod').ZodSchema} schema
 * @returns {import('express').RequestHandler}
 */
function validateQuery(schema) {
  return (req, res, next) => {
    const parsed = schema.safeParse(req.query);
    if (!parsed.success) {
      return next(buildValidationError(parsed.error, 'Invalid query parameters'));
    }

    req.query = parsed.data;
    return next();
  };
}

module.exports = {
  validateBody,
  validateParams,
  validateQuery,
};
