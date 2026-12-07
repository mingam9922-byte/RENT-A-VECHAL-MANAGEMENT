const { z } = require('zod');

const COMPLAINT_CATEGORIES = [
  'WRONG_VEHICLE',
  'VEHICLE_DAMAGE_DISPUTE',
  'PAYMENT_ISSUE',
  'REFUND_ISSUE',
  'EXTRA_CHARGE',
  'SHOPKEEPER_BEHAVIOUR',
  'VEHICLE_CONDITION',
  'OTHER',
];

const COMPLAINT_STATUSES = [
  'OPEN',
  'UNDER_REVIEW',
  'WAITING_FOR_CUSTOMER',
  'RESOLVED',
  'REJECTED',
  'CLOSED',
];

const createComplaintSchema = z.object({
  bookingId: z.coerce
    .number({ invalid_type_error: 'bookingId must be a positive integer' })
    .int('bookingId must be a positive integer')
    .positive('bookingId must be a positive integer'),
  complaintCategory: z.enum(COMPLAINT_CATEGORIES, {
    required_error: 'complaintCategory is required',
  }),
  subject: z
    .string({ required_error: 'subject is required' })
    .trim()
    .min(3, 'subject must be at least 3 characters')
    .max(180, 'subject must not exceed 180 characters'),
  description: z
    .string({ required_error: 'description is required' })
    .trim()
    .min(5, 'description must be at least 5 characters')
    .max(3000, 'description must not exceed 3000 characters'),
  damageReportId: z.coerce.number().int().positive().optional(),
  latePenaltyId: z.coerce.number().int().positive().optional(),
});

const complaintIdParamSchema = z.object({
  id: z.coerce.number().int().positive('Complaint ID must be a positive integer'),
});

const replyComplaintSchema = z.object({
  message: z
    .string({ required_error: 'message is required' })
    .trim()
    .min(2, 'message must be at least 2 characters')
    .max(2000),
});

const listComplaintsQuerySchema = z.object({
  category: z.enum(COMPLAINT_CATEGORIES).optional(),
  status: z.enum(COMPLAINT_STATUSES).optional(),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});

const updateComplaintStatusSchema = z.object({
  complaintStatus: z.enum(COMPLAINT_STATUSES),
  adminResponse: z.string().trim().max(2000).optional(),
});

const resolveComplaintSchema = z.object({
  resolutionNotes: z
    .string({ required_error: 'resolutionNotes is required' })
    .trim()
    .min(3, 'resolutionNotes must be at least 3 characters')
    .max(2000),
  adminResponse: z.string().trim().max(2000).optional(),
  approveDamageReportIds: z.array(z.coerce.number().int().positive()).optional().default([]),
  rejectDamageReportIds: z.array(z.coerce.number().int().positive()).optional().default([]),
  waiveLatePenalty: z.boolean().optional().default(false),
  approvedRefundAmount: z.coerce.number().min(0).default(0),
  finalStatus: z.enum(['RESOLVED', 'CLOSED']).optional().default('RESOLVED'),
});

module.exports = {
  createComplaintSchema,
  complaintIdParamSchema,
  replyComplaintSchema,
  listComplaintsQuerySchema,
  updateComplaintStatusSchema,
  resolveComplaintSchema,
};
