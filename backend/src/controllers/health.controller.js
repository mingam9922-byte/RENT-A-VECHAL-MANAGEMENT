const healthService = require('../services/health.service');

/**
 * Handles GET /api/health requests.
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 * @returns {Promise<void>}
 */
async function getHealth(req, res, next) {
  try {
    const result = await healthService.getHealthStatus();
    res.status(result.statusCode).json(result.payload);
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getHealth,
};
