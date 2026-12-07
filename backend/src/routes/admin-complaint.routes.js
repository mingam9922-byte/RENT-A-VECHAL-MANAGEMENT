const express = require('express');
const authMiddleware = require('../middleware/auth.middleware');
const roleMiddleware = require('../middleware/role.middleware');
const {
  validateBody,
  validateParams,
  validateQuery,
} = require('../middleware/validate.middleware');
const {
  complaintIdParamSchema,
  listComplaintsQuerySchema,
  updateComplaintStatusSchema,
  resolveComplaintSchema,
} = require('../validators/complaint.validator');
const adminComplaintController = require('../controllers/admin-complaint.controller');

const router = express.Router();

// Mounted at /api/admin/complaints
router.get(
  '/',
  authMiddleware,
  roleMiddleware('ADMIN'),
  validateQuery(listComplaintsQuerySchema),
  adminComplaintController.listAllComplaints
);

router.get(
  '/:id',
  authMiddleware,
  roleMiddleware('ADMIN'),
  validateParams(complaintIdParamSchema),
  adminComplaintController.getComplaintInvestigation
);

router.patch(
  '/:id/status',
  authMiddleware,
  roleMiddleware('ADMIN'),
  validateParams(complaintIdParamSchema),
  validateBody(updateComplaintStatusSchema),
  adminComplaintController.updateComplaintStatus
);

router.post(
  '/:id/resolve',
  authMiddleware,
  roleMiddleware('ADMIN'),
  validateParams(complaintIdParamSchema),
  validateBody(resolveComplaintSchema),
  adminComplaintController.resolveComplaint
);

module.exports = router;
