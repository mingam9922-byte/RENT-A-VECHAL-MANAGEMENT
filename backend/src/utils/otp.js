const crypto = require('crypto');
const bcrypt = require('bcrypt');
const env = require('../config/environment');

/**
 * Generates a cryptographically secure 6-digit numeric OTP.
 *
 * @returns {string}
 */
function generateNumericOtp() {
  return crypto.randomInt(100000, 1000000).toString();
}

/**
 * Hashes an OTP with bcrypt before storing it in the database.
 *
 * @param {string} otp
 * @returns {Promise<string>}
 */
async function hashOtp(otp) {
  return bcrypt.hash(otp, env.bcryptSaltRounds);
}

/**
 * Compares a submitted OTP against its stored bcrypt hash.
 *
 * @param {string} otp
 * @param {string} otpHash
 * @returns {Promise<boolean>}
 */
async function verifyOtpHash(otp, otpHash) {
  return bcrypt.compare(otp, otpHash);
}

module.exports = {
  generateNumericOtp,
  hashOtp,
  verifyOtpHash,
};
