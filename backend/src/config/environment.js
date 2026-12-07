const path = require('path');
const dotenv = require('dotenv');

// Load environment variables from backend/.env regardless of working directory.
dotenv.config({
  path: path.resolve(__dirname, '../../.env'),
});

const ALLOWED_NODE_ENVS = new Set(['development', 'test', 'production']);

/**
 * Validates and parses the configured server port.
 *
 * @param {string|undefined} rawPort
 * @returns {number}
 */
function parsePort(rawPort) {
  if (rawPort === undefined || rawPort === '') {
    return 5000;
  }

  const parsed = Number(rawPort);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 65535) {
    throw new Error('Invalid PORT environment variable: must be an integer between 1 and 65535.');
  }

  return parsed;
}

/**
 * Validates NODE_ENV value.
 *
 * @param {string|undefined} rawEnv
 * @returns {string}
 */
function parseNodeEnv(rawEnv) {
  const nodeEnv = (rawEnv || 'development').trim().toLowerCase();
  if (!ALLOWED_NODE_ENVS.has(nodeEnv)) {
    throw new Error('Invalid NODE_ENV environment variable: expected development, test, or production.');
  }

  return nodeEnv;
}

/**
 * Validates that DATABASE_URL is present and formatted as a MySQL connection URI.
 * Never includes the raw URL or password in thrown error messages.
 *
 * @param {string|undefined} rawUrl
 * @returns {string}
 */
function validateDatabaseUrl(rawUrl) {
  if (!rawUrl || !rawUrl.trim()) {
    throw new Error('Missing required DATABASE_URL environment variable.');
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(rawUrl.trim());
  } catch {
    throw new Error('Invalid DATABASE_URL environment variable: must be a valid MySQL URI.');
  }

  if (parsedUrl.protocol !== 'mysql:') {
    throw new Error('Invalid DATABASE_URL protocol: expected mysql://.');
  }

  const dbName = parsedUrl.pathname.replace(/^\/+/, '');
  if (!parsedUrl.hostname || !dbName) {
    throw new Error('Invalid DATABASE_URL environment variable: host and database name are required.');
  }

  return rawUrl.trim();
}

/**
 * Loads and validates environment configuration.
 *
 * @returns {Readonly<{port: number, nodeEnv: string, isDevelopment: boolean, isProduction: boolean, isTest: boolean, databaseUrl: string, corsOrigin: string | boolean}>}
 */
function loadEnvironment() {
  const port = parsePort(process.env.PORT);
  const nodeEnv = parseNodeEnv(process.env.NODE_ENV);
  const databaseUrl = validateDatabaseUrl(process.env.DATABASE_URL);
  const corsOrigin = process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.trim() : true;

  return Object.freeze({
    port,
    nodeEnv,
    isDevelopment: nodeEnv === 'development',
    isProduction: nodeEnv === 'production',
    isTest: nodeEnv === 'test',
    databaseUrl,
    corsOrigin,
  });
}

module.exports = loadEnvironment();
