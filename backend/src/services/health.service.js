const env = require('../config/environment');
const { checkDatabaseHealth } = require('../config/database');

/**
 * Evaluates backend and MySQL database readiness.
 *
 * @returns {Promise<{statusCode: number, payload: {success: boolean, message: string, database: string, error?: string}}>}
 */
async function getHealthStatus() {
  const dbHealth = await checkDatabaseHealth();

  if (dbHealth.connected) {
    return {
      statusCode: 200,
      payload: {
        success: true,
        message: 'Rent a Vehicle Management System Backend is running',
        database: 'connected',
      },
    };
  }

  const payload = {
    success: false,
    message: 'Rent a Vehicle Management System Backend is running, but database connection failed',
    database: 'disconnected',
  };

  if (env.isDevelopment && dbHealth.error) {
    payload.error = dbHealth.error;
  }

  return {
    statusCode: 503,
    payload,
  };
}

module.exports = {
  getHealthStatus,
};
