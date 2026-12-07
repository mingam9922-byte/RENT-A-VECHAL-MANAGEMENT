const disputeResolutionService = require('../services/dispute-resolution.service');

/**
 * GET /api/admin/complaints
 */
async function listAllComplaints(req, res, next) {
  try {
    const result = await disputeResolutionService.listAdminComplaints(req.query);

    res.status(200).json({
      success: true,
      message: 'All complaints retrieved successfully',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/admin/complaints/:id
 */
async function getComplaintInvestigation(req, res, next) {
  try {
    const complaint = await disputeResolutionService.getAdminComplaintDetails(req.params.id);

    res.status(200).json({
      success: true,
      message: 'Complaint investigation details retrieved successfully',
      data: { complaint },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PATCH /api/admin/complaints/:id/status
 */
async function updateComplaintStatus(req, res, next) {
  try {
    const complaint = await disputeResolutionService.updateComplaintStatus({
      complaintId: req.params.id,
      adminId: req.user.id,
      complaintStatus: req.body.complaintStatus,
      adminResponse: req.body.adminResponse,
    });

    res.status(200).json({
      success: true,
      message: 'Complaint status updated successfully',
      data: { complaint },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/admin/complaints/:id/resolve
 */
async function resolveComplaint(req, res, next) {
  try {
    const result = await disputeResolutionService.resolveComplaintDispute({
      complaintId: req.params.id,
      adminId: req.user.id,
      resolutionNotes: req.body.resolutionNotes,
      adminResponse: req.body.adminResponse,
      approveDamageReportIds: req.body.approveDamageReportIds,
      rejectDamageReportIds: req.body.rejectDamageReportIds,
      waiveLatePenalty: req.body.waiveLatePenalty,
      approvedRefundAmount: req.body.approvedRefundAmount,
      finalStatus: req.body.finalStatus,
    });

    res.status(200).json({
      success: true,
      message: 'Complaint dispute resolved successfully',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  listAllComplaints,
  getComplaintInvestigation,
  updateComplaintStatus,
  resolveComplaint,
};
