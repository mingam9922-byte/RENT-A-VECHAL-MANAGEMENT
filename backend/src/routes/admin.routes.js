const express = require('express');
const authMiddleware = require('../middleware/auth.middleware');
const roleMiddleware = require('../middleware/role.middleware');
const { validateParams, validateQuery } = require('../middleware/validate.middleware');
const {
  vehicleIdParamSchema,
  listVehiclesQuerySchema,
} = require('../validators/vehicle.validator');
const { adminBookingsQuerySchema } = require('../validators/booking.validator');
const {
  adminPaymentsQuerySchema,
  adminRefundsQuerySchema,
  adminDepositsQuerySchema,
} = require('../validators/payment.validator');
const {
  lateReturnSettingsSchema,
  handoverPaginationQuerySchema,
} = require('../validators/return.validator');
const { operationalSettingsSchema } = require('../validators/penalty.validator');
const { validateBody } = require('../middleware/validate.middleware');
const { adminPenaltyRouter } = require('./late-penalty.routes');
const adminComplaintRoutes = require('./admin-complaint.routes');
const profileController = require('../controllers/profile.controller');
const vehicleController = require('../controllers/vehicle.controller');
const bookingController = require('../controllers/booking.controller');
const paymentController = require('../controllers/payment.controller');
const refundController = require('../controllers/refund.controller');
const depositController = require('../controllers/deposit.controller');
const handoverController = require('../controllers/handover.controller');
const returnController = require('../controllers/return.controller');

const router = express.Router();

// Existing Step 2 admin profile route
router.get('/profile', authMiddleware, roleMiddleware('ADMIN'), profileController.getAdminProfile);

// Step 3 admin vehicle monitoring routes
router.get(
  '/vehicles',
  authMiddleware,
  roleMiddleware('ADMIN'),
  validateQuery(listVehiclesQuerySchema),
  vehicleController.listVehicles
);

router.get(
  '/vehicles/:id',
  authMiddleware,
  roleMiddleware('ADMIN'),
  validateParams(vehicleIdParamSchema),
  vehicleController.getVehicleById
);

// Step 4 admin booking monitoring route
router.get(
  '/bookings',
  authMiddleware,
  roleMiddleware('ADMIN'),
  validateQuery(adminBookingsQuerySchema),
  bookingController.listAdminBookings
);

// Step 5 admin payment, refund, and deposit monitoring routes
router.get(
  '/payments',
  authMiddleware,
  roleMiddleware('ADMIN'),
  validateQuery(adminPaymentsQuerySchema),
  paymentController.listAdminPayments
);

router.get(
  '/refunds',
  authMiddleware,
  roleMiddleware('ADMIN'),
  validateQuery(adminRefundsQuerySchema),
  refundController.listAdminRefunds
);

router.get(
  '/deposits',
  authMiddleware,
  roleMiddleware('ADMIN'),
  validateQuery(adminDepositsQuerySchema),
  depositController.listAdminDeposits
);

// Step 6 admin handover, pickup verification, return monitoring, and settings routes
router.get(
  '/handovers',
  authMiddleware,
  roleMiddleware('ADMIN'),
  validateQuery(handoverPaginationQuerySchema),
  handoverController.listAdminHandovers
);

router.get(
  '/pickup-verifications',
  authMiddleware,
  roleMiddleware('ADMIN'),
  validateQuery(handoverPaginationQuerySchema),
  handoverController.listAdminPickupVerifications
);

router.get(
  '/vehicle-returns',
  authMiddleware,
  roleMiddleware('ADMIN'),
  validateQuery(handoverPaginationQuerySchema),
  handoverController.listAdminVehicleReturns
);

router.get(
  '/settings/late-return',
  authMiddleware,
  roleMiddleware('ADMIN'),
  returnController.getLateReturnSettings
);

router.put(
  '/settings/late-return',
  authMiddleware,
  roleMiddleware('ADMIN'),
  validateBody(lateReturnSettingsSchema),
  returnController.updateLateReturnSettings
);

// Step 7 admin late penalties, complaints/disputes, and full operational settings
router.use('/late-penalties', adminPenaltyRouter);
router.use('/complaints', adminComplaintRoutes);

router.get(
  '/settings/operations',
  authMiddleware,
  roleMiddleware('ADMIN'),
  returnController.getLateReturnSettings
);

router.put(
  '/settings/operations',
  authMiddleware,
  roleMiddleware('ADMIN'),
  validateBody(operationalSettingsSchema),
  returnController.updateLateReturnSettings
);

module.exports = router;
