const env = require('../config/environment');
const { prisma } = require('../config/database');
const AppError = require('../utils/appError');
const { acquireVehicleLock } = require('../utils/vehicleLock');
const { formatUtcToShopLocal } = require('../utils/datetime');
const {
  toPaise,
  paiseToDecimalString,
  calculateDepositRefundBreakdown,
} = require('./payment-calculation.service');
const fuelAdjustmentService = require('./fuel-adjustment.service');
const depositService = require('./deposit.service');
const { recordFinancialAudit } = require('./audit.service');

/**
 * Reads Admin-configured late return penalty settings from SystemSetting with env fallback.
 *
 * @param {import('@prisma/client').PrismaClient | object} db
 */
async function getLateReturnSettings(db = prisma) {
  let hourlyPenaltyRupees = env.operations.lateReturnHourlyPenaltyRupees;
  let graceMinutes = env.operations.lateReturnGraceMinutes;

  if (db.systemSetting && typeof db.systemSetting.findMany === 'function') {
    const rows = await db.systemSetting.findMany({
      where: {
        key: { in: ['LATE_RETURN_HOURLY_PENALTY_RUPEES', 'LATE_RETURN_GRACE_MINUTES'] },
      },
    });
    for (const row of rows) {
      if (row.key === 'LATE_RETURN_HOURLY_PENALTY_RUPEES' && !Number.isNaN(Number(row.value))) {
        hourlyPenaltyRupees = Number(row.value);
      }
      if (row.key === 'LATE_RETURN_GRACE_MINUTES' && Number.isInteger(Number(row.value))) {
        graceMinutes = Number(row.value);
      }
    }
  }

  return { hourlyPenaltyRupees, graceMinutes };
}

/**
 * Admin updates configurable operational settings (late penalty, grace period, fuel policy,
 * minimum refundable deposit, minor damage policy, inspection & complaint settings) with audit logging.
 */
async function updateLateReturnSettings({
  adminId,
  hourlyPenaltyRupees,
  graceMinutes,
  minRetainedFuelMl,
  minRefundableDepositRupees,
  minorDamageDeductionPolicy,
  requireDamageInspectionImages,
  complaintResponseSlaHours,
}) {
  const updates = [];
  if (hourlyPenaltyRupees !== undefined) {
    updates.push({
      key: 'LATE_RETURN_HOURLY_PENALTY_RUPEES',
      value: String(hourlyPenaltyRupees),
    });
  }
  if (graceMinutes !== undefined) {
    updates.push({
      key: 'LATE_RETURN_GRACE_MINUTES',
      value: String(graceMinutes),
    });
  }
  if (minRetainedFuelMl !== undefined) {
    updates.push({
      key: 'MIN_RETAINED_FUEL_ML',
      value: String(minRetainedFuelMl),
    });
  }
  if (minRefundableDepositRupees !== undefined) {
    updates.push({
      key: 'MIN_REFUNDABLE_DEPOSIT_RUPEES',
      value: String(minRefundableDepositRupees),
    });
  }
  if (minorDamageDeductionPolicy !== undefined) {
    updates.push({
      key: 'MINOR_DAMAGE_DEDUCTION_POLICY',
      value: String(minorDamageDeductionPolicy),
    });
  }
  if (requireDamageInspectionImages !== undefined) {
    updates.push({
      key: 'REQUIRE_DAMAGE_INSPECTION_IMAGES',
      value: String(requireDamageInspectionImages),
    });
  }
  if (complaintResponseSlaHours !== undefined) {
    updates.push({
      key: 'COMPLAINT_RESPONSE_SLA_HOURS',
      value: String(complaintResponseSlaHours),
    });
  }

  await prisma.$transaction(async (tx) => {
    for (const item of updates) {
      await tx.systemSetting.upsert({
        where: { key: item.key },
        create: { key: item.key, value: item.value, updatedByAdminId: adminId },
        update: { value: item.value, updatedByAdminId: adminId },
      });
    }

    if (updates.length > 0 && tx.financialAuditLog) {
      await recordFinancialAudit(tx, {
        actorUserId: adminId,
        actorRole: 'ADMIN',
        action: 'ADMIN_SETTINGS_UPDATED',
        entityType: 'SYSTEM_SETTING',
        entityId: 0,
        metadata: { updatedKeys: updates.map((u) => u.key) },
      });
    }
  });

  const current = await getLateReturnSettings(prisma);
  const currentFuelMl = await fuelAdjustmentService.getMinimumRetainedFuelMl(prisma);

  return {
    ...current,
    minRetainedFuelMl: currentFuelMl,
    minRefundableDepositRupees:
      minRefundableDepositRupees !== undefined
        ? minRefundableDepositRupees
        : env.operations.minRefundableDepositRupees,
    minorDamageDeductionPolicy:
      minorDamageDeductionPolicy !== undefined
        ? minorDamageDeductionPolicy
        : env.operations.minorDamageDeductionPolicy,
    requireDamageInspectionImages:
      requireDamageInspectionImages !== undefined
        ? requireDamageInspectionImages
        : env.operations.requireDamageInspectionImages,
    complaintResponseSlaHours:
      complaintResponseSlaHours !== undefined
        ? complaintResponseSlaHours
        : env.operations.complaintResponseSlaHours,
  };
}

/**
 * Calculates late return duration and applicable hourly penalty after grace period
 * using integer paise arithmetic. Does not directly charge the customer.
 */
function calculateLateReturnPenalty({
  scheduledReturnDateTime,
  actualReturnDateTime,
  hourlyRateRupees,
  graceMinutes,
}) {
  const scheduledMs = new Date(scheduledReturnDateTime).getTime();
  const actualMs = new Date(actualReturnDateTime).getTime();
  const diffMs = Math.max(0, actualMs - scheduledMs);
  const lateMinutes = Math.floor(diffMs / 60000);
  const billableMinutes = Math.max(0, lateMinutes - graceMinutes);
  const billableLateHours = billableMinutes > 0 ? Math.ceil(billableMinutes / 60) : 0;

  const ratePaise = toPaise(hourlyRateRupees);
  const penaltyPaise = billableLateHours * ratePaise;

  return {
    lateMinutes,
    graceMinutes,
    billableLateHours,
    lateHourlyRate: paiseToDecimalString(ratePaise),
    latePenaltyAmount: paiseToDecimalString(penaltyPaise),
  };
}

/**
 * Processes vehicle return inspection, late-return calculation, manual fuel adjustments,
 * completes the booking, frees the vehicle, and triggers Step 5's deposit refund workflow.
 */
async function processVehicleReturn({
  bookingId,
  shopkeeperId,
  vehicleId,
  registrationNumber,
  returnFuelLevel,
  returnNotes,
  inspectionConfirmed,
  fuelAdjustment,
  approvedDamageDeductionAmount = 0,
  deductionReason,
  actualReturnTimeOverride,
}) {
  if (inspectionConfirmed !== true) {
    throw new AppError(
      'Shopkeeper inspection confirmation (inspectionConfirmed: true) is required before approving return',
      400
    );
  }

  const precheck = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      vehicle: true,
      handover: true,
      securityDeposit: true,
    },
  });

  if (!precheck) {
    throw new AppError('Booking not found', 404);
  }

  if (precheck.handover && precheck.handover.returnApproved) {
    throw new AppError('Vehicle return has already been processed for this booking', 409);
  }

  if (precheck.bookingStatus !== 'ACTIVE') {
    throw new AppError(
      `Only ACTIVE bookings can be returned (current status: ${precheck.bookingStatus})`,
      400
    );
  }

  if (!precheck.handover || !precheck.handover.pickupApproved) {
    throw new AppError('Approved pickup handover record not found for this booking', 400);
  }

  if (Number(vehicleId) !== precheck.vehicleId) {
    throw new AppError('Returned vehicle does not match the booked vehicle', 400);
  }

  if (
    registrationNumber &&
    precheck.vehicle &&
    registrationNumber.trim().toUpperCase().replace(/[\s-]+/g, '') !==
      precheck.vehicle.registrationNumber
  ) {
    throw new AppError('Returned vehicle registration number does not match the booked vehicle', 400);
  }

  if (precheck.securityDeposit) {
    calculateDepositRefundBreakdown({
      originalDeposit: precheck.securityDeposit.originalAmount,
      approvedDeduction: approvedDamageDeductionAmount,
    });
  }

  const { hourlyPenaltyRupees, graceMinutes } = await getLateReturnSettings(prisma);
  const actualReturnDateTime = actualReturnTimeOverride || new Date();

  const lateSummary = calculateLateReturnPenalty({
    scheduledReturnDateTime: precheck.returnDateTime,
    actualReturnDateTime,
    hourlyRateRupees: hourlyPenaltyRupees,
    graceMinutes,
  });

  const returnTxResult = await acquireVehicleLock(precheck.vehicleId, async () =>
    prisma.$transaction(async (tx) => {
      if (typeof tx.$queryRaw === 'function') {
        await tx.$queryRaw`SELECT id FROM Vehicle WHERE id = ${precheck.vehicleId} FOR UPDATE`;
      }

      const updatedHandoverCount = await tx.vehicleHandover.updateMany({
        where: {
          id: precheck.handover.id,
          returnApproved: false,
        },
        data: {
          returnDateTime: actualReturnDateTime,
          returnFuelLevel,
          returnNotes: returnNotes || null,
          returnApproved: true,
          inspectionConfirmed: true,
          lateMinutes: lateSummary.lateMinutes,
          billableLateHours: lateSummary.billableLateHours,
          lateHourlyRate: lateSummary.lateHourlyRate,
          latePenaltyAmount: lateSummary.latePenaltyAmount,
          latePenaltyCharged: false,
        },
      });

      if (updatedHandoverCount.count !== 1) {
        throw new AppError('Vehicle return has already been processed for this booking', 409);
      }

      await tx.booking.update({
        where: { id: precheck.id },
        data: {
          bookingStatus: 'COMPLETED',
          actualReturnDateTime,
        },
      });

      await tx.vehicle.update({
        where: { id: precheck.vehicleId },
        data: { status: 'AVAILABLE' },
      });

      let recordedFuelAdjustment = null;
      if (fuelAdjustment || returnFuelLevel !== precheck.handover.pickupFuelLevel) {
        recordedFuelAdjustment = await fuelAdjustmentService.recordFuelAdjustment(tx, {
          handoverId: precheck.handover.id,
          bookingId: precheck.id,
          shopkeeperId,
          pickupFuelLevel: precheck.handover.pickupFuelLevel,
          returnFuelLevel,
          estimatedDifferenceMl:
            fuelAdjustment && fuelAdjustment.estimatedDifferenceMl !== undefined
              ? fuelAdjustment.estimatedDifferenceMl
              : null,
          compensationAmount:
            fuelAdjustment && fuelAdjustment.compensationAmount !== undefined
              ? fuelAdjustment.compensationAmount
              : 0,
          adjustmentReason:
            fuelAdjustment && fuelAdjustment.adjustmentReason
              ? fuelAdjustment.adjustmentReason
              : undefined,
        });
      }

      const handover = await tx.vehicleHandover.findUnique({
        where: { id: precheck.handover.id },
        include: { fuelAdjustments: true },
      });

      await recordFinancialAudit(tx, {
        actorUserId: shopkeeperId,
        actorRole: 'SHOPKEEPER',
        action: 'VEHICLE_RETURN_APPROVED',
        entityType: 'VEHICLE_HANDOVER',
        entityId: handover.id,
        bookingId: precheck.id,
        amount: lateSummary.latePenaltyAmount,
        metadata: {
          vehicleId: precheck.vehicleId,
          returnFuelLevel,
          lateMinutes: lateSummary.lateMinutes,
          billableLateHours: lateSummary.billableLateHours,
          latePenaltyAmount: lateSummary.latePenaltyAmount,
        },
      });

      return { handover, recordedFuelAdjustment };
    })
  );

  // Trigger Step 5's security deposit refund workflow when deposit is HELD
  let depositRefund = null;
  if (precheck.securityDeposit && precheck.securityDeposit.depositStatus === 'HELD') {
    depositRefund = await depositService.releaseSecurityDeposit({
      bookingId: precheck.id,
      actor: { id: shopkeeperId, role: 'SHOPKEEPER' },
      approvedDeductionAmount: approvedDamageDeductionAmount,
      reason: deductionReason,
    });
  }

  return {
    bookingId: precheck.id,
    bookingNumber: precheck.bookingNumber,
    bookingStatus: 'COMPLETED',
    vehicleStatus: 'AVAILABLE',
    handover: {
      ...returnTxResult.handover,
      pickupDateTimeLocal: formatUtcToShopLocal(returnTxResult.handover.pickupDateTime),
      returnDateTimeLocal: formatUtcToShopLocal(returnTxResult.handover.returnDateTime),
      lateHourlyRate: Number(returnTxResult.handover.lateHourlyRate),
      latePenaltyAmount: Number(returnTxResult.handover.latePenaltyAmount),
    },
    lateReturnSummary: {
      ...lateSummary,
      lateHourlyRate: Number(lateSummary.lateHourlyRate),
      latePenaltyAmount: Number(lateSummary.latePenaltyAmount),
      latePenaltyCharged: false,
    },
    fuelAdjustment: returnTxResult.recordedFuelAdjustment,
    depositRefund,
  };
}

module.exports = {
  getLateReturnSettings,
  updateLateReturnSettings,
  calculateLateReturnPenalty,
  processVehicleReturn,
};
