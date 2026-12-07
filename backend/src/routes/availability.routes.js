const express = require('express');
const { validateParams, validateQuery } = require('../middleware/validate.middleware');
const { vehicleIdParamSchema } = require('../validators/vehicle.validator');
const { availabilityQuerySchema } = require('../validators/booking.validator');
const availabilityController = require('../controllers/availability.controller');

const router = express.Router({ mergeParams: true });

router.get(
  '/',
  validateParams(vehicleIdParamSchema),
  validateQuery(availabilityQuerySchema),
  availabilityController.getVehicleAvailability
);

module.exports = router;
