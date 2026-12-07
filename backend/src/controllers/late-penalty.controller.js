const latePenaltyService = require('../services/late-penalty.service');

/**
 * POST /api/shopkeeper/bookings/:id/calculate-late-penalty
 */
async function calculateLatePenalty(req, res, next) {
  try {
    const penalty = await latePenaltyService.calculateAndRecordLatePenalty({
      bookingId: req.params.id,
      shopkeeperId: req.user.id,
      actualReturnTimeOverride: req.body ? req.body.actualReturnTime : undefined,
    });

    res.status(201).json({
      success: true,
      message: 'Late return penalty calculated and recorded successfully',
      data: { latePenalty: penalty },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/customer/bookings/:id/late-penalty
 */
async function getCustomerLatePenalty(req, res, next) {
  try {
    const result = await latePenaltyService.getCustomerLatePenalty({
      bookingId: req.params.id,
      customerId: req.user.id,
    });

    res.status(200).json({
      success: true,
      message: 'Booking late penalty status retrieved successfully',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/admin/late-penalties
 */
async function listAdminLatePenalties(req, res, next) {
  try {
    const result = await latePenaltyService.listAdminLatePenalties(req.query);

    res.status(200).json({
      success: true,
      message: 'Late penalties retrieved successfully',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/admin/late-penalties/:id/waive
 */
async function waiveLatePenalty(req, res, next) {
  try {
    const penalty = await latePenaltyService.waiveLatePenalty({
      penaltyId: req.params.id,
      adminId: req.user.id,
      reason: req.body.reason,
    });

    res.status(200).json({
      success: true,
      message: 'Late penalty waived successfully',
      data: { latePenalty: penalty },
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  calculateLatePenalty,
  getCustomerLatePenalty,
  listAdminLatePenalties,
  waiveLatePenalty,
};
