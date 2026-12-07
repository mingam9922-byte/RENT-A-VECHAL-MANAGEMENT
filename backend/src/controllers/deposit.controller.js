const depositService = require('../services/deposit.service');

/**
 * POST /api/payments/deposit/refund/:bookingId
 */
async function releaseDeposit(req, res, next) {
  try {
    const result = await depositService.releaseSecurityDeposit({
      bookingId: req.params.bookingId,
      actor: req.user,
      approvedDeductionAmount: req.body ? req.body.approvedDeductionAmount : 0,
      reason: req.body ? req.body.reason : undefined,
    });

    const statusCode = result.refund ? 202 : 200;
    const message = result.refund
      ? 'Security deposit refund initiated and awaiting gateway confirmation'
      : 'Security deposit fully deducted based on approved deduction';

    res.status(statusCode).json({
      success: true,
      message,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/admin/deposits
 */
async function listAdminDeposits(req, res, next) {
  try {
    const result = await depositService.listAdminDeposits(req.query);

    res.status(200).json({
      success: true,
      message: 'Security deposit records retrieved successfully',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  releaseDeposit,
  listAdminDeposits,
};
