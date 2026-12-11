export const ROLES = {
  CUSTOMER: 'CUSTOMER',
  SHOPKEEPER: 'SHOPKEEPER',
  ADMIN: 'ADMIN',
};

export const ROLE_HOME_ROUTES = {
  [ROLES.CUSTOMER]: '/customer/dashboard',
  [ROLES.SHOPKEEPER]: '/shopkeeper/dashboard',
  [ROLES.ADMIN]: '/admin/dashboard',
};

export const ROLE_LOGIN_ROUTES = {
  [ROLES.CUSTOMER]: '/login',
  [ROLES.SHOPKEEPER]: '/shopkeeper/login',
  [ROLES.ADMIN]: '/admin/login',
};

export const ROLE_LABELS = {
  [ROLES.CUSTOMER]: 'Customer',
  [ROLES.SHOPKEEPER]: 'Shopkeeper',
  [ROLES.ADMIN]: 'Admin',
};

export const OTP_CONFIG = {
  LENGTH: 6,
  RESEND_COOLDOWN_SECONDS: 60,
  EXPIRY_MINUTES: 5,
};

export const VEHICLE_TYPES = {
  BIKE: 'BIKE',
  SCOOTER: 'SCOOTER',
};

export const VEHICLE_STATUSES = {
  AVAILABLE: 'AVAILABLE',
  RENTED: 'RENTED',
  MAINTENANCE: 'MAINTENANCE',
  INACTIVE: 'INACTIVE',
};

export const BOOKING_STATUSES = {
  PENDING_PAYMENT: 'PENDING_PAYMENT',
  CONFIRMED: 'CONFIRMED',
  ACTIVE: 'ACTIVE',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
  EXPIRED: 'EXPIRED',
};

export const AUTH_STORAGE_KEYS = {
  TOKEN: 'rent_vehicle_auth_token',
  ROLE_HINT: 'rent_vehicle_auth_role_hint',
};

export const SAMPLE_PREVIEW_VEHICLES = [
  {
    id: 'sample-1',
    name: 'Honda Activa 6G',
    brand: 'Honda',
    model: 'Activa 6G',
    vehicleType: VEHICLE_TYPES.SCOOTER,
    fuelType: 'PETROL',
    hourlyRate: 85,
    dailyRate: 450,
    securityDeposit: 1000,
    image: '/images/vehicles/honda-activa-6g.jpg',
    status: VEHICLE_STATUSES.AVAILABLE,
    registrationNumber: 'SAMPLE-PREVIEW-01',
    isSamplePreview: true,
    note: 'Sample UI card — live fleet loads directly from the backend database.',
  },
  {
    id: 'sample-2',
    name: 'Royal Enfield Classic 350',
    brand: 'Royal Enfield',
    model: 'Classic 350',
    vehicleType: VEHICLE_TYPES.BIKE,
    fuelType: 'PETROL',
    hourlyRate: 180,
    dailyRate: 1100,
    securityDeposit: 1000,
    image: '/images/vehicles/royal-enfield-classic-350.jpg',
    status: VEHICLE_STATUSES.AVAILABLE,
    registrationNumber: 'SAMPLE-PREVIEW-02',
    isSamplePreview: true,
    note: 'Sample UI card — live fleet loads directly from the backend database.',
  },
  {
    id: 'sample-3',
    name: 'TVS Jupiter 125',
    brand: 'TVS',
    model: 'Jupiter 125',
    vehicleType: VEHICLE_TYPES.SCOOTER,
    fuelType: 'PETROL',
    hourlyRate: 90,
    dailyRate: 480,
    securityDeposit: 1000,
    image: '/images/vehicles/tvs-jupiter-125.jpg',
    status: VEHICLE_STATUSES.MAINTENANCE,
    registrationNumber: 'SAMPLE-PREVIEW-03',
    isSamplePreview: true,
    note: 'Sample UI card — illustrates Maintenance status badge.',
  },
];
