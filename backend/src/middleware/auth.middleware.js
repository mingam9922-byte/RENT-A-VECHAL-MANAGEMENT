const { prisma } = require('../config/database');
const AppError = require('../utils/appError');
const { verifyAuthToken } = require('../utils/jwt');

/**
 * Extracts and validates the Bearer user from Authorization header.
 *
 * @param {string} authHeader
 * @returns {Promise<object>}
 */
async function authenticateFromHeader(authHeader) {
  if (!authHeader.startsWith('Bearer ')) {
    throw new AppError('Authentication token is missing or malformed', 401);
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    throw new AppError('Authentication token is missing', 401);
  }

  let decoded;
  try {
    decoded = verifyAuthToken(token);
  } catch (error) {
    if (error && error.name === 'TokenExpiredError') {
      throw new AppError('Authentication token has expired', 401);
    }
    throw new AppError('Invalid authentication token', 401);
  }

  const userId = decoded && typeof decoded === 'object' ? decoded.userId : null;
  if (!userId) {
    throw new AppError('Invalid authentication token payload', 401);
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
      isDemo: true,
      createdAt: true,
    },
  });

  if (!user) {
    throw new AppError('Authenticated user no longer exists', 401);
  }

  if (!user.isActive) {
    throw new AppError('Your account is inactive. Please contact support', 403);
  }

  return user;
}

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
    if (!authHeader) {
      return next(new AppError('Authentication token is missing or malformed', 401));
    }

    req.user = await authenticateFromHeader(authHeader);
    return next();
  } catch (error) {
    return next(error);
  }
}

/**
 * Attaches req.user when a Bearer token is supplied, or proceeds as an anonymous guest otherwise.
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 * @returns {Promise<void>}
 */
async function optionalAuthMiddleware(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      req.user = null;
      return next();
    }

    req.user = await authenticateFromHeader(authHeader);
    return next();
  } catch (error) {
    return next(error);
  }
}

module.exports = authMiddleware;
module.exports.optionalAuthMiddleware = optionalAuthMiddleware;
