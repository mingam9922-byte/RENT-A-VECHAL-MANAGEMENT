const refundService = require('../services/refund.service');

/**
 * POST /api/payments/refund/cancellation/:bookingId
 */
async function initiateCancellationRefund(req, res, next) {
  try {
    const refund = await refundService.initiateCancellationRefund({
      bookingId: req.params.bookingId,
      requester: req.user,
      reason: req.body ? req.body.reason : undefined,
    });

    res.status(202).json({
      success: true,
      message: 'Cancellation refund initiated and awaiting gateway confirmation',
      data: { refund },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/admin/refunds
 */
async function listAdminRefunds(req, res, next) {
  try {
    const result = await refundService.listAdminRefunds(req.query);

    res.status(200).json({
      success: true,
      message: 'Refund records retrieved successfully',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  initiateCancellationRefund,
  listAdminRefunds,
};
