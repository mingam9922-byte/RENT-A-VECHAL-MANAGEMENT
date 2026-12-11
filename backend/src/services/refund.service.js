const crypto = require('crypto');
const { prisma } = require('../config/database');
const AppError = require('../utils/appError');
const { formatUtcToShopLocal } = require('../utils/datetime');
const { calculateCancellationRefundBreakdown } = require('./payment-calculation.service');
const gatewayService = require('./payment-gateway.service');
const { recordFinancialAudit } = require('./audit.service');

function generateRefundReference() {
  const datePart = (formatUtcToShopLocal(new Date()) || new Date().toISOString())
    .slice(0, 10)
    .replace(/-/g, '');
  const suffix = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `REF-${datePart}-${suffix}`;
}

function formatRefund(refund) {
  return {
    id: refund.id,
    paymentId: refund.paymentId,
    bookingId: refund.bookingId,
    bookingNumber: refund.booking ? refund.booking.bookingNumber : undefined,
    refundReference: refund.refundReference,
    gatewayRefundId: refund.gatewayRefundId,
    rentalRefundAmount: Number(refund.rentalRefundAmount),
    gstAdjustmentAmount: Number(refund.gstAdjustmentAmount),
    depositRefundAmount: Number(refund.depositRefundAmount),
    totalRefundAmount: Number(refund.totalRefundAmount),
    refundReason: refund.refundReason,
    refundType: refund.refundType,
    refundStatus: refund.refundStatus,
    failureReason: refund.failureReason,
    processedAt: refund.processedAt,
    createdAt: refund.createdAt,
    updatedAt: refund.updatedAt,
  };
}

/**
 * Initiates a cancellation refund (rental + GST adjustment + 100% deposit) via the payment gateway.
 * Remains PROCESSING until verified gateway webhook confirmation arrives.
 *
 * @param {{ bookingId: number, requester: { id: number, role: string }, reason?: string }} params
 */
async function initiateCancellationRefund({ bookingId, requester, reason }) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { securityDeposit: true },
  });

  if (!booking) {
    throw new AppError('Booking not found', 404);
  }

  if (requester.role !== 'ADMIN' && booking.customerId !== requester.id) {
    throw new AppError('You do not have permission to request a refund for this booking', 403);
  }

  if (booking.bookingStatus !== 'CANCELLED') {
    throw new AppError('Cancellation refund can only be initiated for a CANCELLED booking', 400);
  }

  const payment = await prisma.payment.findFirst({
    where: {
      bookingId,
      paymentStatus: { in: ['SUCCESS', 'REFUND_PENDING', 'PARTIALLY_REFUNDED'] },
    },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
  });

  if (!payment || !payment.gatewayPaymentId) {
    throw new AppError('No verified paid transaction found to refund for this booking', 400);
  }

  const existingRefund = await prisma.refund.findFirst({
    where: {
      bookingId,
      refundType: 'CANCELLATION',
      refundStatus: { not: 'FAILED' },
    },
  });

  if (existingRefund) {
    throw new AppError('Cancellation refund has already been initiated for this booking', 409);
  }

  const breakdown = calculateCancellationRefundBreakdown({
    rentalAmount: payment.rentalAmount,
    gstAmount: payment.gstAmount,
    depositAmount: payment.depositAmount,
  });

  const refundReference = generateRefundReference();

  const refund = await prisma.refund.create({
    data: {
      paymentId: payment.id,
      bookingId,
      refundReference,
      rentalRefundAmount: breakdown.rentalRefundAmount,
      gstAdjustmentAmount: breakdown.gstAdjustmentAmount,
      depositRefundAmount: breakdown.depositRefundAmount,
      totalRefundAmount: breakdown.totalRefundAmount,
      refundReason: reason || booking.cancellationReason || 'Eligible booking cancellation refund',
      refundType: 'CANCELLATION',
      refundStatus: 'INITIATED',
    },
  });

  try {
    const isDemoPayment = payment.gatewayName === 'DEMO_SIMULATED';
    const gatewayRefund = isDemoPayment
      ? { refundId: `demo_refund_${refundReference}` }
      : await gatewayService.initiateGatewayRefund({
          gatewayPaymentId: payment.gatewayPaymentId,
          amountPaise: breakdown.totalRefundPaise,
          receipt: refundReference,
          notes: {
            bookingId: String(bookingId),
            refundType: 'CANCELLATION',
          },
        });

    const updatedRefund = await prisma.$transaction(async (tx) => {
      const saved = await tx.refund.update({
        where: { id: refund.id },
        data: {
          gatewayRefundId: gatewayRefund.refundId,
          refundStatus: isDemoPayment ? 'SUCCESS' : 'PROCESSING',
          ...(isDemoPayment ? { processedAt: new Date() } : {}),
        },
        include: { booking: true },
      });

      await tx.payment.update({
        where: { id: payment.id },
        data: { paymentStatus: isDemoPayment ? 'REFUNDED' : 'REFUND_PENDING' },
      });

      await tx.booking.update({
        where: { id: bookingId },
        data: { paymentStatus: isDemoPayment ? 'REFUNDED' : 'REFUND_PENDING' },
      });

      await tx.securityDeposit.updateMany({
        where: { bookingId },
        data: {
          depositStatus: isDemoPayment ? 'REFUNDED' : 'REFUND_PENDING',
          ...(isDemoPayment ? { releasedAt: new Date() } : {}),
        },
      });

      await recordFinancialAudit(tx, {
        actorUserId: requester.id,
        actorRole: requester.role,
        action: isDemoPayment ? 'DEMO_REFUND_SIMULATED' : 'REFUND_INITIATED',
        entityType: 'REFUND',
        entityId: saved.id,
        bookingId,
        amount: saved.totalRefundAmount,
        metadata: {
          refundReference,
          gatewayRefundId: gatewayRefund.refundId,
          refundType: 'CANCELLATION',
          simulated: isDemoPayment,
        },
      });

      return saved;
    });

    return formatRefund(updatedRefund);
  } catch (error) {
    await prisma.refund.update({
      where: { id: refund.id },
      data: {
        refundStatus: 'FAILED',
        failureReason: error.message || 'Gateway refund request failed',
      },
    });

    await recordFinancialAudit(prisma, {
      actorUserId: requester.id,
      actorRole: requester.role,
      action: 'REFUND_FAILED',
      entityType: 'REFUND',
      entityId: refund.id,
      bookingId,
      amount: refund.totalRefundAmount,
      metadata: { refundReference, error: error.message },
    });

    throw error;
  }
}

/**
 * Admin read-only refund monitoring endpoint.
 */
async function listAdminRefunds({ status, search, page, limit }) {
  const where = {};
  if (status) {
    where.refundStatus = status;
  }
  if (search) {
    where.OR = [
      { refundReference: { contains: search } },
      { booking: { bookingNumber: { contains: search } } },
    ];
  }

  const skip = (page - 1) * limit;
  const [total, rows] = await Promise.all([
    prisma.refund.count({ where }),
    prisma.refund.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: { booking: true },
    }),
  ]);

  return {
    refunds: rows.map(formatRefund),
    pagination: {
      page,
      limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / limit),
    },
  };
}

module.exports = {
  generateRefundReference,
  formatRefund,
  initiateCancellationRefund,
  listAdminRefunds,
};
