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
const profileController = require('../controllers/profile.controller');
const vehicleController = require('../controllers/vehicle.controller');
const bookingController = require('../controllers/booking.controller');
const paymentController = require('../controllers/payment.controller');
const refundController = require('../controllers/refund.controller');
const depositController = require('../controllers/deposit.controller');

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

module.exports = router;
