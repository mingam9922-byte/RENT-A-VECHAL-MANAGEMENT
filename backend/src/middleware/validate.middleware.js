const AppError = require('../utils/appError');

/**
 * Validates req.body against a Zod schema and strips unknown properties.
 *
 * @param {import('zod').ZodSchema} schema
 * @returns {import('express').RequestHandler}
 */
function validateBody(schema) {
  return (req, res, next) => {
    const parsed = schema.safeParse(req.body);

    if (!parsed.success) {
      const errors = parsed.error.issues.map((issue) => ({
        field: issue.path.join('.') || 'body',
        message: issue.message,
      }));

      const err = new AppError('Validation failed', 400);
      err.errors = errors;
      return next(err);
    }

    req.body = parsed.data;
    return next();
  };
}

module.exports = {
  validateBody,
};
