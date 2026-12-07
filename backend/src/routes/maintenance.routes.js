const express = require('express');
const authMiddleware = require('../middleware/auth.middleware');
const roleMiddleware = require('../middleware/role.middleware');
const {
  validateBody,
  validateParams,
  validateQuery,
} = require('../middleware/validate.middleware');
const {
  vehicleIdParamSchema,
  maintenanceActionSchema,
} = require('../validators/vehicle.validator');
const {
  createAdminMaintenanceSchema,
  updateAdminMaintenanceSchema,
  listAdminMaintenanceQuerySchema,
  maintenanceIdParamSchema,
  vehicleIdParamOnlySchema,
} = require('../validators/admin-step8.validator');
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

const adminMaintenanceRouter = express.Router();
adminMaintenanceRouter.use(authMiddleware, roleMiddleware('ADMIN'));

adminMaintenanceRouter.post(
  '/',
  validateBody(createAdminMaintenanceSchema),
  maintenanceController.createAdminMaintenance
);

adminMaintenanceRouter.get(
  '/',
  validateQuery(listAdminMaintenanceQuerySchema),
  maintenanceController.listAdminMaintenance
);

adminMaintenanceRouter.get(
  '/vehicle/:vehicleId',
  validateParams(vehicleIdParamOnlySchema),
  maintenanceController.getVehicleMaintenanceByAdmin
);

adminMaintenanceRouter.patch(
  '/:id',
  validateParams(maintenanceIdParamSchema),
  validateBody(updateAdminMaintenanceSchema),
  maintenanceController.updateAdminMaintenance
);

module.exports = router;
module.exports.adminMaintenanceRouter = adminMaintenanceRouter;
