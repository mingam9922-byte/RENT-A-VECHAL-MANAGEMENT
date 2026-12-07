const env = require('../config/environment');
const { prisma } = require('../config/database');
const AppError = require('../utils/appError');

/**
 * Builds a Prisma `where` clause matching bookings that block a requested time window
 * on a physical vehicle using the overlap rule:
 *   existingPickup < requestedReturn AND existingReturn > requestedPickup
 *
 * @param {{ vehicleId: number, requestedStart: Date, requestedEnd: Date, excludeBookingId?: number, now?: Date }} params
 * @returns {object}
 */
function buildBlockingBookingWhere({
  vehicleId,
  requestedStart,
  requestedEnd,
  excludeBookingId,
  now = new Date(),
}) {
  const bufferMs = env.bookingTurnoverBufferMinutes * 60 * 1000;
  const effectiveCutoffStart = new Date(requestedStart.getTime() - bufferMs);

  const where = {
    vehicleId,
    pickupDateTime: { lt: requestedEnd },
    OR: [
      // Active valid PENDING_PAYMENT reservation (not expired, payment not failed)
      {
        bookingStatus: 'PENDING_PAYMENT',
        paymentStatus: { not: 'FAILED' },
        returnDateTime: { gt: effectiveCutoffStart },
        OR: [{ reservationExpiresAt: null }, { reservationExpiresAt: { gt: now } }],
      },
      // Confirmed or currently active rental
      {
        bookingStatus: { in: ['CONFIRMED', 'ACTIVE'] },
        returnDateTime: { gt: effectiveCutoffStart },
      },
      // Completed rental whose actual return (+ optional operational buffer) ran past requestedStart
      {
        bookingStatus: 'COMPLETED',
        actualReturnDateTime: { gt: effectiveCutoffStart },
      },
    ],
  };

  if (excludeBookingId) {
    where.id = { not: excludeBookingId };
  }

  return where;
}

/**
 * Finds any overlapping blocking booking for a physical vehicle.
 *
 * @param {import('@prisma/client').PrismaClient | object} db
 * @param {{ vehicleId: number, requestedStart: Date, requestedEnd: Date, excludeBookingId?: number, now?: Date }} params
 * @returns {Promise<object | null>}
 */
async function findConflictingBooking(db, params) {
  const where = buildBlockingBookingWhere(params);
  return db.booking.findFirst({
    where,
    select: {
      id: true,
      bookingNumber: true,
      bookingStatus: true,
      pickupDateTime: true,
      returnDateTime: true,
      reservationExpiresAt: true,
    },
  });
}

/**
 * Checks whether any maintenance record overlaps the requested rental window.
 *
 * @param {import('@prisma/client').PrismaClient | object} db
 * @param {{ vehicleId: number, requestedStart: Date, requestedEnd: Date }} params
 * @returns {Promise<object | null>}
 */
async function findConflictingMaintenance(db, { vehicleId, requestedStart, requestedEnd }) {
  return db.vehicleMaintenance.findFirst({
    where: {
      vehicleId,
      startDate: { lt: requestedEnd },
      OR: [
        { status: 'IN_PROGRESS' },
        {
          status: 'COMPLETED',
          completionDate: { gt: requestedStart },
        },
      ],
    },
    select: {
      id: true,
      status: true,
      startDate: true,
      completionDate: true,
    },
  });
}

/**
 * Checks availability of a specific physical vehicle for a requested pickup/return period.
 *
 * @param {{ vehicleId: number, pickupDateTime: Date, returnDateTime: Date }} params
 * @returns {Promise<{ available: boolean, message: string, reason?: string }>}
 */
async function checkVehicleAvailability({ vehicleId, pickupDateTime, returnDateTime }) {
  const vehicle = await prisma.vehicle.findFirst({
    where: { id: vehicleId, isDeleted: false },
    select: { id: true, status: true },
  });

  if (!vehicle) {
    throw new AppError('Vehicle not found', 404);
  }

  if (vehicle.status === 'MAINTENANCE') {
    return {
      available: false,
      reason: 'MAINTENANCE',
      message: 'This vehicle is currently under maintenance and unavailable for booking.',
    };
  }

  if (vehicle.status === 'INACTIVE') {
    return {
      available: false,
      reason: 'INACTIVE',
      message: 'This vehicle is currently inactive and unavailable for booking.',
    };
  }

  if (vehicle.status !== 'AVAILABLE') {
    return {
      available: false,
      reason: vehicle.status,
      message: 'This vehicle is currently unavailable for the selected time.',
    };
  }

  const maintenanceConflict = await findConflictingMaintenance(prisma, {
    vehicleId,
    requestedStart: pickupDateTime,
    requestedEnd: returnDateTime,
  });

  if (maintenanceConflict) {
    return {
      available: false,
      reason: 'MAINTENANCE_CONFLICT',
      message: 'This vehicle is under maintenance during the selected time.',
    };
  }

  const bookingConflict = await findConflictingBooking(prisma, {
    vehicleId,
    requestedStart: pickupDateTime,
    requestedEnd: returnDateTime,
    now: new Date(),
  });

  if (bookingConflict) {
    return {
      available: false,
      reason: 'BOOKING_CONFLICT',
      message: 'This vehicle is already pre-booked for the selected time.',
    };
  }

  return {
    available: true,
    message: 'Vehicle is available for the selected time.',
  };
}

module.exports = {
  buildBlockingBookingWhere,
  findConflictingBooking,
  findConflictingMaintenance,
  checkVehicleAvailability,
};
