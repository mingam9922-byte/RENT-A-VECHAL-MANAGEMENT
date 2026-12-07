const express = require('express');
const authMiddleware = require('../middleware/auth.middleware');
const roleMiddleware = require('../middleware/role.middleware');
const { validateParams, validateQuery } = require('../middleware/validate.middleware');
const {
  vehicleIdParamSchema,
  listVehiclesQuerySchema,
} = require('../validators/vehicle.validator');
const profileController = require('../controllers/profile.controller');
const vehicleController = require('../controllers/vehicle.controller');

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

module.exports = router;
