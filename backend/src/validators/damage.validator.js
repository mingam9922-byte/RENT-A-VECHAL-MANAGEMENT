const { z } = require('zod');

const createInspectionSchema = z.object({
  bookingId: z.coerce
    .number({ invalid_type_error: 'bookingId must be a positive integer' })
    .int('bookingId must be a positive integer')
    .positive('bookingId must be a positive integer'),
  inspectionType: z.enum(['PICKUP', 'RETURN'], {
    required_error: 'inspectionType must be PICKUP or RETURN',
  }),
  overallCondition: z
    .string({ required_error: 'overallCondition is required' })
    .trim()
    .min(2, 'overallCondition must be at least 2 characters')
    .max(120, 'overallCondition must not exceed 120 characters'),
  inspectionNotes: z.string().trim().max(2000).optional(),
});

const uploadInspectionImagesBodySchema = z.object({
  imageType: z.enum(['BEFORE', 'AFTER'], {
    required_error: 'imageType must be BEFORE or AFTER',
  }),
  imageCategory: z.string().trim().min(1).max(60).optional().default('GENERAL'),
});

const analyzeInspectionBodySchema = z.object({
  simulatedFindings: z
    .array(
      z.object({
        damageCategory: z.string().trim().min(1).max(60),
        severity: z.enum(['MINOR', 'MODERATE', 'MAJOR']),
        description: z.string().trim().min(2).max(500),
        isNewDamage: z.boolean(),
        confidence: z.coerce.number().min(0).max(1),
      })
    )
    .optional(),
});

const inspectionIdParamSchema = z.object({
  id: z.coerce.number().int().positive('Inspection ID must be a positive integer'),
});

const damageReportIdParamSchema = z.object({
  id: z.coerce.number().int().positive('Damage report ID must be a positive integer'),
});

const listDamageReportsQuerySchema = z.object({
  bookingId: z.coerce.number().int().positive().optional(),
  status: z
    .enum([
      'DETECTED',
      'PENDING_SHOPKEEPER_REVIEW',
      'APPROVED',
      'REJECTED',
      'DISPUTED',
      'RESOLVED',
    ])
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});

const damageDecisionSchema = z.object({
  decision: z.enum(['APPROVE', 'REJECT'], {
    required_error: 'decision must be APPROVE or REJECT',
  }),
  approvedDeduction: z.coerce.number().min(0).default(0),
  reason: z
    .string({ required_error: 'reason is required' })
    .trim()
    .min(3, 'reason must be at least 3 characters')
    .max(500),
});

module.exports = {
  createInspectionSchema,
  uploadInspectionImagesBodySchema,
  analyzeInspectionBodySchema,
  inspectionIdParamSchema,
  damageReportIdParamSchema,
  listDamageReportsQuerySchema,
  damageDecisionSchema,
};
