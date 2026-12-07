const { z } = require('zod');

const verifyQrSchema = z.object({
  qrToken: z
    .string({ required_error: 'qrToken is required' })
    .trim()
    .min(16, 'Invalid QR token format')
    .max(256, 'Invalid QR token format'),
});

const sendPickupOtpSchema = z.object({
  bookingId: z.coerce
    .number({ invalid_type_error: 'bookingId must be a positive integer' })
    .int('bookingId must be a positive integer')
    .positive('bookingId must be a positive integer'),
});

const verifyPickupOtpSchema = z.object({
  bookingId: z.coerce
    .number({ invalid_type_error: 'bookingId must be a positive integer' })
    .int('bookingId must be a positive integer')
    .positive('bookingId must be a positive integer'),
  otp: z
    .string({ required_error: 'otp is required' })
    .trim()
    .regex(/^\d{6}$/, 'OTP must be a 6-digit numeric code'),
});

module.exports = {
  verifyQrSchema,
  sendPickupOtpSchema,
  verifyPickupOtpSchema,
};
