const { z } = require('zod');
const { parseApiDateTimeToUtc } = require('../utils/datetime');

const BOOKING_STATUSES = [
  'PENDING_PAYMENT',
  'CONFIRMED',
  'ACTIVE',
  'COMPLETED',
  'CANCELLED',
  'EXPIRED',
];

const BOOKING_HISTORY_CATEGORIES = ['UPCOMING', 'ACTIVE', 'COMPLETED', 'CANCELLED'];

const apiDateTimeSchema = (fieldLabel) =>
  z
    .string({ required_error: `${fieldLabel} is required` })
    .trim()
    .min(1, `${fieldLabel} is required`)
    .transform((val, ctx) => {
      const parsed = parseApiDateTimeToUtc(val);
      if (!parsed) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `${fieldLabel} must be a valid ISO date/time string`,
        });
        return z.NEVER;
      }
      return parsed;
    });

const createBookingSchema = z
  .object({
    vehicleId: z.coerce
      .number({ invalid_type_error: 'Vehicle ID must be a positive integer' })
      .int('Vehicle ID must be a positive integer')
      .positive('Vehicle ID must be a positive integer'),
    pickupDateTime: apiDateTimeSchema('pickupDateTime'),
    returnDateTime: apiDateTimeSchema('returnDateTime'),
  })
  .superRefine((data, ctx) => {
    if (data.pickupDateTime <= new Date()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['pickupDateTime'],
        message: 'Pickup date and time must be in the future',
      });
    }

    if (data.returnDateTime <= data.pickupDateTime) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['returnDateTime'],
        message: 'Return date and time must be later than pickup date and time',
      });
    }
  });

const availabilityQuerySchema = z
  .object({
    pickupDateTime: apiDateTimeSchema('pickupDateTime'),
    returnDateTime: apiDateTimeSchema('returnDateTime'),
  })
  .superRefine((data, ctx) => {
    if (data.returnDateTime <= data.pickupDateTime) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['returnDateTime'],
        message: 'Return date and time must be later than pickup date and time',
      });
    }
  });

const extendBookingSchema = z.object({
  requestedReturnDateTime: apiDateTimeSchema('requestedReturnDateTime'),
});

const cancelBookingSchema = z.object({
  reason: z
    .string()
    .trim()
    .max(500, 'Cancellation reason must not exceed 500 characters')
    .optional(),
});

const bookingIdParamSchema = z.object({
  id: z.coerce
    .number({ invalid_type_error: 'Booking ID must be a positive integer' })
    .int('Booking ID must be a positive integer')
    .positive('Booking ID must be a positive integer'),
});

const customerBookingsQuerySchema = z.object({
  category: z.enum(BOOKING_HISTORY_CATEGORIES).optional(),
  status: z.enum(BOOKING_STATUSES).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

const shopkeeperBookingsQuerySchema = z.object({
  date: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'date must be in YYYY-MM-DD format')
    .optional(),
  vehicleId: z.coerce.number().int().positive().optional(),
  customerId: z.coerce.number().int().positive().optional(),
  bookingStatus: z.enum(BOOKING_STATUSES).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

const adminBookingsQuerySchema = shopkeeperBookingsQuerySchema.extend({
  search: z.string().trim().max(60).optional(),
});

module.exports = {
  createBookingSchema,
  availabilityQuerySchema,
  extendBookingSchema,
  cancelBookingSchema,
  bookingIdParamSchema,
  customerBookingsQuerySchema,
  shopkeeperBookingsQuerySchema,
  adminBookingsQuerySchema,
};
