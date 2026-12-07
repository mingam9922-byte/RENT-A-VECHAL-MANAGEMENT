const damageReportService = require('../services/damage-report.service');

/**
 * GET /api/shopkeeper/damage-reports
 */
async function listDamageReports(req, res, next) {
  try {
    const result = await damageReportService.listDamageReports(req.query);

    res.status(200).json({
      success: true,
      message: 'Damage reports retrieved successfully',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PATCH /api/shopkeeper/damage-reports/:id/decision
 */
async function decideDamageReport(req, res, next) {
  try {
    const result = await damageReportService.reviewDamageReport({
      reportId: req.params.id,
      shopkeeperId: req.user.id,
      decision: req.body.decision,
      approvedDeduction: req.body.approvedDeduction,
      reason: req.body.reason,
    });

    res.status(200).json({
      success: true,
      message: `Damage report ${req.body.decision === 'APPROVE' ? 'approved' : 'rejected'} successfully`,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  listDamageReports,
  decideDamageReport,
};
