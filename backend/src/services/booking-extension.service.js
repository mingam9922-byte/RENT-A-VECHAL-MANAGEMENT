const env = require('../config/environment');
const { prisma } = require('../config/database');
const AppError = require('../utils/appError');
const { acquireVehicleLock } = require('../utils/vehicleLock');
const { calculateRentalBreakdown, formatUtcToShopLocal } = require('../utils/datetime');
const {
  findConflictingBooking,
  findConflictingMaintenance,
} = require('./availability.service');

/**
 * Formats a BookingExtension record with UTC and Asia/Kolkata timestamps.
 *
 * @param {object} ext
 * @returns {object}
 */
function formatExtension(ext) {
  return {
    id: ext.id,
    bookingId: ext.bookingId,
    oldReturnDateTime: ext.oldReturnDateTime,
    requestedReturnDateTime: ext.requestedReturnDateTime,
    oldReturnDateTimeLocal: formatUtcToShopLocal(ext.oldReturnDateTime),
    requestedReturnDateTimeLocal: formatUtcToShopLocal(ext.requestedReturnDateTime),
    shopTimezone: env.shopTimezone,
    additionalRentalAmount: Number(ext.additionalRentalAmount),
    status: ext.status,
    createdAt: ext.createdAt,
    updatedAt: ext.updatedAt,
  };
}

/**
 * Validates and creates a PENDING_PAYMENT extension request for an ACTIVE booking.
 * Does not update the booking's confirmed returnDateTime until payment is verified in Step 5.
 *
 * @param {{ bookingId: number, customerId: number, requestedReturnDateTime: Date }} input
 * @returns {Promise<{ available: boolean, message: string, extension: object }>}
 */
async function requestBookingExtension({ bookingId, customerId, requestedReturnDateTime }) {
  const initialBooking = await prisma.booking.findUnique({
    where: { id: bookingId },
    select: {
      id: true,
      customerId: true,
      vehicleId: true,
      bookingStatus: true,
      returnDateTime: true,
    },
  });

  if (!initialBooking) {
    throw new AppError('Booking not found', 404);
  }

  if (initialBooking.customerId !== customerId) {
    throw new AppError('You do not have permission to extend this booking', 403);
  }

  if (initialBooking.bookingStatus !== 'ACTIVE') {
    throw new AppError('Only active bookings can request a return time extension', 400);
  }

  if (requestedReturnDateTime <= new Date(initialBooking.returnDateTime)) {
    throw new AppError(
      'Requested return date and time must be later than the current booking return time',
      400
    );
  }

  return acquireVehicleLock(initialBooking.vehicleId, async () =>
    prisma.$transaction(async (tx) => {
      if (typeof tx.$queryRaw === 'function') {
        await tx.$queryRaw`SELECT id FROM Vehicle WHERE id = ${initialBooking.vehicleId} FOR UPDATE`;
      }

      const booking = await tx.booking.findUnique({
        where: { id: bookingId },
        include: { vehicle: true },
      });

      if (!booking) {
        throw new AppError('Booking not found', 404);
      }

      if (booking.bookingStatus !== 'ACTIVE') {
        throw new AppError('Only active bookings can request a return time extension', 400);
      }

      const oldReturnDateTime = new Date(booking.returnDateTime);
      if (requestedReturnDateTime <= oldReturnDateTime) {
        throw new AppError(
          'Requested return date and time must be later than the current booking return time',
          400
        );
      }

      if (!booking.vehicle || booking.vehicle.isDeleted || booking.vehicle.status === 'INACTIVE') {
        throw new AppError('Vehicle is inactive and cannot be extended', 400);
      }

      if (booking.vehicle.status === 'MAINTENANCE') {
        throw new AppError('Vehicle is under maintenance and cannot be extended', 400);
      }

      const maintenanceConflict = await findConflictingMaintenance(tx, {
        vehicleId: booking.vehicleId,
        requestedStart: oldReturnDateTime,
        requestedEnd: requestedReturnDateTime,
      });

      if (maintenanceConflict) {
        throw new AppError('Vehicle has scheduled maintenance during the requested extension period.', 409);
      }

      const bookingConflict = await findConflictingBooking(tx, {
        vehicleId: booking.vehicleId,
        requestedStart: oldReturnDateTime,
        requestedEnd: requestedReturnDateTime,
        excludeBookingId: booking.id,
        now: new Date(),
      });

      if (bookingConflict) {
        throw new AppError(
          'Vehicle is already booked during the requested extension period.',
          409
        );
      }

      const { totalAmount } = calculateRentalBreakdown(
        oldReturnDateTime,
        requestedReturnDateTime,
        booking.rentalDuration,
        booking.rentalPriceSnapshot
      );

      const extension = await tx.bookingExtension.create({
        data: {
          bookingId: booking.id,
          oldReturnDateTime,
          requestedReturnDateTime,
          additionalRentalAmount: totalAmount,
          status: 'PENDING_PAYMENT',
        },
      });

      return {
        available: true,
        message: 'Vehicle is available for extension. Complete payment to confirm the new return time.',
        extension: formatExtension(extension),
      };
    })
  );
}

module.exports = {
  formatExtension,
  requestBookingExtension,
};
