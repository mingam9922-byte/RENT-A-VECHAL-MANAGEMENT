const { z } = require('zod');

const VEHICLE_TYPES = ['BIKE', 'SCOOTER'];
const FUEL_TYPES = ['PETROL', 'ELECTRIC'];
const RENTAL_DURATIONS = ['HOURLY', 'DAILY'];
const VEHICLE_STATUSES = ['AVAILABLE', 'RENTED', 'MAINTENANCE', 'INACTIVE'];
const MAINTENANCE_ACTIONS = ['START', 'COMPLETE'];

const INDIAN_STANDARD_REG_REGEX = /^[A-Z]{2}[0-9]{1,2}[A-Z]{0,3}[0-9]{4}$/;
const INDIAN_BH_REG_REGEX = /^[0-9]{2}BH[0-9]{4}[A-Z]{1,2}$/;

const currentMaxYear = new Date().getFullYear() + 1;

/**
 * Normalizes and validates an Indian vehicle registration number (standard RTO or BH series).
 * Examples: MH12AB1234, DL01CA1234, KA05MG9999, 23BH1234AA.
 */
const registrationNumberSchema = z
  .string({ required_error: 'Registration number is required' })
  .transform((val) => val.trim().toUpperCase().replace(/[\s-]+/g, ''))
  .refine(
    (val) => INDIAN_STANDARD_REG_REGEX.test(val) || INDIAN_BH_REG_REGEX.test(val),
    'Invalid Indian registration number format (e.g., MH12AB1234 or 23BH1234AA)'
  );

const optionalTrimmedString = (max, label) =>
  z
    .string()
    .trim()
    .max(max, `${label} must not exceed ${max} characters`)
    .optional()
    .transform((val) => (val === '' ? undefined : val));

const createVehicleSchema = z.object({
  vehicleName: z
    .string({ required_error: 'Vehicle name is required' })
    .trim()
    .min(2, 'Vehicle name must be at least 2 characters long')
    .max(120, 'Vehicle name must not exceed 120 characters'),
  brand: z
    .string({ required_error: 'Brand is required' })
    .trim()
    .min(2, 'Brand must be at least 2 characters long')
    .max(80, 'Brand must not exceed 80 characters'),
  model: z
    .string({ required_error: 'Model is required' })
    .trim()
    .min(1, 'Model is required')
    .max(80, 'Model must not exceed 80 characters'),
  registrationNumber: registrationNumberSchema,
  vehicleType: z.enum(VEHICLE_TYPES, {
    required_error: 'Vehicle type is required',
    invalid_type_error: 'Vehicle type must be BIKE or SCOOTER',
  }),
  fuelType: z.enum(FUEL_TYPES, {
    required_error: 'Fuel type is required',
    invalid_type_error: 'Fuel type must be PETROL or ELECTRIC',
  }),
  engineCapacity: optionalTrimmedString(40, 'Engine capacity'),
  manufacturingYear: z.coerce
    .number({ invalid_type_error: 'Manufacturing year must be a valid number' })
    .int('Manufacturing year must be a whole number')
    .min(1980, 'Manufacturing year must be 1980 or later')
    .max(currentMaxYear, `Manufacturing year cannot exceed ${currentMaxYear}`),
  color: z
    .string({ required_error: 'Color is required' })
    .trim()
    .min(2, 'Color must be at least 2 characters long')
    .max(40, 'Color must not exceed 40 characters'),
  description: optionalTrimmedString(2000, 'Description'),
  rentalPrice: z.coerce
    .number({ invalid_type_error: 'Rental price must be a valid number' })
    .positive('Rental price must be greater than 0')
    .max(1000000, 'Rental price is unrealistically high'),
  rentalDuration: z.enum(RENTAL_DURATIONS).optional().default('DAILY'),
  securityDeposit: z.coerce
    .number({ invalid_type_error: 'Security deposit must be a valid number' })
    .min(0, 'Security deposit cannot be negative')
    .max(10000000, 'Security deposit is unrealistically high'),
  status: z.enum(VEHICLE_STATUSES).optional().default('AVAILABLE'),
  maintenanceDescription: optionalTrimmedString(1000, 'Maintenance description'),
});

const updateVehicleSchema = z
  .object({
    vehicleName: z
      .string()
      .trim()
      .min(2, 'Vehicle name must be at least 2 characters long')
      .max(120, 'Vehicle name must not exceed 120 characters')
      .optional(),
    brand: z
      .string()
      .trim()
      .min(2, 'Brand must be at least 2 characters long')
      .max(80, 'Brand must not exceed 80 characters')
      .optional(),
    model: z
      .string()
      .trim()
      .min(1, 'Model cannot be empty')
      .max(80, 'Model must not exceed 80 characters')
      .optional(),
    registrationNumber: registrationNumberSchema.optional(),
    vehicleType: z.enum(VEHICLE_TYPES).optional(),
    fuelType: z.enum(FUEL_TYPES).optional(),
    engineCapacity: optionalTrimmedString(40, 'Engine capacity'),
    manufacturingYear: z.coerce
      .number({ invalid_type_error: 'Manufacturing year must be a valid number' })
      .int('Manufacturing year must be a whole number')
      .min(1980, 'Manufacturing year must be 1980 or later')
      .max(currentMaxYear, `Manufacturing year cannot exceed ${currentMaxYear}`)
      .optional(),
    color: z
      .string()
      .trim()
      .min(2, 'Color must be at least 2 characters long')
      .max(40, 'Color must not exceed 40 characters')
      .optional(),
    description: optionalTrimmedString(2000, 'Description'),
    rentalPrice: z.coerce
      .number({ invalid_type_error: 'Rental price must be a valid number' })
      .positive('Rental price must be greater than 0')
      .max(1000000, 'Rental price is unrealistically high')
      .optional(),
    rentalDuration: z.enum(RENTAL_DURATIONS).optional(),
    securityDeposit: z.coerce
      .number({ invalid_type_error: 'Security deposit must be a valid number' })
      .min(0, 'Security deposit cannot be negative')
      .max(10000000, 'Security deposit is unrealistically high')
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided to update the vehicle',
  });

const updateVehicleStatusSchema = z.object({
  status: z.enum(VEHICLE_STATUSES, {
    required_error: 'Status is required',
    invalid_type_error: 'Status must be AVAILABLE, RENTED, MAINTENANCE, or INACTIVE',
  }),
});

const maintenanceActionSchema = z
  .object({
    action: z.enum(MAINTENANCE_ACTIONS, {
      required_error: 'Maintenance action is required (START or COMPLETE)',
    }),
    description: z
      .string()
      .trim()
      .max(1000, 'Maintenance description must not exceed 1000 characters')
      .optional(),
    startDate: z.coerce.date().optional(),
    completionDate: z.coerce.date().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.action === 'START' && (!data.description || data.description.length < 3)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['description'],
        message: 'Maintenance description (at least 3 characters) is required when starting maintenance',
      });
    }
  });

const vehicleIdParamSchema = z.object({
  id: z.coerce
    .number({ invalid_type_error: 'Vehicle ID must be a positive integer' })
    .int('Vehicle ID must be a positive integer')
    .positive('Vehicle ID must be a positive integer'),
});

const listVehiclesQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
    search: z.string().trim().max(100).optional(),
    vehicleType: z.enum(VEHICLE_TYPES).optional(),
    fuelType: z.enum(FUEL_TYPES).optional(),
    status: z.enum(VEHICLE_STATUSES).optional(),
    minPrice: z.coerce.number().min(0, 'minPrice cannot be negative').optional(),
    maxPrice: z.coerce.number().min(0, 'maxPrice cannot be negative').optional(),
    sortBy: z.enum(['rentalPrice', 'createdAt']).default('createdAt'),
    sortOrder: z.enum(['asc', 'desc']).default('desc'),
  })
  .superRefine((data, ctx) => {
    if (data.minPrice !== undefined && data.maxPrice !== undefined && data.minPrice > data.maxPrice) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['minPrice'],
        message: 'minPrice cannot be greater than maxPrice',
      });
    }
  });

module.exports = {
  createVehicleSchema,
  updateVehicleSchema,
  updateVehicleStatusSchema,
  maintenanceActionSchema,
  vehicleIdParamSchema,
  listVehiclesQuerySchema,
};
