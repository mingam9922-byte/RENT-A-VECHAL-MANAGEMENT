const returnService = require('../services/return.service');
const fuelAdjustmentService = require('../services/fuel-adjustment.service');
const damageReportService = require('../services/damage-report.service');
const env = require('../config/environment');

/**
 * POST /api/shopkeeper/bookings/:id/return
 */
async function processReturn(req, res, next) {
  try {
    const result = await returnService.processVehicleReturn({
      bookingId: req.params.id,
      shopkeeperId: req.user.id,
      vehicleId: req.body.vehicleId,
      registrationNumber: req.body.registrationNumber,
      returnFuelLevel: req.body.returnFuelLevel,
      returnNotes: req.body.returnNotes,
      inspectionConfirmed: req.body.inspectionConfirmed,
      fuelAdjustment: req.body.fuelAdjustment,
      approvedDamageDeductionAmount: req.body.approvedDamageDeductionAmount,
      deductionReason: req.body.deductionReason,
    });

    res.status(200).json({
      success: true,
      message: 'Vehicle return approved and booking completed successfully',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/admin/settings/late-return
 */
async function getLateReturnSettings(req, res, next) {
  try {
    const db = require('../config/database').prisma;
    const [lateSettings, minRetainedFuelMl, damagePolicy] = await Promise.all([
      returnService.getLateReturnSettings(),
      fuelAdjustmentService.getMinimumRetainedFuelMl(db),
      damageReportService.getDamagePolicySettings(db),
    ]);

    res.status(200).json({
      success: true,
      message: 'Operational settings retrieved successfully',
      data: {
        ...lateSettings,
        minRetainedFuelMl,
        ...damagePolicy,
        requireDamageInspectionImages: env.operations.requireDamageInspectionImages,
        complaintResponseSlaHours: env.operations.complaintResponseSlaHours,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PUT /api/admin/settings/late-return and PUT /api/admin/settings/operations
 */
async function updateLateReturnSettings(req, res, next) {
  try {
    const updated = await returnService.updateLateReturnSettings({
      adminId: req.user.id,
      hourlyPenaltyRupees: req.body.hourlyPenaltyRupees,
      graceMinutes: req.body.graceMinutes,
      minRetainedFuelMl: req.body.minRetainedFuelMl,
      minRefundableDepositRupees: req.body.minRefundableDepositRupees,
      minorDamageDeductionPolicy: req.body.minorDamageDeductionPolicy,
      requireDamageInspectionImages: req.body.requireDamageInspectionImages,
      complaintResponseSlaHours: req.body.complaintResponseSlaHours,
    });

    res.status(200).json({
      success: true,
      message: 'Operational settings updated successfully',
      data: updated,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  processReturn,
  getLateReturnSettings,
  updateLateReturnSettings,
};
