const { PrismaClient } = require('@prisma/client');
const env = require('./environment');
const { sanitizeSensitiveText } = require('../utils/sanitize');

const globalForPrisma = globalThis;

/**
 * Creates a configured PrismaClient instance.
 *
 * @returns {PrismaClient}
 */
function createPrismaClient() {
  return new PrismaClient({
    log: env.isDevelopment ? ['warn', 'error'] : ['error'],
    datasources: {
      db: {
        url: env.databaseUrl,
      },
    },
  });
}

// Reuse a single PrismaClient instance across module reloads in development.
const prisma = globalForPrisma.__rentVehiclePrisma || createPrismaClient();

if (!env.isProduction) {
  globalForPrisma.__rentVehiclePrisma = prisma;
}

/**
 * Verifies the MySQL connection on startup by connecting and executing a lightweight query.
 * Throws a sanitized error if the database is unreachable or credentials are invalid.
 *
 * @returns {Promise<void>}
 */
async function connectDatabase() {
  try {
    await prisma.$connect();
    await prisma.$queryRaw`SELECT 1`;
  } catch (error) {
    const safeReason = sanitizeSensitiveText(error && error.message ? error.message : 'Unknown database error');
    const connectionError = new Error(`Failed to connect to MySQL database: ${safeReason}`);
    connectionError.cause = error;
    throw connectionError;
  }
}

/**
 * Checks whether the MySQL database is currently reachable.
 *
 * @returns {Promise<{connected: boolean, error?: string}>}
 */
async function checkDatabaseHealth() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return { connected: true };
  } catch (error) {
    return {
      connected: false,
      error: sanitizeSensitiveText(error && error.message ? error.message : 'Database query failed'),
    };
  }
}

/**
 * Gracefully closes the Prisma database connection pool.
 *
 * @returns {Promise<void>}
 */
async function disconnectDatabase() {
  await prisma.$disconnect();
}

module.exports = {
  prisma,
  connectDatabase,
  checkDatabaseHealth,
  disconnectDatabase,
};
