const { prisma } = require('../config/database');
const AppError = require('../utils/appError');
const { calculateDepositRefundBreakdown } = require('./payment-calculation.service');
const gatewayService = require('./payment-gateway.service');
const { generateRefundReference, formatRefund } = require('./refund.service');
const { recordFinancialAudit } = require('./audit.service');

function formatDeposit(deposit) {
  return {
    id: deposit.id,
    bookingId: deposit.bookingId,
    bookingNumber: deposit.booking ? deposit.booking.bookingNumber : undefined,
    customerId: deposit.customerId,
    originalAmount: Number(deposit.originalAmount),
    deductedAmount: Number(deposit.deductedAmount),
    refundableAmount: Number(deposit.refundableAmount),
    depositStatus: deposit.depositStatus,
    releasedAt: deposit.releasedAt,
    createdAt: deposit.createdAt,
    updatedAt: deposit.updatedAt,
  };
}

/**
 * Processes security deposit release after return approval (clean return or approved deduction).
 * Shopkeeper can approve ordinary clean returns directly without separate admin approval.
 *
 * @param {{ bookingId: number, actor: { id: number, role: string }, approvedDeductionAmount?: number, reason?: string }} params
 */
async function releaseSecurityDeposit({
  bookingId,
  actor,
  approvedDeductionAmount = 0,
  reason,
}) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { securityDeposit: true },
  });

  if (!booking) {
    throw new AppError('Booking not found', 404);
  }

  if (booking.bookingStatus !== 'COMPLETED') {
    throw new AppError(
      'Security deposit can only be refunded after the rental return is completed',
      400
    );
  }

  const deposit = booking.securityDeposit;
  if (!deposit) {
    throw new AppError('No security deposit record found for this booking', 404);
  }

  if (deposit.depositStatus !== 'HELD') {
    throw new AppError(
      `Security deposit cannot be released twice (current status: ${deposit.depositStatus})`,
      409
    );
  }

  const effectiveDeductionAmount =
    Number(approvedDeductionAmount) > 0
      ? approvedDeductionAmount
      : Number(deposit.deductedAmount || 0);

  const breakdown = calculateDepositRefundBreakdown({
    originalDeposit: deposit.originalAmount,
    approvedDeduction: effectiveDeductionAmount,
  });

  // Full deduction: no gateway refund needed, mark deposit DEDUCTED
  if (breakdown.refundablePaise === 0) {
    const updatedDeposit = await prisma.$transaction(async (tx) => {
      const saved = await tx.securityDeposit.update({
        where: { id: deposit.id },
        data: {
          deductedAmount: breakdown.deductedAmount,
          refundableAmount: '0.00',
          depositStatus: 'DEDUCTED',
          releasedAt: new Date(),
        },
        include: { booking: true },
      });

      await recordFinancialAudit(tx, {
        actorUserId: actor.id,
        actorRole: actor.role,
        action: 'DEPOSIT_FULLY_DEDUCTED',
        entityType: 'SECURITY_DEPOSIT',
        entityId: saved.id,
        bookingId,
        amount: breakdown.deductedAmount,
        metadata: { reason: reason || 'Approved full deposit deduction' },
      });

      return saved;
    });

    return {
      deposit: formatDeposit(updatedDeposit),
      refund: null,
    };
  }

  const payment = await prisma.payment.findFirst({
    where: {
      bookingId,
      paymentStatus: { in: ['SUCCESS', 'PARTIALLY_REFUNDED', 'REFUND_PENDING'] },
    },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
  });

  if (!payment || !payment.gatewayPaymentId) {
    throw new AppError('No verified paid transaction found for deposit refund', 400);
  }

  const existingDepositRefund = await prisma.refund.findFirst({
    where: {
      bookingId,
      refundType: 'DEPOSIT_RELEASE',
      refundStatus: { not: 'FAILED' },
    },
  });

  if (existingDepositRefund) {
    throw new AppError('Deposit refund has already been initiated for this booking', 409);
  }

  const refundReference = generateRefundReference();

  const refund = await prisma.refund.create({
    data: {
      paymentId: payment.id,
      bookingId,
      refundReference,
      rentalRefundAmount: '0.00',
      gstAdjustmentAmount: '0.00',
      depositRefundAmount: breakdown.refundableAmount,
      totalRefundAmount: breakdown.refundableAmount,
      refundReason:
        reason ||
        (breakdown.deductedPaise > 0
          ? 'Partial security deposit refund after approved deduction'
          : 'Full security deposit refund on clean return'),
      refundType: 'DEPOSIT_RELEASE',
      refundStatus: 'INITIATED',
    },
  });

  try {
    const isDemoPayment = payment.gatewayName === 'DEMO_SIMULATED';
    const gatewayRefund = isDemoPayment
      ? { refundId: `demo_refund_${refundReference}` }
      : await gatewayService.initiateGatewayRefund({
          gatewayPaymentId: payment.gatewayPaymentId,
          amountPaise: breakdown.refundablePaise,
          receipt: refundReference,
          notes: {
            bookingId: String(bookingId),
            refundType: 'DEPOSIT_RELEASE',
          },
        });

    const resolvedDepositStatus = isDemoPayment
      ? breakdown.deductedPaise > 0
        ? 'PARTIALLY_REFUNDED'
        : 'REFUNDED'
      : 'REFUND_PENDING';

    const result = await prisma.$transaction(async (tx) => {
      const savedRefund = await tx.refund.update({
        where: { id: refund.id },
        data: {
          gatewayRefundId: gatewayRefund.refundId,
          refundStatus: isDemoPayment ? 'SUCCESS' : 'PROCESSING',
          ...(isDemoPayment ? { processedAt: new Date() } : {}),
        },
        include: { booking: true },
      });

      const savedDeposit = await tx.securityDeposit.update({
        where: { id: deposit.id },
        data: {
          deductedAmount: breakdown.deductedAmount,
          refundableAmount: breakdown.refundableAmount,
          depositStatus: resolvedDepositStatus,
          ...(isDemoPayment ? { releasedAt: new Date() } : {}),
        },
        include: { booking: true },
      });

      await recordFinancialAudit(tx, {
        actorUserId: actor.id,
        actorRole: actor.role,
        action: isDemoPayment ? 'DEMO_DEPOSIT_REFUND_SIMULATED' : 'DEPOSIT_REFUND_INITIATED',
        entityType: 'SECURITY_DEPOSIT',
        entityId: savedDeposit.id,
        bookingId,
        amount: breakdown.refundableAmount,
        metadata: {
          refundReference,
          gatewayRefundId: gatewayRefund.refundId,
          deductedAmount: breakdown.deductedAmount,
          refundableAmount: breakdown.refundableAmount,
          simulated: isDemoPayment,
        },
      });

      return { savedDeposit, savedRefund };
    });

    return {
      deposit: formatDeposit(result.savedDeposit),
      refund: formatRefund(result.savedRefund),
    };
  } catch (error) {
    await prisma.refund.update({
      where: { id: refund.id },
      data: {
        refundStatus: 'FAILED',
        failureReason: error.message || 'Gateway deposit refund failed',
      },
    });

    await recordFinancialAudit(prisma, {
      actorUserId: actor.id,
      actorRole: actor.role,
      action: 'DEPOSIT_REFUND_FAILED',
      entityType: 'SECURITY_DEPOSIT',
      entityId: deposit.id,
      bookingId,
      amount: breakdown.refundableAmount,
      metadata: { refundReference, error: error.message },
    });

    throw error;
  }
}

/**
 * Admin read-only security deposit monitoring endpoint.
 */
async function listAdminDeposits({ status, search, page, limit }) {
  const where = {};
  if (status) {
    where.depositStatus = status;
  }
  if (search) {
    where.booking = {
      bookingNumber: { contains: search },
    };
  }

  const skip = (page - 1) * limit;
  const [total, rows] = await Promise.all([
    prisma.securityDeposit.count({ where }),
    prisma.securityDeposit.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: { booking: true },
    }),
  ]);

  return {
    deposits: rows.map(formatDeposit),
    pagination: {
      page,
      limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / limit),
    },
  };
}

module.exports = {
  formatDeposit,
  releaseSecurityDeposit,
  listAdminDeposits,
};
