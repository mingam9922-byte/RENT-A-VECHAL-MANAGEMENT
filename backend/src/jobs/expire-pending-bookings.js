const env = require('../config/environment');
const { prisma } = require('../config/database');
const { sanitizeSensitiveText } = require('../utils/sanitize');

let intervalHandle = null;
let isJobRunning = false;

/**
 * Expires unpaid PENDING_PAYMENT reservations whose reservationExpiresAt has passed.
 * Confirmed or already-paid bookings are strictly excluded and never expired.
 *
 * @param {Date} [now=new Date()]
 * @returns {Promise<{ expiredBookingsCount: number }>}
 */
async function expirePendingBookings(now = new Date()) {
  const result = await prisma.booking.updateMany({
    where: {
      bookingStatus: 'PENDING_PAYMENT',
      paymentStatus: { not: 'PAID' },
      reservationExpiresAt: { lte: now },
    },
    data: {
      bookingStatus: 'EXPIRED',
    },
  });

  return {
    expiredBookingsCount: result.count || 0,
  };
}

/**
 * Starts the periodic background job that cleans up expired unpaid booking reservations.
 */
function startBookingExpiryJob() {
  if (intervalHandle || env.isTest) {
    return;
  }

  const intervalMs = env.bookingExpiryJobIntervalSeconds * 1000;

  intervalHandle = setInterval(async () => {
    if (isJobRunning) {
      return;
    }

    isJobRunning = true;
    try {
      const { expiredBookingsCount } = await expirePendingBookings(new Date());
      if (expiredBookingsCount > 0) {
        console.log(`[BookingExpiryJob] Expired ${expiredBookingsCount} unpaid pending booking(s).`);
      }
    } catch (error) {
      console.error(`[BookingExpiryJob] Error: ${sanitizeSensitiveText(error.message)}`);
    } finally {
      isJobRunning = false;
    }
  }, intervalMs);

  // Do not prevent graceful process shutdown.
  if (typeof intervalHandle.unref === 'function') {
    intervalHandle.unref();
  }
}

/**
 * Stops the periodic booking expiry job (used during graceful shutdown).
 */
function stopBookingExpiryJob() {
  if (intervalHandle) {
    clearInterval(intervalHandle);
    intervalHandle = null;
  }
}

module.exports = {
  expirePendingBookings,
  startBookingExpiryJob,
  stopBookingExpiryJob,
};
