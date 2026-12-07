const availabilityService = require('../services/availability.service');

/**
 * GET /api/vehicles/:id/availability
 */
async function getVehicleAvailability(req, res, next) {
  try {
    const result = await availabilityService.checkVehicleAvailability({
      vehicleId: req.params.id,
      pickupDateTime: req.query.pickupDateTime,
      returnDateTime: req.query.returnDateTime,
    });

    res.status(200).json({
      success: true,
      available: result.available,
      message: result.message,
      ...(result.reason ? { reason: result.reason } : {}),
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getVehicleAvailability,
};
