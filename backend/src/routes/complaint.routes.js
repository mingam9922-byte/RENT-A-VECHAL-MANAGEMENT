const express = require('express');
const authMiddleware = require('../middleware/auth.middleware');
const roleMiddleware = require('../middleware/role.middleware');
const {
  validateBody,
  validateParams,
  validateQuery,
} = require('../middleware/validate.middleware');
const { uploadComplaintImages } = require('../middleware/upload.middleware');
const {
  createComplaintSchema,
  complaintIdParamSchema,
  replyComplaintSchema,
  listComplaintsQuerySchema,
} = require('../validators/complaint.validator');
const complaintController = require('../controllers/complaint.controller');

const router = express.Router();

// Mounted at /api/customer/complaints
router.post(
  '/',
  authMiddleware,
  roleMiddleware('CUSTOMER'),
  uploadComplaintImages,
  validateBody(createComplaintSchema),
  complaintController.createComplaint
);

router.get(
  '/',
  authMiddleware,
  roleMiddleware('CUSTOMER'),
  validateQuery(listComplaintsQuerySchema),
  complaintController.listMyComplaints
);

router.get(
  '/:id',
  authMiddleware,
  roleMiddleware('CUSTOMER'),
  validateParams(complaintIdParamSchema),
  complaintController.getComplaintDetails
);

router.post(
  '/:id/reply',
  authMiddleware,
  roleMiddleware('CUSTOMER'),
  validateParams(complaintIdParamSchema),
  uploadComplaintImages,
  validateBody(replyComplaintSchema),
  complaintController.replyToComplaint
);

module.exports = router;
