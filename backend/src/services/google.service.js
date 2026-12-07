const { OAuth2Client } = require('google-auth-library');
const env = require('../config/environment');
const AppError = require('../utils/appError');
const { sanitizeSensitiveText } = require('../utils/sanitize');

let cachedOAuthClient = null;

/**
 * Returns a configured Google OAuth2Client or throws if GOOGLE_CLIENT_ID is missing.
 *
 * @returns {OAuth2Client}
 */
function getOAuthClient() {
  if (!env.googleClientId) {
    throw new AppError('Google OAuth is not configured on the server', 503);
  }

  if (!cachedOAuthClient) {
    cachedOAuthClient = new OAuth2Client(env.googleClientId);
  }

  return cachedOAuthClient;
}

/**
 * Verifies a Google ID token on the backend and extracts trusted profile fields.
 *
 * @param {string} idToken
 * @returns {Promise<{ email: string, fullName: string }>}
 */
async function verifyGoogleIdToken(idToken) {
  const client = getOAuthClient();

  let ticket;
  try {
    ticket = await client.verifyIdToken({
      idToken,
      audience: env.googleClientId,
    });
  } catch (error) {
    console.error(`[Google OAuth Error] ${sanitizeSensitiveText(error.message)}`);
    throw new AppError('Invalid or expired Google ID token', 401);
  }

  const payload = ticket.getPayload();
  if (!payload || !payload.email || payload.email_verified !== true) {
    throw new AppError('Google account email is missing or not verified', 401);
  }

  const normalizedEmail = payload.email.trim().toLowerCase();
  const fullName = payload.name && payload.name.trim() ? payload.name.trim() : normalizedEmail.split('@')[0];

  return {
    email: normalizedEmail,
    fullName,
  };
}

module.exports = {
  verifyGoogleIdToken,
};
