const { z } = require('zod');

const PAYMENT_TX_STATUSES = [
  'CREATED',
  'PENDING',
  'SUCCESS',
  'FAILED',
  'REFUND_PENDING',
  'PARTIALLY_REFUNDED',
  'REFUNDED',
];

const DEPOSIT_STATUSES = [
  'HELD',
  'REFUND_PENDING',
  'PARTIALLY_REFUNDED',
  'REFUNDED',
  'DEDUCTED',
];

const REFUND_STATUSES = ['INITIATED', 'PROCESSING', 'SUCCESS', 'FAILED'];

const createOrderSchema = z.object({
  bookingId: z.coerce
    .number({ invalid_type_error: 'bookingId must be a positive integer' })
    .int('bookingId must be a positive integer')
    .positive('bookingId must be a positive integer'),
});

const verifyPaymentSchema = z.object({
  bookingId: z.coerce
    .number({ invalid_type_error: 'bookingId must be a positive integer' })
    .int('bookingId must be a positive integer')
    .positive('bookingId must be a positive integer'),
  gatewayOrderId: z
    .string({ required_error: 'gatewayOrderId is required' })
    .trim()
    .min(1, 'gatewayOrderId is required')
    .max(120),
  gatewayPaymentId: z
    .string({ required_error: 'gatewayPaymentId is required' })
    .trim()
    .min(1, 'gatewayPaymentId is required')
    .max(120),
  gatewaySignature: z
    .string({ required_error: 'gatewaySignature is required' })
    .trim()
    .min(1, 'gatewaySignature is required')
    .max(256),
});

const cancellationRefundSchema = z.object({
  reason: z.string().trim().max(255).optional(),
});

const depositRefundSchema = z.object({
  approvedDeductionAmount: z.coerce
    .number({ invalid_type_error: 'approvedDeductionAmount must be a number' })
    .min(0, 'approvedDeductionAmount cannot be negative')
    .default(0),
  reason: z.string().trim().max(255).optional(),
});

const paymentIdParamSchema = z.object({
  id: z.coerce
    .number({ invalid_type_error: 'Payment ID must be a positive integer' })
    .int('Payment ID must be a positive integer')
    .positive('Payment ID must be a positive integer'),
});

const bookingIdParamSchema = z.object({
  bookingId: z.coerce
    .number({ invalid_type_error: 'bookingId must be a positive integer' })
    .int('bookingId must be a positive integer')
    .positive('bookingId must be a positive integer'),
});

const myPaymentsQuerySchema = z.object({
  status: z.enum(PAYMENT_TX_STATUSES).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});

const adminPaymentsQuerySchema = z.object({
  status: z.enum(PAYMENT_TX_STATUSES).optional(),
  search: z.string().trim().max(64).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});

const adminRefundsQuerySchema = z.object({
  status: z.enum(REFUND_STATUSES).optional(),
  search: z.string().trim().max(64).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});

const adminDepositsQuerySchema = z.object({
  status: z.enum(DEPOSIT_STATUSES).optional(),
  search: z.string().trim().max(64).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});

module.exports = {
  createOrderSchema,
  verifyPaymentSchema,
  cancellationRefundSchema,
  depositRefundSchema,
  paymentIdParamSchema,
  bookingIdParamSchema,
  myPaymentsQuerySchema,
  adminPaymentsQuerySchema,
  adminRefundsQuerySchema,
  adminDepositsQuerySchema,
};
