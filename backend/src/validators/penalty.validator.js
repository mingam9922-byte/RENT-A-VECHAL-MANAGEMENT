const { z } = require('zod');

const calculateLatePenaltyBodySchema = z.object({
  actualReturnTime: z.coerce.date().optional(),
});

const penaltyIdParamSchema = z.object({
  id: z.coerce.number().int().positive('Late penalty ID must be a positive integer'),
});

const listLatePenaltiesQuerySchema = z.object({
  status: z.enum(['CALCULATED', 'PENDING_PAYMENT', 'PAID', 'WAIVED', 'DISPUTED']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});

const waivePenaltySchema = z.object({
  reason: z
    .string({ required_error: 'Waiver reason is required' })
    .trim()
    .min(3, 'Waiver reason must be at least 3 characters')
    .max(500),
});

const operationalSettingsSchema = z
  .object({
    hourlyPenaltyRupees: z.coerce.number().min(0).max(10000).optional(),
    graceMinutes: z.coerce.number().int().min(0).max(120).optional(),
    minRetainedFuelMl: z.coerce.number().int().min(0).max(10000).optional(),
    minRefundableDepositRupees: z.coerce.number().min(0).max(100000).optional(),
    minorDamageDeductionPolicy: z
      .enum(['NO_AUTOMATIC_DEDUCTION', 'MANUAL_WITH_REASON'])
      .optional(),
    requireDamageInspectionImages: z.boolean().optional(),
    complaintResponseSlaHours: z.coerce.number().int().min(1).max(720).optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'Provide at least one setting to update',
  });

module.exports = {
  calculateLatePenaltyBodySchema,
  penaltyIdParamSchema,
  listLatePenaltiesQuerySchema,
  waivePenaltySchema,
  operationalSettingsSchema,
};
