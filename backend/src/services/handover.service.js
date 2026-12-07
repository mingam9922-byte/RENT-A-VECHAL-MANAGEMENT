const { prisma } = require('../config/database');
const AppError = require('../utils/appError');
const { formatUtcToShopLocal } = require('../utils/datetime');

function formatHandover(handover) {
  return {
    id: handover.id,
    bookingId: handover.bookingId,
    bookingNumber: handover.booking ? handover.booking.bookingNumber : undefined,
    vehicleId: handover.vehicleId,
    customerId: handover.customerId,
    shopkeeperId: handover.shopkeeperId,
    pickupDateTime: handover.pickupDateTime,
    returnDateTime: handover.returnDateTime,
    scheduledReturnDateTime: handover.scheduledReturnDateTime,
    pickupDateTimeLocal: formatUtcToShopLocal(handover.pickupDateTime),
    returnDateTimeLocal: formatUtcToShopLocal(handover.returnDateTime),
    scheduledReturnDateTimeLocal: formatUtcToShopLocal(handover.scheduledReturnDateTime),
    pickupFuelLevel: handover.pickupFuelLevel,
    returnFuelLevel: handover.returnFuelLevel,
    pickupNotes: handover.pickupNotes,
    returnNotes: handover.returnNotes,
    pickupApproved: handover.pickupApproved,
    returnApproved: handover.returnApproved,
    inspectionConfirmed: handover.inspectionConfirmed,
    lateMinutes: handover.lateMinutes,
    billableLateHours: handover.billableLateHours,
    lateHourlyRate: Number(handover.lateHourlyRate),
    latePenaltyAmount: Number(handover.latePenaltyAmount),
    latePenaltyCharged: handover.latePenaltyCharged,
    fuelAdjustments: Array.isArray(handover.fuelAdjustments)
      ? handover.fuelAdjustments.map((f) => ({
          ...f,
          compensationAmount: Number(f.compensationAmount),
        }))
      : undefined,
    vehicle: handover.vehicle
      ? {
          id: handover.vehicle.id,
          vehicleName: handover.vehicle.vehicleName,
          model: handover.vehicle.model,
          registrationNumber: handover.vehicle.registrationNumber,
        }
      : undefined,
    customer: handover.customer
      ? {
          id: handover.customer.id,
          fullName: handover.customer.fullName,
          email: handover.customer.email,
        }
      : undefined,
    createdAt: handover.createdAt,
    updatedAt: handover.updatedAt,
  };
}

/**
 * Customer views handover details for their own booking.
 */
async function getCustomerHandover({ bookingId, customerId }) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      vehicle: true,
      handover: {
        include: {
          fuelAdjustments: true,
          vehicle: true,
        },
      },
      pickupVerification: true,
    },
  });

  if (!booking) {
    throw new AppError('Booking not found', 404);
  }

  if (booking.customerId !== customerId) {
    throw new AppError('You do not have permission to view this booking handover', 403);
  }

  return {
    bookingId: booking.id,
    bookingNumber: booking.bookingNumber,
    bookingStatus: booking.bookingStatus,
    verificationStatus: booking.pickupVerification
      ? {
          otpVerified: booking.pickupVerification.isVerified,
          identityConfirmed: booking.pickupVerification.identityConfirmed,
          verifiedAt: booking.pickupVerification.verifiedAt,
        }
      : { otpVerified: false, identityConfirmed: false, verifiedAt: null },
    handover: booking.handover ? formatHandover(booking.handover) : null,
  };
}

/**
 * Customer views return status, late penalty details, fuel adjustments, and deposit refund status.
 */
async function getCustomerReturnStatus({ bookingId, customerId }) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      handover: {
        include: { fuelAdjustments: true },
      },
      securityDeposit: true,
    },
  });

  if (!booking) {
    throw new AppError('Booking not found', 404);
  }

  if (booking.customerId !== customerId) {
    throw new AppError('You do not have permission to view this booking return status', 403);
  }

  return {
    bookingId: booking.id,
    bookingNumber: booking.bookingNumber,
    bookingStatus: booking.bookingStatus,
    actualPickupDateTime: booking.actualPickupDateTime,
    actualReturnDateTime: booking.actualReturnDateTime,
    returnApproved: booking.handover ? booking.handover.returnApproved : false,
    inspectionConfirmed: booking.handover ? booking.handover.inspectionConfirmed : false,
    lateReturn: booking.handover
      ? {
          lateMinutes: booking.handover.lateMinutes,
          billableLateHours: booking.handover.billableLateHours,
          lateHourlyRate: Number(booking.handover.lateHourlyRate),
          latePenaltyAmount: Number(booking.handover.latePenaltyAmount),
          latePenaltyCharged: booking.handover.latePenaltyCharged,
        }
      : null,
    fuelAdjustments:
      booking.handover && Array.isArray(booking.handover.fuelAdjustments)
        ? booking.handover.fuelAdjustments.map((f) => ({
            ...f,
            compensationAmount: Number(f.compensationAmount),
          }))
        : [],
    securityDeposit: booking.securityDeposit
      ? {
          originalAmount: Number(booking.securityDeposit.originalAmount),
          deductedAmount: Number(booking.securityDeposit.deductedAmount),
          refundableAmount: Number(booking.securityDeposit.refundableAmount),
          depositStatus: booking.securityDeposit.depositStatus,
          releasedAt: booking.securityDeposit.releasedAt,
        }
      : null,
  };
}

/**
 * Admin views all vehicle handovers.
 */
async function listAdminHandovers({ page = 1, limit = 10, returnApproved }) {
  const where = {};
  if (returnApproved !== undefined) {
    where.returnApproved = returnApproved;
  }

  const skip = (page - 1) * limit;
  const [total, rows] = await Promise.all([
    prisma.vehicleHandover.count({ where }),
    prisma.vehicleHandover.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        booking: true,
        vehicle: true,
        customer: { select: { id: true, fullName: true, email: true } },
        fuelAdjustments: true,
      },
    }),
  ]);

  return {
    handovers: rows.map(formatHandover),
    pagination: {
      page,
      limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / limit),
    },
  };
}

/**
 * Admin views pickup OTP & identity verification records.
 */
async function listAdminPickupVerifications({ page = 1, limit = 10 }) {
  const skip = (page - 1) * limit;
  const [total, rows] = await Promise.all([
    prisma.pickupVerification.count(),
    prisma.pickupVerification.findMany({
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        booking: { select: { id: true, bookingNumber: true, bookingStatus: true } },
        customer: { select: { id: true, fullName: true, email: true } },
        shopkeeper: { select: { id: true, fullName: true, email: true } },
      },
    }),
  ]);

  return {
    verifications: rows.map((v) => ({
      id: v.id,
      bookingId: v.bookingId,
      booking: v.booking,
      customer: v.customer,
      shopkeeper: v.shopkeeper,
      isOtpVerified: v.isVerified,
      attempts: v.attempts,
      otpVerifiedAt: v.verifiedAt,
      identityConfirmed: v.identityConfirmed,
      identityConfirmedByShopkeeperId: v.identityConfirmedByShopkeeperId,
      identityConfirmedAt: v.identityConfirmedAt,
      createdAt: v.createdAt,
      updatedAt: v.updatedAt,
    })),
    pagination: {
      page,
      limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / limit),
    },
  };
}

module.exports = {
  formatHandover,
  getCustomerHandover,
  getCustomerReturnStatus,
  listAdminHandovers,
  listAdminPickupVerifications,
};
