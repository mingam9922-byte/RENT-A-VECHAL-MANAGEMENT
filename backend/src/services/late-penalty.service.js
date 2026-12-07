const { prisma } = require('../config/database');
const AppError = require('../utils/appError');
const { toPaise } = require('./payment-calculation.service');
const returnService = require('./return.service');
const { recordFinancialAudit } = require('./audit.service');

function formatLatePenalty(penalty) {
  return {
    ...penalty,
    hourlyRate: Number(penalty.hourlyRate),
    calculatedPenalty: Number(penalty.calculatedPenalty),
    finalPenalty: Number(penalty.finalPenalty),
  };
}

/**
 * Calculates and records a LatePenalty for a booking without modifying
 * the original booking rentalPriceSnapshot and without duplicate charging.
 */
async function calculateAndRecordLatePenalty({
  bookingId,
  shopkeeperId,
  actualReturnTimeOverride,
}) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      handover: true,
      latePenalty: true,
    },
  });

  if (!booking) {
    throw new AppError('Booking not found', 404);
  }

  if (booking.latePenalty) {
    throw new AppError('Late penalty has already been calculated for this booking', 409);
  }

  const actualReturnTime =
    actualReturnTimeOverride ||
    booking.actualReturnDateTime ||
    (booking.handover ? booking.handover.returnDateTime : null);

  if (!actualReturnTime) {
    throw new AppError(
      'Actual return timestamp is required before calculating a late return penalty',
      400
    );
  }

  const { hourlyPenaltyRupees, graceMinutes } = await returnService.getLateReturnSettings(prisma);
  const calc = returnService.calculateLateReturnPenalty({
    scheduledReturnDateTime: booking.returnDateTime,
    actualReturnDateTime: actualReturnTime,
    hourlyRateRupees: hourlyPenaltyRupees,
    graceMinutes,
  });

  const penaltyPaise = toPaise(calc.latePenaltyAmount);
  const initialStatus = penaltyPaise > 0 ? 'PENDING_PAYMENT' : 'CALCULATED';

  const penalty = await prisma.$transaction(async (tx) => {
    const created = await tx.latePenalty.create({
      data: {
        bookingId: booking.id,
        customerId: booking.customerId,
        scheduledReturnTime: booking.returnDateTime,
        actualReturnTime: new Date(actualReturnTime),
        lateMinutes: calc.lateMinutes,
        graceMinutes: calc.graceMinutes,
        billableLateHours: calc.billableLateHours,
        hourlyRate: calc.lateHourlyRate,
        calculatedPenalty: calc.latePenaltyAmount,
        finalPenalty: calc.latePenaltyAmount,
        status: initialStatus,
      },
    });

    await recordFinancialAudit(tx, {
      actorUserId: shopkeeperId,
      actorRole: 'SHOPKEEPER',
      action: 'LATE_PENALTY_CALCULATED',
      entityType: 'LATE_PENALTY',
      entityId: created.id,
      bookingId: booking.id,
      amount: calc.latePenaltyAmount,
      metadata: {
        lateMinutes: calc.lateMinutes,
        graceMinutes: calc.graceMinutes,
        billableLateHours: calc.billableLateHours,
        hourlyRate: calc.lateHourlyRate,
      },
    });

    return created;
  });

  return formatLatePenalty(penalty);
}

/**
 * Customer views late penalty for their own booking.
 */
async function getCustomerLatePenalty({ bookingId, customerId }) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { latePenalty: true },
  });

  if (!booking) {
    throw new AppError('Booking not found', 404);
  }

  if (booking.customerId !== customerId) {
    throw new AppError('You do not have permission to view this booking late penalty', 403);
  }

  if (!booking.latePenalty) {
    return {
      bookingId: booking.id,
      bookingNumber: booking.bookingNumber,
      hasLatePenalty: false,
      latePenalty: null,
    };
  }

  return {
    bookingId: booking.id,
    bookingNumber: booking.bookingNumber,
    hasLatePenalty: true,
    latePenalty: formatLatePenalty(booking.latePenalty),
  };
}

/**
 * Admin lists late penalties with status filter and pagination.
 */
async function listAdminLatePenalties({ status, page = 1, limit = 10 }) {
  const where = {};
  if (status) where.status = status;

  const skip = (page - 1) * limit;
  const [total, rows] = await Promise.all([
    prisma.latePenalty.count({ where }),
    prisma.latePenalty.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        booking: { select: { id: true, bookingNumber: true, bookingStatus: true } },
        customer: { select: { id: true, fullName: true, email: true } },
      },
    }),
  ]);

  return {
    penalties: rows.map(formatLatePenalty),
    pagination: {
      page,
      limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / limit),
    },
  };
}

/**
 * Admin waives an eligible late return penalty.
 */
async function waiveLatePenalty({ penaltyId, adminId, reason }) {
  const penalty = await prisma.latePenalty.findUnique({
    where: { id: penaltyId },
  });

  if (!penalty) {
    throw new AppError('Late penalty record not found', 404);
  }

  if (penalty.status === 'PAID') {
    throw new AppError('Cannot waive a late penalty that has already been paid', 400);
  }

  if (penalty.status === 'WAIVED') {
    throw new AppError('Late penalty has already been waived', 409);
  }

  const updated = await prisma.$transaction(async (tx) => {
    const saved = await tx.latePenalty.update({
      where: { id: penaltyId },
      data: {
        finalPenalty: '0.00',
        status: 'WAIVED',
        waiverReason: reason,
      },
    });

    await recordFinancialAudit(tx, {
      actorUserId: adminId,
      actorRole: 'ADMIN',
      action: 'LATE_PENALTY_WAIVED',
      entityType: 'LATE_PENALTY',
      entityId: saved.id,
      bookingId: saved.bookingId,
      amount: penalty.calculatedPenalty,
      metadata: { reason },
    });

    return saved;
  });

  return formatLatePenalty(updated);
}

module.exports = {
  formatLatePenalty,
  calculateAndRecordLatePenalty,
  getCustomerLatePenalty,
  listAdminLatePenalties,
  waiveLatePenalty,
};
