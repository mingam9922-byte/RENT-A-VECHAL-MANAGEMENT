const env = require('../config/environment');
const { prisma } = require('../config/database');
const AppError = require('../utils/appError');
const { toPaise, paiseToDecimalString } = require('./payment-calculation.service');
const { recordFinancialAudit } = require('./audit.service');

function formatDamageReport(report) {
  return {
    ...report,
    aiConfidence: report.aiConfidence !== null ? Number(report.aiConfidence) : null,
    estimatedRepairCost: Number(report.estimatedRepairCost),
    approvedDeduction: Number(report.approvedDeduction),
  };
}

/**
 * Reads configurable operational damage/deposit settings from SystemSetting with env fallback.
 */
async function getDamagePolicySettings(db = prisma) {
  let minRefundableDepositRupees = env.operations.minRefundableDepositRupees;
  let minorDamageDeductionPolicy = env.operations.minorDamageDeductionPolicy;

  if (db.systemSetting && typeof db.systemSetting.findMany === 'function') {
    const rows = await db.systemSetting.findMany({
      where: {
        key: { in: ['MIN_REFUNDABLE_DEPOSIT_RUPEES', 'MINOR_DAMAGE_DEDUCTION_POLICY'] },
      },
    });
    for (const row of rows) {
      if (row.key === 'MIN_REFUNDABLE_DEPOSIT_RUPEES' && !Number.isNaN(Number(row.value))) {
        minRefundableDepositRupees = Number(row.value);
      }
      if (row.key === 'MINOR_DAMAGE_DEDUCTION_POLICY') {
        minorDamageDeductionPolicy = String(row.value).toUpperCase();
      }
    }
  }

  return { minRefundableDepositRupees, minorDamageDeductionPolicy };
}

/**
 * Lists damage reports for Shopkeeper or Admin review.
 */
async function listDamageReports({ bookingId, status, page = 1, limit = 10 }) {
  const where = {};
  if (bookingId) where.bookingId = bookingId;
  if (status) where.status = status;

  const skip = (page - 1) * limit;
  const [total, rows] = await Promise.all([
    prisma.damageReport.count({ where }),
    prisma.damageReport.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        booking: { select: { id: true, bookingNumber: true, bookingStatus: true } },
        vehicle: { select: { id: true, vehicleName: true, registrationNumber: true } },
      },
    }),
  ]);

  return {
    reports: rows.map(formatDamageReport),
    pagination: {
      page,
      limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / limit),
    },
  };
}

/**
 * Shopkeeper manually approves or rejects a DamageReport.
 * Enforces no-auto-charge on minor/pre-existing damage, deposit balance limits,
 * and duplicate deduction prevention.
 */
async function reviewDamageReport({
  reportId,
  shopkeeperId,
  decision,
  approvedDeduction = 0,
  reason,
}) {
  const report = await prisma.damageReport.findUnique({
    where: { id: reportId },
    include: {
      booking: {
        include: { securityDeposit: true },
      },
    },
  });

  if (!report) {
    throw new AppError('Damage report not found', 404);
  }

  if (report.deductionApplied || report.status === 'APPROVED') {
    throw new AppError('Deduction decision has already been approved for this damage report', 409);
  }

  if (['DISPUTED', 'RESOLVED'].includes(report.status)) {
    throw new AppError(
      `Cannot review report in ${report.status} state; use Admin dispute resolution`,
      400
    );
  }

  if (decision === 'REJECT') {
    const rejected = await prisma.$transaction(async (tx) => {
      const updated = await tx.damageReport.update({
        where: { id: reportId },
        data: {
          status: 'REJECTED',
          approvedDeduction: '0.00',
          deductionApplied: false,
          shopkeeperDecision: reason || 'Rejected after manual inspection',
        },
      });

      await recordFinancialAudit(tx, {
        actorUserId: shopkeeperId,
        actorRole: 'SHOPKEEPER',
        action: 'DAMAGE_REPORT_REJECTED',
        entityType: 'DAMAGE_REPORT',
        entityId: updated.id,
        bookingId: report.bookingId,
        amount: '0.00',
        metadata: { reason: updated.shopkeeperDecision },
      });

      return updated;
    });

    return {
      report: formatDamageReport(rejected),
      securityDeposit: report.booking?.securityDeposit || null,
    };
  }

  // decision === 'APPROVE'
  const deductionPaise = toPaise(approvedDeduction);

  if (!report.isNewDamage && deductionPaise > 0) {
    throw new AppError('Cannot deduct from deposit for pre-existing vehicle damage', 400);
  }

  const { minRefundableDepositRupees, minorDamageDeductionPolicy } = await getDamagePolicySettings(
    prisma
  );

  if (
    report.severity === 'MINOR' &&
    minorDamageDeductionPolicy === 'NO_AUTOMATIC_DEDUCTION' &&
    deductionPaise > 0 &&
    (!reason || reason.trim().length < 5)
  ) {
    throw new AppError(
      'Minor scratches cannot be charged without explicit shopkeeper justification',
      400
    );
  }

  const deposit = report.booking ? report.booking.securityDeposit : null;
  if (deductionPaise > 0) {
    if (!deposit) {
      throw new AppError('No security deposit found for this booking to deduct from', 400);
    }

    if (deposit.depositStatus !== 'HELD') {
      throw new AppError(
        `Cannot apply damage deduction because deposit status is ${deposit.depositStatus}`,
        409
      );
    }

    const originalPaise = toPaise(deposit.originalAmount);
    const alreadyDeductedPaise = toPaise(deposit.deductedAmount || 0);
    const minRefundablePaise = toPaise(minRefundableDepositRupees);
    const maxDeductibleTotalPaise = Math.max(0, originalPaise - minRefundablePaise);
    const remainingAllowedPaise = maxDeductibleTotalPaise - alreadyDeductedPaise;

    if (deductionPaise > remainingAllowedPaise) {
      throw new AppError(
        'Approved deduction exceeds the remaining refundable security deposit balance',
        400
      );
    }
  }

  const result = await prisma.$transaction(async (tx) => {
    const marked = await tx.damageReport.updateMany({
      where: {
        id: reportId,
        deductionApplied: false,
      },
      data: {
        status: 'APPROVED',
        approvedDeduction: paiseToDecimalString(deductionPaise),
        deductionApplied: true,
        shopkeeperDecision: reason || 'Approved after manual shopkeeper review',
      },
    });

    if (marked.count !== 1) {
      throw new AppError('Damage report has already been processed', 409);
    }

    let updatedDeposit = deposit;
    if (deposit && deductionPaise > 0) {
      const newDeductedPaise = toPaise(deposit.deductedAmount || 0) + deductionPaise;
      const newRefundablePaise = toPaise(deposit.originalAmount) - newDeductedPaise;

      updatedDeposit = await tx.securityDeposit.update({
        where: { id: deposit.id },
        data: {
          deductedAmount: paiseToDecimalString(newDeductedPaise),
          refundableAmount: paiseToDecimalString(newRefundablePaise),
        },
      });
    }

    const savedReport = await tx.damageReport.findUnique({ where: { id: reportId } });

    await recordFinancialAudit(tx, {
      actorUserId: shopkeeperId,
      actorRole: 'SHOPKEEPER',
      action: 'DAMAGE_DEDUCTION_APPROVED',
      entityType: 'DAMAGE_REPORT',
      entityId: savedReport.id,
      bookingId: report.bookingId,
      amount: paiseToDecimalString(deductionPaise),
      metadata: {
        reason: savedReport.shopkeeperDecision,
        severity: savedReport.severity,
      },
    });

    return { savedReport, updatedDeposit };
  });

  return {
    report: formatDamageReport(result.savedReport),
    securityDeposit: result.updatedDeposit
      ? {
          id: result.updatedDeposit.id,
          originalAmount: Number(result.updatedDeposit.originalAmount),
          deductedAmount: Number(result.updatedDeposit.deductedAmount),
          refundableAmount: Number(result.updatedDeposit.refundableAmount),
          depositStatus: result.updatedDeposit.depositStatus,
        }
      : null,
  };
}

module.exports = {
  formatDamageReport,
  getDamagePolicySettings,
  listDamageReports,
  reviewDamageReport,
};
