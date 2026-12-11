const path = require('path');
const dotenv = require('dotenv');

// Load environment variables from backend/.env regardless of working directory.
dotenv.config({
  path: path.resolve(__dirname, '../../.env'),
});

const ALLOWED_NODE_ENVS = new Set(['development', 'test', 'production']);
const ALLOWED_GST_REFUND_POLICIES = new Set(['PROPORTIONAL', 'FULL', 'NONE']);

/**
 * Parses a boolean environment variable.
 *
 * @param {string|undefined} rawValue
 * @param {boolean} defaultValue
 * @returns {boolean}
 */
function parseBoolean(rawValue, defaultValue) {
  if (rawValue === undefined || rawValue === '') {
    return defaultValue;
  }
  const normalized = rawValue.trim().toLowerCase();
  if (normalized === 'true' || normalized === '1') return true;
  if (normalized === 'false' || normalized === '0') return false;
  return defaultValue;
}

/**
 * Parses a percentage string (e.g. "18" or "12.5") into integer basis points (1800 or 1250)
 * without floating-point rounding drift.
 *
 * @param {string|undefined} rawValue
 * @param {number} defaultPercent
 * @param {string} name
 * @returns {number}
 */
function parsePercentToBps(rawValue, defaultPercent, name) {
  const str = rawValue === undefined || rawValue === '' ? String(defaultPercent) : String(rawValue).trim();
  const match = /^(\d{1,3})(?:\.(\d{1,2}))?$/.exec(str);
  if (!match) {
    throw new Error(`Invalid ${name} environment variable: expected percentage between 0 and 100.`);
  }

  const whole = Number(match[1]);
  const frac = (match[2] || '').padEnd(2, '0');
  const bps = whole * 100 + Number(frac);
  if (bps < 0 || bps > 10000) {
    throw new Error(`Invalid ${name} environment variable: must be between 0 and 100.`);
  }

  return bps;
}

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

  const paymentGateway = (process.env.PAYMENT_GATEWAY || 'RAZORPAY').trim().toUpperCase();
  const paymentCurrency = (process.env.PAYMENT_CURRENCY || 'INR').trim().toUpperCase();
  const razorpayKeyId = (process.env.RAZORPAY_KEY_ID || '').trim();
  const razorpayKeySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
  const razorpayWebhookSecret = (process.env.RAZORPAY_WEBHOOK_SECRET || '').trim();

  const gstEnabled = parseBoolean(process.env.GST_ENABLED, true);
  const gstRateBps = parsePercentToBps(process.env.GST_RATE_PERCENT, 18, 'GST_RATE_PERCENT');
  const gstApplyOnDeposit = parseBoolean(process.env.GST_APPLY_ON_DEPOSIT, false);
  const cancellationRentalRefundBps = parsePercentToBps(
    process.env.CANCELLATION_RENTAL_REFUND_PERCENT,
    100,
    'CANCELLATION_RENTAL_REFUND_PERCENT'
  );
  const cancellationGstRefundPolicy = (
    process.env.CANCELLATION_GST_REFUND_POLICY || 'PROPORTIONAL'
  )
    .trim()
    .toUpperCase();
  if (!ALLOWED_GST_REFUND_POLICIES.has(cancellationGstRefundPolicy)) {
    throw new Error(
      'Invalid CANCELLATION_GST_REFUND_POLICY: expected PROPORTIONAL, FULL, or NONE.'
    );
  }

  const qrPickupEarlyMinutes = parsePositiveInt(
    process.env.QR_PICKUP_EARLY_MINUTES,
    60,
    'QR_PICKUP_EARLY_MINUTES',
    0,
    1440
  );
  const qrPickupLateMinutes = parsePositiveInt(
    process.env.QR_PICKUP_LATE_MINUTES,
    120,
    'QR_PICKUP_LATE_MINUTES',
    5,
    1440
  );
  const pickupOtpMaxAttempts = parsePositiveInt(
    process.env.PICKUP_OTP_MAX_ATTEMPTS,
    5,
    'PICKUP_OTP_MAX_ATTEMPTS',
    1,
    10
  );
  const smsProvider = (process.env.SMS_PROVIDER || 'MOCK').trim().toUpperCase();
  const twilioAccountSid = (process.env.TWILIO_ACCOUNT_SID || '').trim();
  const twilioAuthToken = (process.env.TWILIO_AUTH_TOKEN || '').trim();
  const twilioFromNumber = (process.env.TWILIO_FROM_NUMBER || '').trim();
  const minRetainedFuelMl = parsePositiveInt(
    process.env.MIN_RETAINED_FUEL_ML,
    500,
    'MIN_RETAINED_FUEL_ML',
    0,
    10000
  );
  const lateReturnHourlyPenaltyRupees = parsePositiveInt(
    process.env.LATE_RETURN_HOURLY_PENALTY_RUPEES,
    25,
    'LATE_RETURN_HOURLY_PENALTY_RUPEES',
    0,
    10000
  );
  const lateReturnGraceMinutes = parsePositiveInt(
    process.env.LATE_RETURN_GRACE_MINUTES,
    15,
    'LATE_RETURN_GRACE_MINUTES',
    0,
    120
  );

  const aiDamageProvider = (process.env.AI_DAMAGE_PROVIDER || 'MOCK').trim().toUpperCase();
  const aiDamageApiUrl = (process.env.AI_DAMAGE_API_URL || '').trim();
  const aiDamageApiKey = (process.env.AI_DAMAGE_API_KEY || '').trim();
  const minRefundableDepositRupees = parsePositiveInt(
    process.env.MIN_REFUNDABLE_DEPOSIT_RUPEES,
    0,
    'MIN_REFUNDABLE_DEPOSIT_RUPEES',
    0,
    100000
  );
  const minorDamageDeductionPolicy = (
    process.env.MINOR_DAMAGE_DEDUCTION_POLICY || 'NO_AUTOMATIC_DEDUCTION'
  )
    .trim()
    .toUpperCase();
  const requireDamageInspectionImages = parseBoolean(
    process.env.REQUIRE_DAMAGE_INSPECTION_IMAGES,
    true
  );
  const complaintResponseSlaHours = parsePositiveInt(
    process.env.COMPLAINT_RESPONSE_SLA_HOURS,
    48,
    'COMPLAINT_RESPONSE_SLA_HOURS',
    1,
    720
  );

  const googleMapsApiKey = (process.env.GOOGLE_MAPS_API_KEY || '').trim();
  const defaultShopName = (process.env.SHOP_NAME || 'Rent a Vehicle Management Shop').trim();
  const defaultShopAddress = (
    process.env.SHOP_ADDRESS || '123 MG Road, Shivajinagar, Pune, Maharashtra 411005'
  ).trim();
  const defaultShopLatitude = Number(process.env.SHOP_LATITUDE || 18.5204303);
  const defaultShopLongitude = Number(process.env.SHOP_LONGITUDE || 73.8567437);
  const pickupReminderMinutesBefore = parsePositiveInt(
    process.env.PICKUP_REMINDER_MINUTES_BEFORE,
    60,
    'PICKUP_REMINDER_MINUTES_BEFORE',
    5,
    1440
  );
  const returnReminderMinutesBefore = parsePositiveInt(
    process.env.RETURN_REMINDER_MINUTES_BEFORE,
    60,
    'RETURN_REMINDER_MINUTES_BEFORE',
    5,
    1440
  );
  const reminderCronSchedule = (process.env.REMINDER_CRON_SCHEDULE || '*/5 * * * *').trim();

  // Isolated Demo Evaluation Settings (never hardcoded production secrets)
  const demoLoginEnabled = parseBoolean(process.env.DEMO_LOGIN_ENABLED, nodeEnv !== 'production');
  const demoCustomerEmail = (process.env.DEMO_CUSTOMER_EMAIL || 'demo.customer@velorent.demo')
    .trim()
    .toLowerCase();
  const demoShopkeeperEmail = (
    process.env.DEMO_SHOPKEEPER_EMAIL || 'demo.shopkeeper@velorent.demo'
  )
    .trim()
    .toLowerCase();
  const demoAdminEmail = (process.env.DEMO_ADMIN_EMAIL || 'demo.admin@velorent.demo')
    .trim()
    .toLowerCase();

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
    payment: Object.freeze({
      gatewayName: paymentGateway,
      currency: paymentCurrency,
      razorpayKeyId,
      razorpayKeySecret,
      razorpayWebhookSecret,
    }),
    tax: Object.freeze({
      gstEnabled,
      gstRateBps,
      gstRatePercent: Number((gstRateBps / 100).toFixed(2)),
      gstApplyOnDeposit,
      cancellationRentalRefundBps,
      cancellationGstRefundPolicy,
    }),
    operations: Object.freeze({
      qrPickupEarlyMinutes,
      qrPickupLateMinutes,
      pickupOtpMaxAttempts,
      smsProvider,
      twilioAccountSid,
      twilioAuthToken,
      twilioFromNumber,
      minRetainedFuelMl,
      lateReturnHourlyPenaltyRupees,
      lateReturnGraceMinutes,
      aiDamageProvider,
      aiDamageApiUrl,
      aiDamageApiKey,
      minRefundableDepositRupees,
      minorDamageDeductionPolicy,
      requireDamageInspectionImages,
      complaintResponseSlaHours,
      googleMapsApiKey,
      defaultShopName,
      defaultShopAddress,
      defaultShopLatitude,
      defaultShopLongitude,
      pickupReminderMinutesBefore,
      returnReminderMinutesBefore,
      reminderCronSchedule,
    }),
    demo: Object.freeze({
      enabled: demoLoginEnabled,
      emailsByRole: Object.freeze({
        CUSTOMER: demoCustomerEmail,
        SHOPKEEPER: demoShopkeeperEmail,
        ADMIN: demoAdminEmail,
      }),
    }),
  });
}

module.exports = loadEnvironment();
