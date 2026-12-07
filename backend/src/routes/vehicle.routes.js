const express = require('express');
const { optionalAuthMiddleware } = require('../middleware/auth.middleware');
const { validateParams, validateQuery } = require('../middleware/validate.middleware');
const {
  vehicleIdParamSchema,
  listVehiclesQuerySchema,
} = require('../validators/vehicle.validator');
const vehicleController = require('../controllers/vehicle.controller');
const availabilityRoutes = require('./availability.routes');

const router = express.Router();

router.use('/:id/availability', availabilityRoutes);

router.get(
  '/',
  optionalAuthMiddleware,
  validateQuery(listVehiclesQuerySchema),
  vehicleController.listVehicles
);

router.get(
  '/:id',
  optionalAuthMiddleware,
  validateParams(vehicleIdParamSchema),
  vehicleController.getVehicleById
);

module.exports = router;
