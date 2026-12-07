const path = require('path');
const dotenv = require('dotenv');

// Load environment variables from backend/.env regardless of working directory.
dotenv.config({
  path: path.resolve(__dirname, '../../.env'),
});

const ALLOWED_NODE_ENVS = new Set(['development', 'test', 'production']);

/**
 * Validates and parses a positive integer environment variable.
 *
 * @param {string|undefined} rawValue
 * @param {number} defaultValue
 * @param {string} name
 * @param {number} [min=1]
 * @param {number} [max=Number.MAX_SAFE_INTEGER]
 * @returns {number}
 */
function parsePositiveInt(rawValue, defaultValue, name, min = 1, max = Number.MAX_SAFE_INTEGER) {
  if (rawValue === undefined || rawValue === '') {
    return defaultValue;
  }

  const parsed = Number(rawValue);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
    throw new Error(`Invalid ${name} environment variable: must be an integer between ${min} and ${max}.`);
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
 * Validates JWT_SECRET presence and minimum strength.
 *
 * @param {string|undefined} rawSecret
 * @param {string} nodeEnv
 * @returns {string}
 */
function validateJwtSecret(rawSecret, nodeEnv) {
  if (!rawSecret || !rawSecret.trim()) {
    throw new Error('Missing required JWT_SECRET environment variable.');
  }

  const secret = rawSecret.trim();
  if (nodeEnv === 'production' && secret.length < 32) {
    throw new Error('Invalid JWT_SECRET environment variable: must be at least 32 characters in production.');
  }

  return secret;
}

/**
 * Loads and validates environment configuration.
 *
 * @returns {Readonly<object>}
 */
function loadEnvironment() {
  const port = parsePositiveInt(process.env.PORT, 5000, 'PORT', 1, 65535);
  const nodeEnv = parseNodeEnv(process.env.NODE_ENV);
  const databaseUrl = validateDatabaseUrl(process.env.DATABASE_URL);
  const corsOrigin = process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.trim() : true;

  const jwtSecret = validateJwtSecret(process.env.JWT_SECRET, nodeEnv);
  const jwtExpiresIn = (process.env.JWT_EXPIRES_IN || '1d').trim();

  const emailHost = (process.env.EMAIL_HOST || '').trim();
  const emailPort = parsePositiveInt(process.env.EMAIL_PORT, 587, 'EMAIL_PORT', 1, 65535);
  const emailUser = (process.env.EMAIL_USER || '').trim();
  const emailPass = process.env.EMAIL_PASS || '';
  const emailFrom = (process.env.EMAIL_FROM || emailUser || '').trim();

  const googleClientId = (process.env.GOOGLE_CLIENT_ID || '').trim();

  const otpExpiryMinutes = parsePositiveInt(process.env.OTP_EXPIRY_MINUTES, 5, 'OTP_EXPIRY_MINUTES', 1, 60);
  const otpResendCooldownSeconds = parsePositiveInt(
    process.env.OTP_RESEND_COOLDOWN_SECONDS,
    60,
    'OTP_RESEND_COOLDOWN_SECONDS',
    10,
    600
  );
  const bcryptSaltRounds = parsePositiveInt(process.env.BCRYPT_SALT_ROUNDS, 10, 'BCRYPT_SALT_ROUNDS', 8, 14);

  const shopTimezone = (process.env.SHOP_TIMEZONE || 'Asia/Kolkata').trim();
  const bookingReservationExpiryMinutes = parsePositiveInt(
    process.env.BOOKING_RESERVATION_EXPIRY_MINUTES,
    10,
    'BOOKING_RESERVATION_EXPIRY_MINUTES',
    1,
    120
  );
  const bookingExpiryJobIntervalSeconds = parsePositiveInt(
    process.env.BOOKING_EXPIRY_JOB_INTERVAL_SECONDS,
    30,
    'BOOKING_EXPIRY_JOB_INTERVAL_SECONDS',
    5,
    3600
  );
  const bookingTurnoverBufferMinutes = parsePositiveInt(
    process.env.BOOKING_TURNOVER_BUFFER_MINUTES,
    0,
    'BOOKING_TURNOVER_BUFFER_MINUTES',
    0,
    180
  );

  return Object.freeze({
    port,
    nodeEnv,
    isDevelopment: nodeEnv === 'development',
    isProduction: nodeEnv === 'production',
    isTest: nodeEnv === 'test',
    databaseUrl,
    corsOrigin,
    jwtSecret,
    jwtExpiresIn,
    email: Object.freeze({
      host: emailHost,
      port: emailPort,
      secure: emailPort === 465,
      user: emailUser,
      pass: emailPass,
      from: emailFrom,
    }),
    googleClientId,
    otpExpiryMinutes,
    otpResendCooldownSeconds,
    bcryptSaltRounds,
    shopTimezone,
    bookingReservationExpiryMinutes,
    bookingExpiryJobIntervalSeconds,
    bookingTurnoverBufferMinutes,
  });
}

module.exports = loadEnvironment();
