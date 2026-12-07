const { prisma } = require('../config/database');
const AppError = require('../utils/appError');
const { verifyAuthToken } = require('../utils/jwt');

/**
 * Verifies the Bearer JWT from the Authorization header and attaches the active user to req.user.
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 * @returns {Promise<void>}
 */
async function authMiddleware(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next(new AppError('Authentication token is missing or malformed', 401));
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return next(new AppError('Authentication token is missing', 401));
    }

    let decoded;
    try {
      decoded = verifyAuthToken(token);
    } catch (error) {
      if (error && error.name === 'TokenExpiredError') {
        return next(new AppError('Authentication token has expired', 401));
      }
      return next(new AppError('Invalid authentication token', 401));
    }

    const userId = decoded && typeof decoded === 'object' ? decoded.userId : null;
    if (!userId) {
      return next(new AppError('Invalid authentication token payload', 401));
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        role: true,
        isEmailVerified: true,
        isActive: true,
        createdAt: true,
      },
    });

    if (!user) {
      return next(new AppError('Authenticated user no longer exists', 401));
    }

    if (!user.isActive) {
      return next(new AppError('Your account is inactive. Please contact support', 403));
    }

    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
}

module.exports = authMiddleware;
