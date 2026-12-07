const { z } = require('zod');

const DATE_PRESETS = ['today', 'yesterday', 'last_7_days', 'last_30_days', 'this_month', 'custom'];
const EXPORT_FORMATS = ['json', 'csv', 'pdf'];

const dateReportQuerySchema = z.object({
  preset: z.enum(DATE_PRESETS).optional(),
  startDate: z.string().trim().optional(),
  endDate: z.string().trim().optional(),
  export: z.enum(EXPORT_FORMATS).optional().default('json'),
});

const simpleExportQuerySchema = z.object({
  export: z.enum(EXPORT_FORMATS).optional().default('json'),
});

const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(15),
});

const notificationsQuerySchema = z.object({
  unreadOnly: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

const notificationIdParamSchema = z.object({
  id: z.coerce.number().int().positive('Notification ID must be a positive integer'),
});

const updateShopLocationSchema = z
  .object({
    shopName: z.string().trim().min(2).max(160).optional(),
    address: z.string().trim().min(5).max(500).optional(),
    latitude: z.coerce.number().min(-90).max(90).optional(),
    longitude: z.coerce.number().min(-180).max(180).optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'Provide at least one shop location field to update',
  });

const createAdminMaintenanceSchema = z.object({
  vehicleId: z.coerce.number().int().positive(),
  maintenanceType: z.string().trim().min(2).max(60).optional().default('ROUTINE'),
  description: z.string().trim().min(3).max(2000),
  maintenanceCost: z.coerce.number().min(0).max(1000000).optional().default(0),
  maintenanceDate: z.coerce.date().optional(),
  nextMaintenanceDate: z.coerce.date().optional(),
  maintenanceStatus: z.enum(['SCHEDULED', 'IN_PROGRESS', 'COMPLETED']).optional().default('SCHEDULED'),
  notes: z.string().trim().max(2000).optional(),
});

const updateAdminMaintenanceSchema = z
  .object({
    maintenanceStatus: z.enum(['SCHEDULED', 'IN_PROGRESS', 'COMPLETED']).optional(),
    description: z.string().trim().min(3).max(2000).optional(),
    maintenanceCost: z.coerce.number().min(0).max(1000000).optional(),
    nextMaintenanceDate: z.coerce.date().nullable().optional(),
    notes: z.string().trim().max(2000).optional(),
    restoreVehicleAvailability: z.boolean().optional().default(true),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'Provide at least one maintenance field to update',
  });

const listAdminMaintenanceQuerySchema = z.object({
  status: z.enum(['SCHEDULED', 'IN_PROGRESS', 'COMPLETED']).optional(),
  vehicleId: z.coerce.number().int().positive().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});

const maintenanceIdParamSchema = z.object({
  id: z.coerce.number().int().positive('Maintenance ID must be a positive integer'),
});

const vehicleIdParamOnlySchema = z.object({
  vehicleId: z.coerce.number().int().positive('Vehicle ID must be a positive integer'),
});

const auditLogsQuerySchema = z.object({
  startDate: z.string().trim().optional(),
  endDate: z.string().trim().optional(),
  userId: z.coerce.number().int().positive().optional(),
  action: z.string().trim().max(80).optional(),
  module: z.string().trim().max(60).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

const supportUpdateComplaintSchema = z.object({
  complaintStatus: z
    .enum(['OPEN', 'UNDER_REVIEW', 'WAITING_FOR_CUSTOMER', 'RESOLVED', 'REJECTED', 'CLOSED'])
    .optional(),
  adminResponse: z.string().trim().max(2000).optional(),
  resolutionNotes: z.string().trim().max(2000).optional(),
  approvedRefundAmount: z.coerce.number().min(0).optional(),
  waiveLatePenalty: z.boolean().optional(),
  approveDamageReportIds: z.array(z.coerce.number().int().positive()).optional(),
  rejectDamageReportIds: z.array(z.coerce.number().int().positive()).optional(),
});

module.exports = {
  dateReportQuerySchema,
  simpleExportQuerySchema,
  paginationQuerySchema,
  notificationsQuerySchema,
  notificationIdParamSchema,
  updateShopLocationSchema,
  createAdminMaintenanceSchema,
  updateAdminMaintenanceSchema,
  listAdminMaintenanceQuerySchema,
  maintenanceIdParamSchema,
  vehicleIdParamOnlySchema,
  auditLogsQuerySchema,
  supportUpdateComplaintSchema,
};
