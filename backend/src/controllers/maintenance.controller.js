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

async function createAdminMaintenance(req, res, next) {
  try {
    const maintenance = await maintenanceService.createAdminMaintenance({
      ...req.body,
      adminId: req.user.id,
    });
    res.status(201).json({
      success: true,
      message: 'Vehicle maintenance record created successfully',
      data: { maintenance },
    });
  } catch (error) {
    next(error);
  }
}

async function listAdminMaintenance(req, res, next) {
  try {
    const data = await maintenanceService.listAdminMaintenance(req.query);
    res.status(200).json({
      success: true,
      message: 'Maintenance records retrieved successfully',
      data,
    });
  } catch (error) {
    next(error);
  }
}

async function updateAdminMaintenance(req, res, next) {
  try {
    const maintenance = await maintenanceService.updateAdminMaintenance({
      maintenanceId: req.params.id,
      ...req.body,
      adminId: req.user.id,
    });
    res.status(200).json({
      success: true,
      message: 'Vehicle maintenance record updated successfully',
      data: { maintenance },
    });
  } catch (error) {
    next(error);
  }
}

async function getVehicleMaintenanceByAdmin(req, res, next) {
  try {
    const history = await maintenanceService.getMaintenanceHistory(req.params.vehicleId);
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
  createAdminMaintenance,
  listAdminMaintenance,
  updateAdminMaintenance,
  getVehicleMaintenanceByAdmin,
};
