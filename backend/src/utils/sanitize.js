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

  // Redact configured DATABASE_URL if present verbatim in the message/stack.
  if (process.env.DATABASE_URL) {
    sanitized = sanitized.split(process.env.DATABASE_URL).join('[REDACTED_DATABASE_URL]');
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
