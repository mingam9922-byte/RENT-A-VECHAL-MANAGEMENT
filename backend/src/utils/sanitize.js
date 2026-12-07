/**
 * Redacts sensitive connection URIs and configured credentials from text
 * before logging or returning development-mode error details.
 *
 * @param {string} text - Raw error message or stack trace.
 * @returns {string} Sanitized text with credentials redacted.
 */
function sanitizeSensitiveText(text) {
  if (typeof text !== 'string' || text.length === 0) {
    return '';
  }

  let sanitized = text;

  const secretEnvKeys = [
    'DATABASE_URL',
    'JWT_SECRET',
    'EMAIL_PASS',
    'RAZORPAY_KEY_SECRET',
    'RAZORPAY_WEBHOOK_SECRET',
    'TWILIO_AUTH_TOKEN',
    'AI_DAMAGE_API_KEY',
  ];
  for (const key of secretEnvKeys) {
    const val = process.env[key];
    if (val && val.length > 0) {
      sanitized = sanitized.split(val).join(`[REDACTED_${key}]`);
    }
  }

  // Redact any mysql:// (or similar URI) credentials: protocol://user:pass@host
  sanitized = sanitized.replace(
    /([a-zA-Z][a-zA-Z0-9+.-]*:\/\/)([^:@\s]+):([^@\s]+)@/g,
    '$1[REDACTED]:[REDACTED]@'
  );

  // Redact explicit password=... or pwd=... fragments if an adapter includes them.
  sanitized = sanitized.replace(
    /((?:password|passwd|pwd)\s*[:=]\s*)(["']?)[^"'\s,;)]+\2/gi,
    '$1[REDACTED]'
  );

  return sanitized;
}

module.exports = {
  sanitizeSensitiveText,
};
