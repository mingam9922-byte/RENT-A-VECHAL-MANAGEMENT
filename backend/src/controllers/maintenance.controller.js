const maintenanceService = require('../services/maintenance.service');

/**
 * PATCH /api/shopkeeper/vehicles/:id/maintenance
 */
async function updateMaintenance(req, res, next) {
  try {
    const result = await maintenanceService.handleVehicleMaintenance(req.params.id, req.body);
    const actionLabel = req.body.action === 'START' ? 'started' : 'completed';

    res.status(200).json({
      success: true,
      message: `Vehicle maintenance ${actionLabel} successfully`,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/shopkeeper/vehicles/:id/maintenance
 */
async function getMaintenanceHistory(req, res, next) {
  try {
    const history = await maintenanceService.getMaintenanceHistory(req.params.id);
    res.status(200).json({
      success: true,
      message: 'Vehicle maintenance history retrieved successfully',
      data: { history },
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  updateMaintenance,
  getMaintenanceHistory,
};
