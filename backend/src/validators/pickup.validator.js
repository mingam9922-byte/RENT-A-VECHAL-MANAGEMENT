const { z } = require('zod');

const identityConfirmationSchema = z.object({
  confirmed: z.literal(true, {
    errorMap: () => ({
      message: 'confirmed must be true to verify customer identity manually',
    }),
  }),
});

const pickupApprovalSchema = z.object({
  pickupFuelLevel: z
    .string({ required_error: 'pickupFuelLevel is required' })
    .trim()
    .min(1, 'pickupFuelLevel is required')
    .max(50, 'pickupFuelLevel must not exceed 50 characters'),
  pickupNotes: z
    .string()
    .trim()
    .max(1000, 'pickupNotes must not exceed 1000 characters')
    .optional(),
});

module.exports = {
  identityConfirmationSchema,
  pickupApprovalSchema,
};
