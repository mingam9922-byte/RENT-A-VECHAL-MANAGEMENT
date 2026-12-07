const { z } = require('zod');

const fuelAdjustmentInputSchema = z.object({
  estimatedDifferenceMl: z.coerce
    .number()
    .int('estimatedDifferenceMl must be a whole number in ml')
    .min(-50000)
    .max(50000)
    .optional(),
  compensationAmount: z.coerce
    .number()
    .min(0, 'compensationAmount cannot be negative')
    .max(100000)
    .default(0),
  adjustmentReason: z.string().trim().max(255).optional(),
});

const vehicleReturnSchema = z.object({
  vehicleId: z.coerce
    .number({ invalid_type_error: 'vehicleId must be a positive integer' })
    .int('vehicleId must be a positive integer')
    .positive('vehicleId must be a positive integer'),
  registrationNumber: z.string().trim().max(30).optional(),
  returnFuelLevel: z
    .string({ required_error: 'returnFuelLevel is required' })
    .trim()
    .min(1, 'returnFuelLevel is required')
    .max(50, 'returnFuelLevel must not exceed 50 characters'),
  returnNotes: z
    .string()
    .trim()
    .max(1000, 'returnNotes must not exceed 1000 characters')
    .optional(),
  inspectionConfirmed: z.literal(true, {
    errorMap: () => ({
      message: 'inspectionConfirmed must be true before approving vehicle return',
    }),
  }),
  fuelAdjustment: fuelAdjustmentInputSchema.optional(),
  approvedDamageDeductionAmount: z.coerce
    .number({ invalid_type_error: 'approvedDamageDeductionAmount must be a number' })
    .min(0, 'approvedDamageDeductionAmount cannot be negative')
    .default(0),
  deductionReason: z.string().trim().max(255).optional(),
});

const lateReturnSettingsSchema = z
  .object({
    hourlyPenaltyRupees: z.coerce.number().min(0).max(10000).optional(),
    graceMinutes: z.coerce.number().int().min(0).max(120).optional(),
    minRetainedFuelMl: z.coerce.number().int().min(0).max(10000).optional(),
  })
  .refine(
    (data) =>
      data.hourlyPenaltyRupees !== undefined ||
      data.graceMinutes !== undefined ||
      data.minRetainedFuelMl !== undefined,
    { message: 'Provide at least one setting to update' }
  );

const handoverPaginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});

module.exports = {
  vehicleReturnSchema,
  lateReturnSettingsSchema,
  handoverPaginationQuerySchema,
};
