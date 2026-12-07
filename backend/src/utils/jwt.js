const jwt = require('jsonwebtoken');
const env = require('../config/environment');

/**
 * Generates a signed JWT containing user ID and role.
 *
 * @param {{ userId: number, role: string }} payload
 * @returns {string}
 */
function signAuthToken({ userId, role }) {
  return jwt.sign(
    {
      sub: userId,
      userId,
      role,
    },
    env.jwtSecret,
    {
      expiresIn: env.jwtExpiresIn,
    }
  );
}

/**
 * Verifies a JWT signature and expiry.
 *
 * @param {string} token
 * @returns {jwt.JwtPayload | string}
 */
function verifyAuthToken(token) {
  return jwt.verify(token, env.jwtSecret);
}

module.exports = {
  signAuthToken,
  verifyAuthToken,
};
