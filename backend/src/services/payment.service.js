const crypto = require('crypto');
const env = require('../config/environment');
const { prisma } = require('../config/database');
const AppError = require('../utils/appError');
const { formatUtcToShopLocal } = require('../utils/datetime');
const {
  toPaise,
  paiseToRupees,
  calculateCheckoutBreakdown,
} = require('./payment-calculation.service');
const gatewayService = require('./payment-gateway.service');
const { recordFinancialAudit } = require('./audit.service');

/**
 * Generates a unique internal payment reference.
 */
function generatePaymentReference() {
  const datePart = (formatUtcToShopLocal(new Date()) || new Date().toISOString())
    .slice(0, 10)
    .replace(/-/g, '');
  const suffix = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `PAY-${datePart}-${suffix}`;
}

/**
 * Formats a Prisma Payment record for clean API responses.
 *
 * @param {object} payment
 * @returns {object}
 */
function formatPayment(payment) {
  const formatted = {
    id: payment.id,
    bookingId: payment.bookingId,
    customerId: payment.customerId,
    paymentReference: payment.paymentReference,
    gatewayOrderId: payment.gatewayOrderId,
    gatewayPaymentId: payment.gatewayPaymentId,
    rentalAmount: Number(payment.rentalAmount),
    gstAmount: Number(payment.gstAmount),
    depositAmount: Number(payment.depositAmount),
    totalAmount: Number(payment.totalAmount),
    gstRatePercent: Number(payment.gstRatePercent),
    currency: payment.currency,
    paymentStatus: payment.paymentStatus,
    gatewayName: payment.gatewayName,
    paidAt: payment.paidAt,
    paidAtLocal: formatUtcToShopLocal(payment.paidAt),
    createdAt: payment.createdAt,
    updatedAt: payment.updatedAt,
  };

  if (payment.booking) {
    formatted.bookingNumber = payment.booking.bookingNumber;
    formatted.booking = {
      id: payment.booking.id,
      bookingNumber: payment.booking.bookingNumber,
      bookingStatus: payment.booking.bookingStatus,
      paymentStatus: payment.booking.paymentStatus,
      pickupDateTime: payment.booking.pickupDateTime,
      returnDateTime: payment.booking.returnDateTime,
    };

    if (payment.booking.securityDeposit) {
      formatted.securityDeposit = {
        id: payment.booking.securityDeposit.id,
        originalAmount: Number(payment.booking.securityDeposit.originalAmount),
        deductedAmount: Number(payment.booking.securityDeposit.deductedAmount),
        refundableAmount: Number(payment.booking.securityDeposit.refundableAmount),
        depositStatus: payment.booking.securityDeposit.depositStatus,
        releasedAt: payment.booking.securityDeposit.releasedAt,
      };
    }
  }

  if (Array.isArray(payment.refunds)) {
    formatted.refunds = payment.refunds.map((r) => ({
      id: r.id,
      refundReference: r.refundReference,
      gatewayRefundId: r.gatewayRefundId,
      rentalRefundAmount: Number(r.rentalRefundAmount),
      gstAdjustmentAmount: Number(r.gstAdjustmentAmount),
      depositRefundAmount: Number(r.depositRefundAmount),
      totalRefundAmount: Number(r.totalRefundAmount),
      refundReason: r.refundReason,
      refundType: r.refundType,
      refundStatus: r.refundStatus,
      failureReason: r.failureReason,
      processedAt: r.processedAt,
      createdAt: r.createdAt,
    }));
  }

  return formatted;
}

/**
 * Creates a combined checkout payment order (rental + GST + security deposit)
 * computed strictly on the backend from database records.
 *
 * @param {{ bookingId: number, customerId: number }} input
 */
async function createPaymentOrder({ bookingId, customerId }) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      vehicle: true,
      customer: { select: { id: true, isDemo: true } },
    },
  });

  if (!booking) {
    throw new AppError('Booking not found', 404);
  }

  if (booking.customerId !== customerId) {
    throw new AppError('You do not have permission to pay for this booking', 403);
  }

  if (booking.bookingStatus !== 'PENDING_PAYMENT') {
    throw new AppError(
      `Payment order cannot be created because booking status is ${booking.bookingStatus}`,
      400
    );
  }

  const now = new Date();
  if (booking.reservationExpiresAt && new Date(booking.reservationExpiresAt) <= now) {
    throw new AppError('Booking reservation has expired. Please create a new booking.', 400);
  }

  const alreadyPaid = await prisma.payment.findFirst({
    where: { bookingId, paymentStatus: 'SUCCESS' },
    select: { id: true },
  });

  if (alreadyPaid) {
    throw new AppError('Payment has already been completed for this booking', 409);
  }

  const breakdown = calculateCheckoutBreakdown({
    pickupDateTime: booking.pickupDateTime,
    returnDateTime: booking.returnDateTime,
    rentalDuration: booking.rentalDuration,
    unitPrice: booking.rentalPriceSnapshot,
    securityDeposit: booking.vehicle.securityDeposit,
  });

  // Reuse an existing unpaid order if amounts still match to keep checkout idempotent
  const existingOpenOrder = await prisma.payment.findFirst({
    where: {
      bookingId,
      paymentStatus: { in: ['CREATED', 'PENDING'] },
    },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
  });

  if (
    existingOpenOrder &&
    existingOpenOrder.gatewayOrderId &&
    toPaise(existingOpenOrder.totalAmount) === breakdown.totalAmountPaise
  ) {
    const isSimulated = existingOpenOrder.gatewayName === 'DEMO_SIMULATED';
    return {
      payment: formatPayment(existingOpenOrder),
      gatewayOrder: {
        orderId: existingOpenOrder.gatewayOrderId,
        amountPaise: breakdown.totalAmountPaise,
        currency: existingOpenOrder.currency,
        keyId: isSimulated ? null : env.payment.razorpayKeyId,
        isSimulated,
      },
    };
  }

  const isDemoCustomer = Boolean(booking.customer?.isDemo);
  const paymentReference = generatePaymentReference();
  const gatewayOrder = isDemoCustomer
    ? {
        orderId: `demo_order_${paymentReference}`,
        amountPaise: breakdown.totalAmountPaise,
        currency: env.payment.currency,
        keyId: null,
        isSimulated: true,
      }
    : await gatewayService.createGatewayOrder({
        amountPaise: breakdown.totalAmountPaise,
        currency: env.payment.currency,
        receipt: paymentReference,
        notes: {
          bookingId: String(booking.id),
          bookingNumber: booking.bookingNumber,
          customerId: String(customerId),
        },
      });

  const gatewayName = isDemoCustomer ? 'DEMO_SIMULATED' : env.payment.gatewayName;

  const payment = await prisma.$transaction(async (tx) => {
    const created = await tx.payment.create({
      data: {
        bookingId: booking.id,
        customerId,
        paymentReference,
        gatewayOrderId: gatewayOrder.orderId,
        rentalAmount: breakdown.rentalAmount,
        gstAmount: breakdown.gstAmount,
        depositAmount: breakdown.depositAmount,
        totalAmount: breakdown.totalAmount,
        gstRatePercent: breakdown.gstRatePercent.toFixed(2),
        currency: gatewayOrder.currency,
        paymentStatus: 'CREATED',
        gatewayName,
      },
      include: { booking: true },
    });

    await recordFinancialAudit(tx, {
      actorUserId: customerId,
      actorRole: 'CUSTOMER',
      action: 'PAYMENT_ORDER_CREATED',
      entityType: 'PAYMENT',
      entityId: created.id,
      bookingId: booking.id,
      amount: created.totalAmount,
      metadata: {
        paymentReference,
        gatewayOrderId: gatewayOrder.orderId,
        rentalAmount: breakdown.rentalAmount,
        gstAmount: breakdown.gstAmount,
        depositAmount: breakdown.depositAmount,
      },
    });

    return created;
  });

  return {
    payment: formatPayment(payment),
    gatewayOrder: {
      orderId: gatewayOrder.orderId,
      amountPaise: breakdown.totalAmountPaise,
      currency: gatewayOrder.currency,
      keyId: gatewayOrder.keyId,
      isSimulated: Boolean(gatewayOrder.isSimulated),
    },
  };
}

/**
 * Transitions a payment to SUCCESS, confirms the booking, and creates the HELD security deposit.
 */
async function markPaymentSuccessInTx(
  tx,
  { payment, gatewayPaymentId, actorUserId = null, actorRole = 'SYSTEM', source = 'CHECKOUT_VERIFY' }
) {
  const now = new Date();

  const updated = await tx.payment.updateMany({
    where: {
      id: payment.id,
      paymentStatus: { in: ['CREATED', 'PENDING'] },
    },
    data: {
      paymentStatus: 'SUCCESS',
      gatewayPaymentId,
      paidAt: now,
    },
  });

  if (updated.count !== 1) {
    throw new AppError('Payment has already been verified and processed', 409);
  }

  await tx.booking.update({
    where: { id: payment.bookingId },
    data: {
      bookingStatus: 'CONFIRMED',
      paymentStatus: 'PAID',
      reservationExpiresAt: null,
    },
  });

  const deposit = await tx.securityDeposit.upsert({
    where: { bookingId: payment.bookingId },
    create: {
      bookingId: payment.bookingId,
      customerId: payment.customerId,
      originalAmount: payment.depositAmount,
      deductedAmount: '0.00',
      refundableAmount: payment.depositAmount,
      depositStatus: 'HELD',
    },
    update: {
      originalAmount: payment.depositAmount,
      refundableAmount: payment.depositAmount,
      depositStatus: 'HELD',
    },
  });

  await recordFinancialAudit(tx, {
    actorUserId,
    actorRole,
    action: 'PAYMENT_VERIFIED',
    entityType: 'PAYMENT',
    entityId: payment.id,
    bookingId: payment.bookingId,
    amount: payment.totalAmount,
    metadata: { source, gatewayPaymentId },
  });

  await recordFinancialAudit(tx, {
    actorUserId,
    actorRole,
    action: 'DEPOSIT_HELD',
    entityType: 'SECURITY_DEPOSIT',
    entityId: deposit.id,
    bookingId: payment.bookingId,
    amount: deposit.originalAmount,
    metadata: { source },
  });

  return tx.payment.findUnique({
    where: { id: payment.id },
    include: {
      booking: {
        include: { securityDeposit: true },
      },
      refunds: true,
    },
  });
}

/**
 * Verifies a customer's payment gateway signature and amount/currency before confirming booking.
 *
 * @param {{ bookingId: number, customerId: number, gatewayOrderId: string, gatewayPaymentId: string, gatewaySignature: string }} input
 */
async function verifyCheckoutPayment({
  bookingId,
  customerId,
  gatewayOrderId,
  gatewayPaymentId,
  gatewaySignature,
}) {
  const payment = await prisma.payment.findFirst({
    where: {
      bookingId,
      gatewayOrderId,
    },
    include: {
      booking: {
        include: { customer: { select: { id: true, isDemo: true } } },
      },
    },
  });

  if (!payment) {
    throw new AppError('Payment order not found for this booking', 404);
  }

  if (payment.customerId !== customerId) {
    throw new AppError('You do not have permission to verify this payment', 403);
  }

  if (payment.paymentStatus === 'SUCCESS') {
    throw new AppError('Payment has already been verified and processed', 409);
  }

  if (!payment.booking || payment.booking.bookingStatus !== 'PENDING_PAYMENT') {
    throw new AppError('Booking is no longer awaiting payment', 400);
  }

  if (payment.gatewayName === 'DEMO_SIMULATED') {
    if (!payment.booking.customer?.isDemo) {
      throw new AppError('Simulated payment flow is strictly restricted to demo accounts', 403);
    }
    if (
      gatewaySignature !== 'DEMO_SIMULATED' ||
      !String(gatewayPaymentId || '').startsWith('demo_pay_')
    ) {
      throw new AppError('Invalid simulated demo payment confirmation payload', 400);
    }

    const simulatedVerified = await prisma.$transaction((tx) =>
      markPaymentSuccessInTx(tx, {
        payment,
        gatewayPaymentId,
        actorUserId: customerId,
        actorRole: 'CUSTOMER',
        source: 'DEMO_SIMULATED_VERIFY',
      })
    );

    return formatPayment(simulatedVerified);
  }

  const isSignatureValid = gatewayService.verifyCheckoutSignature({
    gatewayOrderId,
    gatewayPaymentId,
    gatewaySignature,
  });

  if (!isSignatureValid) {
    await recordFinancialAudit(prisma, {
      actorUserId: customerId,
      actorRole: 'CUSTOMER',
      action: 'PAYMENT_SIGNATURE_FAILED',
      entityType: 'PAYMENT',
      entityId: payment.id,
      bookingId,
      amount: payment.totalAmount,
      metadata: { gatewayOrderId, gatewayPaymentId },
    });
    throw new AppError('Invalid payment gateway signature', 400);
  }

  const gatewayPayment = await gatewayService.fetchGatewayPayment(gatewayPaymentId);
  const expectedPaise = toPaise(payment.totalAmount);

  if (
    !gatewayPayment ||
    gatewayPayment.order_id !== gatewayOrderId ||
    Number(gatewayPayment.amount) !== expectedPaise ||
    String(gatewayPayment.currency || '').toUpperCase() !== payment.currency ||
    !['captured', 'authorized'].includes(String(gatewayPayment.status || '').toLowerCase())
  ) {
    throw new AppError('Gateway payment amount, currency, or order mismatch', 400);
  }

  const verifiedPayment = await prisma.$transaction((tx) =>
    markPaymentSuccessInTx(tx, {
      payment,
      gatewayPaymentId,
      actorUserId: customerId,
      actorRole: 'CUSTOMER',
      source: 'CHECKOUT_VERIFY',
    })
  );

  return formatPayment(verifiedPayment);
}

/**
 * Verifies and processes an asynchronous payment gateway webhook idempotently.
 *
 * @param {{ rawBody: Buffer | string, signature: string, eventIdHeader?: string }} params
 */
async function processPaymentWebhook({ rawBody, signature, eventIdHeader }) {
  const isValid = gatewayService.verifyWebhookSignature({ rawBody, signature });
  if (!isValid) {
    throw new AppError('Invalid webhook signature', 401);
  }

  let payload;
  try {
    payload = JSON.parse(Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody));
  } catch {
    throw new AppError('Invalid webhook JSON payload', 400);
  }

  const payloadHash = crypto
    .createHash('sha256')
    .update(rawBody)
    .digest('hex');

  const eventId = String(eventIdHeader || payload.id || payloadHash);
  const eventType = String(payload.event || 'unknown');

  const existingEvent = await prisma.webhookEvent.findUnique({
    where: { eventId },
    select: { id: true },
  });

  if (existingEvent) {
    return {
      duplicate: true,
      eventId,
      eventType,
      message: 'Webhook event already processed',
    };
  }

  try {
    await prisma.$transaction(async (tx) => {
      await tx.webhookEvent.create({
        data: {
          gatewayName: env.payment.gatewayName,
          eventId,
          eventType,
          payloadHash,
          status: 'PROCESSED',
        },
      });

      const paymentEntity = payload?.payload?.payment?.entity;
      const refundEntity = payload?.payload?.refund?.entity;

      if ((eventType === 'payment.captured' || eventType === 'order.paid') && paymentEntity) {
        const payment = await tx.payment.findFirst({
          where: { gatewayOrderId: paymentEntity.order_id },
        });
        if (payment && ['CREATED', 'PENDING'].includes(payment.paymentStatus)) {
          await markPaymentSuccessInTx(tx, {
            payment,
            gatewayPaymentId: paymentEntity.id,
            source: 'WEBHOOK',
          });
        }
      } else if (eventType === 'payment.failed' && paymentEntity) {
        const payment = await tx.payment.findFirst({
          where: { gatewayOrderId: paymentEntity.order_id },
        });
        if (payment && ['CREATED', 'PENDING'].includes(payment.paymentStatus)) {
          await tx.payment.update({
            where: { id: payment.id },
            data: {
              paymentStatus: 'FAILED',
              gatewayPaymentId: paymentEntity.id || payment.gatewayPaymentId,
            },
          });
          await tx.booking.updateMany({
            where: { id: payment.bookingId, bookingStatus: 'PENDING_PAYMENT' },
            data: { paymentStatus: 'FAILED' },
          });
          await recordFinancialAudit(tx, {
            action: 'PAYMENT_FAILED',
            entityType: 'PAYMENT',
            entityId: payment.id,
            bookingId: payment.bookingId,
            amount: payment.totalAmount,
            metadata: { eventId, reason: paymentEntity.error_description || 'Payment failed' },
          });
        }
      } else if (eventType === 'refund.processed' && refundEntity) {
        const refund = await tx.refund.findFirst({
          where: { gatewayRefundId: refundEntity.id },
          include: { payment: true },
        });
        if (refund && refund.refundStatus !== 'SUCCESS') {
          const now = new Date();
          await tx.refund.update({
            where: { id: refund.id },
            data: {
              refundStatus: 'SUCCESS',
              processedAt: now,
            },
          });

          if (refund.refundType === 'CANCELLATION') {
            const fullPaidPaise = toPaise(refund.payment.totalAmount);
            const refundedPaise = toPaise(refund.totalRefundAmount);
            const finalPaymentStatus = refundedPaise >= fullPaidPaise ? 'REFUNDED' : 'PARTIALLY_REFUNDED';

            await tx.payment.update({
              where: { id: refund.paymentId },
              data: { paymentStatus: finalPaymentStatus },
            });
            await tx.booking.update({
              where: { id: refund.bookingId },
              data: { paymentStatus: finalPaymentStatus },
            });
            await tx.securityDeposit.updateMany({
              where: { bookingId: refund.bookingId },
              data: { depositStatus: 'REFUNDED', releasedAt: now },
            });
          } else if (refund.refundType === 'DEPOSIT_RELEASE') {
            const deposit = await tx.securityDeposit.findUnique({
              where: { bookingId: refund.bookingId },
            });
            if (deposit) {
              const deductedPaise = toPaise(deposit.deductedAmount);
              const depositStatus = deductedPaise > 0 ? 'PARTIALLY_REFUNDED' : 'REFUNDED';
              await tx.securityDeposit.update({
                where: { id: deposit.id },
                data: { depositStatus, releasedAt: now },
              });
            }
          }

          await recordFinancialAudit(tx, {
            action: 'REFUND_SUCCEEDED',
            entityType: 'REFUND',
            entityId: refund.id,
            bookingId: refund.bookingId,
            amount: refund.totalRefundAmount,
            metadata: { eventId, gatewayRefundId: refundEntity.id },
          });
        }
      } else if (eventType === 'refund.failed' && refundEntity) {
        const refund = await tx.refund.findFirst({
          where: { gatewayRefundId: refundEntity.id },
        });
        if (refund && refund.refundStatus !== 'FAILED') {
          await tx.refund.update({
            where: { id: refund.id },
            data: {
              refundStatus: 'FAILED',
              failureReason: refundEntity.failure_reason || 'Gateway refund failed',
            },
          });
          await recordFinancialAudit(tx, {
            action: 'REFUND_FAILED',
            entityType: 'REFUND',
            entityId: refund.id,
            bookingId: refund.bookingId,
            amount: refund.totalRefundAmount,
            metadata: { eventId, gatewayRefundId: refundEntity.id },
          });
        }
      }
    });
  } catch (error) {
    if (error && error.code === 'P2002') {
      return {
        duplicate: true,
        eventId,
        eventType,
        message: 'Webhook event already processed',
      };
    }
    throw error;
  }

  return {
    duplicate: false,
    eventId,
    eventType,
    message: 'Webhook processed successfully',
  };
}

/**
 * Lists customer's own payment history with booking, deposit, and refund breakdown.
 */
async function getCustomerPayments({ customerId, status, page, limit }) {
  const where = { customerId };
  if (status) {
    where.paymentStatus = status;
  }

  const skip = (page - 1) * limit;
  const [total, rows] = await Promise.all([
    prisma.payment.count({ where }),
    prisma.payment.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        booking: {
          include: { securityDeposit: true },
        },
        refunds: {
          orderBy: { createdAt: 'desc' },
        },
      },
    }),
  ]);

  return {
    payments: rows.map(formatPayment),
    pagination: {
      page,
      limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / limit),
    },
  };
}

/**
 * Fetches a single payment record for the owner or ADMIN.
 */
async function getPaymentById({ paymentId, requester }) {
  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: {
      booking: {
        include: { securityDeposit: true },
      },
      refunds: {
        orderBy: { createdAt: 'desc' },
      },
    },
  });

  if (!payment) {
    throw new AppError('Payment record not found', 404);
  }

  if (requester.role !== 'ADMIN' && payment.customerId !== requester.id) {
    throw new AppError('You do not have permission to view this payment', 403);
  }

  return formatPayment(payment);
}

/**
 * Admin read-only payment monitoring endpoint.
 */
async function listAdminPayments({ status, search, page, limit }) {
  const where = {};
  if (status) {
    where.paymentStatus = status;
  }
  if (search) {
    where.OR = [
      { paymentReference: { contains: search } },
      { booking: { bookingNumber: { contains: search } } },
    ];
  }

  const skip = (page - 1) * limit;
  const [total, rows] = await Promise.all([
    prisma.payment.count({ where }),
    prisma.payment.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        booking: {
          include: { securityDeposit: true },
        },
        refunds: {
          orderBy: { createdAt: 'desc' },
        },
      },
    }),
  ]);

  return {
    payments: rows.map(formatPayment),
    pagination: {
      page,
      limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / limit),
    },
  };
}

module.exports = {
  formatPayment,
  createPaymentOrder,
  verifyCheckoutPayment,
  processPaymentWebhook,
  getCustomerPayments,
  getPaymentById,
  listAdminPayments,
  paiseToRupees,
};
