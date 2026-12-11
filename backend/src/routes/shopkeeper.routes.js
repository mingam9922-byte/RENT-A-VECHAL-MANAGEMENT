const express = require('express');
const authMiddleware = require('../middleware/auth.middleware');
const roleMiddleware = require('../middleware/role.middleware');
const { guardDemoShopkeeperMutations } = require('../middleware/demoGuard.middleware');
const {
  validateBody,
  validateParams,
  validateQuery,
} = require('../middleware/validate.middleware');
const { uploadVehicleImages } = require('../middleware/upload.middleware');
const {
  createVehicleSchema,
  updateVehicleSchema,
  updateVehicleStatusSchema,
  vehicleIdParamSchema,
  listVehiclesQuerySchema,
} = require('../validators/vehicle.validator');
const { shopkeeperBookingsQuerySchema } = require('../validators/booking.validator');
const profileController = require('../controllers/profile.controller');
const vehicleController = require('../controllers/vehicle.controller');
const bookingController = require('../controllers/booking.controller');
const maintenanceRoutes = require('./maintenance.routes');
const qrRoutes = require('./qr.routes');
const pickupRoutes = require('./pickup.routes');
const returnRoutes = require('./return.routes');
const damageInspectionRoutes = require('./damage-inspection.routes');
const damageReportRoutes = require('./damage-report.routes');
const { shopkeeperPenaltyRouter } = require('./late-penalty.routes');

const router = express.Router();

// Enforce SHOPKEEPER/ADMIN role guard for demo shopkeeper mutations
router.use(authMiddleware, guardDemoShopkeeperMutations);

// Existing Step 2 shopkeeper profile route
router.get('/profile', authMiddleware, roleMiddleware('SHOPKEEPER'), profileController.getShopkeeperProfile);

// Step 3 vehicle management & maintenance routes (SHOPKEEPER and ADMIN)
router.get(
  '/vehicles',
  authMiddleware,
  roleMiddleware('SHOPKEEPER', 'ADMIN'),
  validateQuery(listVehiclesQuerySchema),
  vehicleController.listVehicles
);

router.post(
  '/vehicles',
  authMiddleware,
  roleMiddleware('SHOPKEEPER', 'ADMIN'),
  uploadVehicleImages,
  validateBody(createVehicleSchema),
  vehicleController.createVehicle
);

router.get(
  '/vehicles/:id',
  authMiddleware,
  roleMiddleware('SHOPKEEPER', 'ADMIN'),
  validateParams(vehicleIdParamSchema),
  vehicleController.getVehicleById
);

router.put(
  '/vehicles/:id',
  authMiddleware,
  roleMiddleware('SHOPKEEPER', 'ADMIN'),
  validateParams(vehicleIdParamSchema),
  uploadVehicleImages,
  validateBody(updateVehicleSchema),
  vehicleController.updateVehicle
);

router.post(
  '/vehicles/:id/images',
  authMiddleware,
  roleMiddleware('SHOPKEEPER', 'ADMIN'),
  validateParams(vehicleIdParamSchema),
  uploadVehicleImages,
  vehicleController.uploadVehicleImages
);

router.patch(
  '/vehicles/:id/status',
  authMiddleware,
  roleMiddleware('SHOPKEEPER', 'ADMIN'),
  validateParams(vehicleIdParamSchema),
  validateBody(updateVehicleStatusSchema),
  vehicleController.updateVehicleStatus
);

router.delete(
  '/vehicles/:id',
  authMiddleware,
  roleMiddleware('SHOPKEEPER', 'ADMIN'),
  validateParams(vehicleIdParamSchema),
  vehicleController.deleteVehicle
);

router.use('/vehicles', maintenanceRoutes);

// Step 4 shopkeeper booking views (read-only; cannot alter payment data)
router.get(
  '/bookings',
  authMiddleware,
  roleMiddleware('SHOPKEEPER', 'ADMIN'),
  validateQuery(shopkeeperBookingsQuerySchema),
  bookingController.listShopkeeperBookings
);

// Step 6 QR verification, pickup OTP, manual identity, pickup & return routes
router.use('/qr', qrRoutes);
router.use('/bookings', pickupRoutes);
router.use('/bookings', returnRoutes);

// Step 7 damage inspections, reports, and late penalty routes
router.use('/damage-inspections', damageInspectionRoutes);
router.use('/damage-reports', damageReportRoutes);
router.use('/bookings', shopkeeperPenaltyRouter);

module.exports = router;
