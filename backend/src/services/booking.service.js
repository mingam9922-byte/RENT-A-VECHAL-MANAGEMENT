const crypto = require('crypto');
const env = require('../config/environment');
const { prisma } = require('../config/database');
const AppError = require('../utils/appError');
const { acquireVehicleLock } = require('../utils/vehicleLock');
const {
  formatUtcToShopLocal,
  getShopDateUtcRange,
  calculateRentalBreakdown,
} = require('../utils/datetime');
const {
  findConflictingBooking,
  findConflictingMaintenance,
} = require('./availability.service');

/**
 * Generates a unique human-readable booking number (e.g., BK-20261210-A1B2C3).
 *
 * @param {Date} [now=new Date()]
 * @returns {string}
 */
function generateBookingNumber(now = new Date()) {
  const localStr = formatUtcToShopLocal(now) || now.toISOString();
  const datePart = localStr.slice(0, 10).replace(/-/g, '');
  const randomPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `BK-${datePart}-${randomPart}`;
}

/**
 * Formats a Prisma booking record into a consistent API response object
 * with UTC timestamps and Asia/Kolkata boundary representations.
 *
 * @param {object} booking
 * @returns {object}
 */
function formatBooking(booking) {
  const breakdown = calculateRentalBreakdown(
    new Date(booking.pickupDateTime),
    new Date(booking.returnDateTime),
    booking.rentalDuration,
    booking.rentalPriceSnapshot
  );

  const formatted = {
    id: booking.id,
    bookingNumber: booking.bookingNumber,
    customerId: booking.customerId,
    vehicleId: booking.vehicleId,
    pickupDateTime: booking.pickupDateTime,
    returnDateTime: booking.returnDateTime,
    pickupDateTimeLocal: formatUtcToShopLocal(booking.pickupDateTime),
    returnDateTimeLocal: formatUtcToShopLocal(booking.returnDateTime),
    actualPickupDateTime: booking.actualPickupDateTime,
    actualReturnDateTime: booking.actualReturnDateTime,
    shopTimezone: env.shopTimezone,
    rentalPriceSnapshot: Number(booking.rentalPriceSnapshot),
    rentalDuration: booking.rentalDuration,
    durationUnits: breakdown.durationUnits,
    estimatedRentalAmount: breakdown.totalAmount,
    bookingStatus: booking.bookingStatus,
    paymentStatus: booking.paymentStatus,
    reservationExpiresAt: booking.reservationExpiresAt,
    reservationExpiresAtLocal: formatUtcToShopLocal(booking.reservationExpiresAt),
    cancelledAt: booking.cancelledAt,
    cancellationReason: booking.cancellationReason,
    createdAt: booking.createdAt,
    updatedAt: booking.updatedAt,
  };

  if (booking.vehicle) {
    formatted.vehicle = {
      id: booking.vehicle.id,
      vehicleName: booking.vehicle.vehicleName,
      brand: booking.vehicle.brand,
      model: booking.vehicle.model,
      registrationNumber: booking.vehicle.registrationNumber,
      vehicleType: booking.vehicle.vehicleType,
      fuelType: booking.vehicle.fuelType,
      rentalPrice: Number(booking.vehicle.rentalPrice),
      rentalDuration: booking.vehicle.rentalDuration,
      securityDeposit: Number(booking.vehicle.securityDeposit),
      image: booking.vehicle.image,
      status: booking.vehicle.status,
    };
  }

  if (booking.customer) {
    formatted.customer = {
      id: booking.customer.id,
      fullName: booking.customer.fullName,
      email: booking.customer.email,
      phone: booking.customer.phone,
    };
  }

  if (Array.isArray(booking.extensions)) {
    formatted.extensions = booking.extensions.map((ext) => ({
      id: ext.id,
      bookingId: ext.bookingId,
      oldReturnDateTime: ext.oldReturnDateTime,
      requestedReturnDateTime: ext.requestedReturnDateTime,
      oldReturnDateTimeLocal: formatUtcToShopLocal(ext.oldReturnDateTime),
      requestedReturnDateTimeLocal: formatUtcToShopLocal(ext.requestedReturnDateTime),
      additionalRentalAmount: Number(ext.additionalRentalAmount),
      status: ext.status,
      createdAt: ext.createdAt,
      updatedAt: ext.updatedAt,
    }));
  }

  return formatted;
}

/**
 * Creates a temporary PENDING_PAYMENT booking for a specific physical vehicle
 * using per-vehicle locking and MySQL row-level locking (SELECT ... FOR UPDATE).
 *
 * @param {{ customerId: number, vehicleId: number, pickupDateTime: Date, returnDateTime: Date }} input
 * @returns {Promise<object>}
 */
async function createBooking({ customerId, vehicleId, pickupDateTime, returnDateTime }) {
  return acquireVehicleLock(vehicleId, async () =>
    prisma.$transaction(async (tx) => {
      // Acquire a pessimistic MySQL row lock on this physical vehicle row to serialize competing transactions.
      if (typeof tx.$queryRaw === 'function') {
        await tx.$queryRaw`SELECT id FROM Vehicle WHERE id = ${vehicleId} FOR UPDATE`;
      }

      const vehicle = await tx.vehicle.findFirst({
        where: { id: vehicleId, isDeleted: false },
      });

      if (!vehicle) {
        throw new AppError('Vehicle not found', 404);
      }

      if (vehicle.status === 'MAINTENANCE') {
        throw new AppError('Vehicle is currently under maintenance and cannot be booked', 400);
      }

      if (vehicle.status === 'INACTIVE') {
        throw new AppError('Vehicle is inactive and cannot be booked', 400);
      }

      if (vehicle.status !== 'AVAILABLE') {
        throw new AppError('Vehicle is currently unavailable for booking', 400);
      }

      const maintenanceConflict = await findConflictingMaintenance(tx, {
        vehicleId,
        requestedStart: pickupDateTime,
        requestedEnd: returnDateTime,
      });

      if (maintenanceConflict) {
        throw new AppError('Vehicle is scheduled for maintenance during the selected time.', 409);
      }

      const now = new Date();
      const bookingConflict = await findConflictingBooking(tx, {
        vehicleId,
        requestedStart: pickupDateTime,
        requestedEnd: returnDateTime,
        now,
      });

      if (bookingConflict) {
        throw new AppError('Vehicle is not available for the selected time.', 409);
      }

      const reservationExpiresAt = new Date(
        now.getTime() + env.bookingReservationExpiryMinutes * 60 * 1000
      );

      const booking = await tx.booking.create({
        data: {
          bookingNumber: generateBookingNumber(now),
          customerId,
          vehicleId,
          pickupDateTime,
          returnDateTime,
          rentalPriceSnapshot: vehicle.rentalPrice,
          rentalDuration: vehicle.rentalDuration,
          bookingStatus: 'PENDING_PAYMENT',
          paymentStatus: 'UNPAID',
          reservationExpiresAt,
        },
        include: {
          vehicle: true,
        },
      });

      return formatBooking(booking);
    })
  );
}

/**
 * Lists the authenticated customer's bookings with category filtering, pagination, and sorting.
 *
 * @param {{ customerId: number, category?: string, status?: string, page: number, limit: number, sortOrder: 'asc' | 'desc' }} params
 * @returns {Promise<{ bookings: Array<object>, pagination: object }>}
 */
async function getCustomerBookings({ customerId, category, status, page, limit, sortOrder }) {
  const where = { customerId };

  if (status) {
    where.bookingStatus = status;
  } else if (category) {
    if (category === 'UPCOMING') {
      where.bookingStatus = { in: ['PENDING_PAYMENT', 'CONFIRMED'] };
    } else if (category === 'ACTIVE') {
      where.bookingStatus = 'ACTIVE';
    } else if (category === 'COMPLETED') {
      where.bookingStatus = 'COMPLETED';
    } else if (category === 'CANCELLED') {
      where.bookingStatus = 'CANCELLED';
    }
  }

  const skip = (page - 1) * limit;

  const [total, rows] = await Promise.all([
    prisma.booking.count({ where }),
    prisma.booking.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: sortOrder },
      include: {
        vehicle: true,
        extensions: {
          orderBy: { createdAt: 'desc' },
        },
      },
    }),
  ]);

  return {
    bookings: rows.map(formatBooking),
    pagination: {
      page,
      limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / limit),
    },
  };
}

/**
 * Retrieves full booking details for the booking owner, shopkeeper, or admin.
 *
 * @param {{ bookingId: number, requester: { id: number, role: string } }} params
 * @returns {Promise<object>}
 */
async function getBookingById({ bookingId, requester }) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      vehicle: true,
      customer: {
        select: {
          id: true,
          fullName: true,
          email: true,
          phone: true,
        },
      },
      extensions: {
        orderBy: { createdAt: 'desc' },
      },
    },
  });

  if (!booking) {
    throw new AppError('Booking not found', 404);
  }

  if (requester.role === 'CUSTOMER' && booking.customerId !== requester.id) {
    throw new AppError('You do not have permission to view this booking', 403);
  }

  return formatBooking(booking);
}

/**
 * Cancels an eligible pre-pickup booking while preserving history and leaving payment/refund processing to Step 5.
 *
 * @param {{ bookingId: number, requester: { id: number, role: string }, reason?: string }} params
 * @returns {Promise<object>}
 */
async function cancelBooking({ bookingId, requester, reason }) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { vehicle: true },
  });

  if (!booking) {
    throw new AppError('Booking not found', 404);
  }

  if (requester.role !== 'ADMIN' && booking.customerId !== requester.id) {
    throw new AppError('You do not have permission to cancel this booking', 403);
  }

  if (booking.bookingStatus === 'COMPLETED') {
    throw new AppError('Completed bookings cannot be cancelled', 400);
  }

  if (booking.bookingStatus === 'ACTIVE') {
    throw new AppError('Active rentals cannot be cancelled through the pre-pickup cancellation flow', 400);
  }

  if (booking.bookingStatus === 'CANCELLED' || booking.bookingStatus === 'EXPIRED') {
    throw new AppError(`Booking is already ${booking.bookingStatus.toLowerCase()}`, 400);
  }

  const updated = await prisma.booking.update({
    where: { id: bookingId },
    data: {
      bookingStatus: 'CANCELLED',
      cancelledAt: new Date(),
      cancellationReason: reason || null,
      reservationExpiresAt: null,
    },
    include: {
      vehicle: true,
      extensions: {
        orderBy: { createdAt: 'desc' },
      },
    },
  });

  return formatBooking(updated);
}

/**
 * Shared filterable booking list for Shopkeeper and Admin endpoints.
 *
 * @param {object} query
 * @returns {Promise<{ bookings: Array<object>, pagination: object }>}
 */
async function listStaffBookings(query) {
  const where = {};

  if (query.vehicleId) {
    where.vehicleId = query.vehicleId;
  }

  if (query.customerId) {
    where.customerId = query.customerId;
  }

  if (query.bookingStatus) {
    where.bookingStatus = query.bookingStatus;
  }

  if (query.search) {
    where.bookingNumber = { contains: query.search };
  }

  if (query.date) {
    const range = getShopDateUtcRange(query.date);
    if (!range) {
      throw new AppError('Invalid date filter. Expected YYYY-MM-DD', 400);
    }
    where.pickupDateTime = { lte: range.endUtc };
    where.returnDateTime = { gte: range.startUtc };
  }

  const page = query.page || 1;
  const limit = query.limit || 10;
  const skip = (page - 1) * limit;
  const sortOrder = query.sortOrder === 'asc' ? 'asc' : 'desc';

  const [total, rows] = await Promise.all([
    prisma.booking.count({ where }),
    prisma.booking.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: sortOrder },
      include: {
        vehicle: true,
        customer: {
          select: {
            id: true,
            fullName: true,
            email: true,
            phone: true,
          },
        },
        extensions: {
          orderBy: { createdAt: 'desc' },
        },
      },
    }),
  ]);

  return {
    bookings: rows.map(formatBooking),
    pagination: {
      page,
      limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / limit),
    },
  };
}

module.exports = {
  formatBooking,
  createBooking,
  getCustomerBookings,
  getBookingById,
  cancelBooking,
  listStaffBookings,
};
