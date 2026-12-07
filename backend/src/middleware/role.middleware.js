const AppError = require('../utils/appError');

/**
 * Restricts route access to users possessing one of the allowed roles.
 *
 * @param {...string} allowedRoles
 * @returns {import('express').RequestHandler}
 */
function roleMiddleware(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required', 401));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(new AppError('You do not have permission to access this resource', 403));
    }

    return next();
  };
}

module.exports = roleMiddleware;
