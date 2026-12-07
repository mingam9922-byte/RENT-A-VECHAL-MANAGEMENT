const env = require('../config/environment');

const HAS_EXPLICIT_OFFSET_REGEX = /(?:Z|[+-]\d{2}:?\d{2})$/i;
const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Parses an API date/time string into a UTC Date instance.
 * Strings without an explicit timezone offset are interpreted in the shop's local timezone (Asia/Kolkata, +05:30).
 *
 * @param {string | Date} value
 * @returns {Date | null}
 */
function parseApiDateTimeToUtc(value) {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }

  if (typeof value !== 'string') {
    return null;
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  let normalized = trimmed.replace(' ', 'T');
  if (DATE_ONLY_REGEX.test(normalized)) {
    normalized = `${normalized}T00:00:00`;
  }

  if (!HAS_EXPLICIT_OFFSET_REGEX.test(normalized) && env.shopTimezone === 'Asia/Kolkata') {
    normalized = `${normalized}+05:30`;
  }

  const parsed = new Date(normalized);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Formats a UTC Date object in the shop's local timezone (Asia/Kolkata).
 *
 * @param {Date | string | null | undefined} dateInput
 * @returns {string | null}
 */
function formatUtcToShopLocal(dateInput) {
  if (!dateInput) {
    return null;
  }

  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.getTime())) {
    return null;
  }

  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: env.shopTimezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });

  const parts = {};
  for (const part of formatter.formatToParts(date)) {
    if (part.type !== 'literal') {
      parts[part.type] = part.value;
    }
  }

  const offsetSuffix = env.shopTimezone === 'Asia/Kolkata' ? '+05:30' : '';
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}${offsetSuffix}`;
}

/**
 * Converts a shop-local YYYY-MM-DD calendar date into UTC start/end Date bounds.
 *
 * @param {string} dateStr
 * @returns {{ startUtc: Date, endUtc: Date } | null}
 */
function getShopDateUtcRange(dateStr) {
  if (!DATE_ONLY_REGEX.test(dateStr)) {
    return null;
  }

  const startUtc = parseApiDateTimeToUtc(`${dateStr}T00:00:00`);
  const endUtc = parseApiDateTimeToUtc(`${dateStr}T23:59:59.999`);
  if (!startUtc || !endUtc) {
    return null;
  }

  return { startUtc, endUtc };
}

/**
 * Computes billable rental units and total amount for a time range.
 *
 * @param {Date} startDate
 * @param {Date} endDate
 * @param {'HOURLY' | 'DAILY'} rentalDuration
 * @param {number | string} unitPrice
 * @returns {{ durationUnits: number, totalHours: number, totalAmount: number }}
 */
function calculateRentalBreakdown(startDate, endDate, rentalDuration, unitPrice) {
  const diffMs = Math.max(0, endDate.getTime() - startDate.getTime());
  const totalHours = Number((diffMs / (60 * 60 * 1000)).toFixed(2));
  const unitMs = rentalDuration === 'HOURLY' ? 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
  const durationUnits = Math.max(1, Math.ceil(diffMs / unitMs));
  const totalAmount = Number((durationUnits * Number(unitPrice)).toFixed(2));

  return {
    durationUnits,
    totalHours,
    totalAmount,
  };
}

module.exports = {
  parseApiDateTimeToUtc,
  formatUtcToShopLocal,
  getShopDateUtcRange,
  calculateRentalBreakdown,
};
