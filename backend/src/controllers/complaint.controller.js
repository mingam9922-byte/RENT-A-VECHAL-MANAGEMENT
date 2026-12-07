const complaintService = require('../services/complaint.service');
const { cleanupUploadedFiles } = require('../middleware/upload.middleware');

/**
 * POST /api/customer/complaints
 */
async function createComplaint(req, res, next) {
  const uploadedImages = req.uploadedImages || [];
  try {
    const complaint = await complaintService.createComplaint({
      customerId: req.user.id,
      bookingId: req.body.bookingId,
      complaintCategory: req.body.complaintCategory,
      subject: req.body.subject,
      description: req.body.description,
      damageReportId: req.body.damageReportId,
      latePenaltyId: req.body.latePenaltyId,
      uploadedImages,
    });

    res.status(201).json({
      success: true,
      message: 'Complaint submitted successfully',
      data: { complaint },
    });
  } catch (error) {
    await cleanupUploadedFiles(uploadedImages);
    next(error);
  }
}

/**
 * GET /api/customer/complaints
 */
async function listMyComplaints(req, res, next) {
  try {
    const result = await complaintService.listCustomerComplaints({
      customerId: req.user.id,
      ...req.query,
    });

    res.status(200).json({
      success: true,
      message: 'Customer complaints retrieved successfully',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/customer/complaints/:id
 */
async function getComplaintDetails(req, res, next) {
  try {
    const complaint = await complaintService.getCustomerComplaintById({
      complaintId: req.params.id,
      customerId: req.user.id,
    });

    res.status(200).json({
      success: true,
      message: 'Complaint details retrieved successfully',
      data: { complaint },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/customer/complaints/:id/reply
 */
async function replyToComplaint(req, res, next) {
  const uploadedImages = req.uploadedImages || [];
  try {
    const complaint = await complaintService.replyToComplaint({
      complaintId: req.params.id,
      customerId: req.user.id,
      message: req.body.message,
      uploadedImages,
    });

    res.status(200).json({
      success: true,
      message: 'Reply added to complaint successfully',
      data: { complaint },
    });
  } catch (error) {
    await cleanupUploadedFiles(uploadedImages);
    next(error);
  }
}

module.exports = {
  createComplaint,
  listMyComplaints,
  getComplaintDetails,
  replyToComplaint,
};
