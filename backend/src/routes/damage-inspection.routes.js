const express = require('express');
const authMiddleware = require('../middleware/auth.middleware');
const roleMiddleware = require('../middleware/role.middleware');
const { validateBody, validateParams } = require('../middleware/validate.middleware');
const { uploadInspectionImages } = require('../middleware/upload.middleware');
const {
  createInspectionSchema,
  uploadInspectionImagesBodySchema,
  analyzeInspectionBodySchema,
  inspectionIdParamSchema,
} = require('../validators/damage.validator');
const damageInspectionController = require('../controllers/damage-inspection.controller');

const router = express.Router();

// Mounted at /api/shopkeeper/damage-inspections
router.post(
  '/',
  authMiddleware,
  roleMiddleware('SHOPKEEPER', 'ADMIN'),
  validateBody(createInspectionSchema),
  damageInspectionController.createInspection
);

router.post(
  '/:id/images',
  authMiddleware,
  roleMiddleware('SHOPKEEPER', 'ADMIN'),
  validateParams(inspectionIdParamSchema),
  uploadInspectionImages,
  validateBody(uploadInspectionImagesBodySchema),
  damageInspectionController.uploadImages
);

router.post(
  '/:id/analyze',
  authMiddleware,
  roleMiddleware('SHOPKEEPER', 'ADMIN'),
  validateParams(inspectionIdParamSchema),
  validateBody(analyzeInspectionBodySchema),
  damageInspectionController.analyzeInspection
);

module.exports = router;
