const vehicleService = require('../services/vehicle.service');
const { cleanupUploadedFiles } = require('../middleware/upload.middleware');

/**
 * POST /api/shopkeeper/vehicles
 */
async function createVehicle(req, res, next) {
  const uploadedImages = req.uploadedImages || [];

  try {
    const vehicle = await vehicleService.createVehicle(req.body, uploadedImages);
    res.status(201).json({
      success: true,
      message: 'Vehicle added successfully',
      data: { vehicle },
    });
  } catch (error) {
    await cleanupUploadedFiles(uploadedImages);
    next(error);
  }
}

/**
 * GET /api/vehicles (public/customer) and GET /api/shopkeeper/vehicles (staff)
 */
async function listVehicles(req, res, next) {
  try {
    const viewerRole = req.user ? req.user.role : null;
    const result = await vehicleService.listVehicles(req.query, viewerRole);
    res.status(200).json({
      success: true,
      message: 'Vehicles retrieved successfully',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/vehicles/:id
 */
async function getVehicleById(req, res, next) {
  try {
    const viewerRole = req.user ? req.user.role : null;
    const vehicle = await vehicleService.getVehicleById(req.params.id, viewerRole);
    res.status(200).json({
      success: true,
      message: 'Vehicle details retrieved successfully',
      data: { vehicle },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PUT /api/shopkeeper/vehicles/:id
 */
async function updateVehicle(req, res, next) {
  const uploadedImages = req.uploadedImages || [];

  try {
    const vehicle = await vehicleService.updateVehicle(req.params.id, req.body, uploadedImages);
    res.status(200).json({
      success: true,
      message: 'Vehicle updated successfully',
      data: { vehicle },
    });
  } catch (error) {
    await cleanupUploadedFiles(uploadedImages);
    next(error);
  }
}

/**
 * POST /api/shopkeeper/vehicles/:id/images
 */
async function uploadVehicleImages(req, res, next) {
  const uploadedImages = req.uploadedImages || [];

  try {
    const vehicle = await vehicleService.addVehicleImages(req.params.id, uploadedImages);
    res.status(200).json({
      success: true,
      message: 'Vehicle images uploaded successfully',
      data: { vehicle },
    });
  } catch (error) {
    await cleanupUploadedFiles(uploadedImages);
    next(error);
  }
}

/**
 * PATCH /api/shopkeeper/vehicles/:id/status
 */
async function updateVehicleStatus(req, res, next) {
  try {
    const vehicle = await vehicleService.updateVehicleStatus(req.params.id, req.body.status);
    res.status(200).json({
      success: true,
      message: 'Vehicle status updated successfully',
      data: { vehicle },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * DELETE /api/shopkeeper/vehicles/:id
 */
async function deleteVehicle(req, res, next) {
  try {
    const result = await vehicleService.deleteVehicle(req.params.id);
    res.status(200).json({
      success: true,
      message: result.message,
      data: { deletionType: result.deletionType },
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  createVehicle,
  listVehicles,
  getVehicleById,
  updateVehicle,
  uploadVehicleImages,
  updateVehicleStatus,
  deleteVehicle,
};
