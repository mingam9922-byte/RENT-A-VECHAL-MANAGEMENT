const express = require('express');
const authMiddleware = require('../middleware/auth.middleware');
const roleMiddleware = require('../middleware/role.middleware');
const { validateBody, validateParams } = require('../middleware/validate.middleware');
const {
  vehicleIdParamSchema,
  maintenanceActionSchema,
} = require('../validators/vehicle.validator');
const maintenanceController = require('../controllers/maintenance.controller');

const router = express.Router({ mergeParams: true });

router.patch(
  '/:id/maintenance',
  authMiddleware,
  roleMiddleware('SHOPKEEPER', 'ADMIN'),
  validateParams(vehicleIdParamSchema),
  validateBody(maintenanceActionSchema),
  maintenanceController.updateMaintenance
);

router.get(
  '/:id/maintenance',
  authMiddleware,
  roleMiddleware('SHOPKEEPER', 'ADMIN'),
  validateParams(vehicleIdParamSchema),
  maintenanceController.getMaintenanceHistory
);

module.exports = router;
