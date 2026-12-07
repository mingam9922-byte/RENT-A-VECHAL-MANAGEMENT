const damageInspectionService = require('../services/damage-inspection.service');
const { cleanupUploadedFiles } = require('../middleware/upload.middleware');

/**
 * POST /api/shopkeeper/damage-inspections
 */
async function createInspection(req, res, next) {
  try {
    const inspection = await damageInspectionService.createDamageInspection({
      bookingId: req.body.bookingId,
      shopkeeperId: req.user.id,
      inspectionType: req.body.inspectionType,
      overallCondition: req.body.overallCondition,
      inspectionNotes: req.body.inspectionNotes,
    });

    res.status(201).json({
      success: true,
      message: 'Damage inspection created successfully',
      data: { inspection },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/shopkeeper/damage-inspections/:id/images
 */
async function uploadImages(req, res, next) {
  const uploadedImages = req.uploadedImages || [];
  try {
    const result = await damageInspectionService.uploadInspectionImages({
      inspectionId: req.params.id,
      shopkeeperId: req.user.id,
      imageType: req.body.imageType,
      imageCategory: req.body.imageCategory,
      uploadedImages,
    });

    res.status(200).json({
      success: true,
      message: 'Inspection images processed successfully',
      data: result,
    });
  } catch (error) {
    await cleanupUploadedFiles(uploadedImages);
    next(error);
  }
}

/**
 * POST /api/shopkeeper/damage-inspections/:id/analyze
 */
async function analyzeInspection(req, res, next) {
  try {
    const result = await damageInspectionService.analyzeReturnInspection({
      inspectionId: req.params.id,
      shopkeeperId: req.user.id,
      simulatedFindings: req.body ? req.body.simulatedFindings : undefined,
    });

    res.status(200).json({
      success: result.success,
      message: result.insufficientEvidence
        ? result.message
        : 'Damage comparison analysis completed (requires manual shopkeeper review)',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  createInspection,
  uploadImages,
  analyzeInspection,
};
