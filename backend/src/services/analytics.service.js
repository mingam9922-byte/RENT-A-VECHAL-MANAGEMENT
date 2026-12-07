const env = require('../config/environment');
const { prisma } = require('../config/database');
const AppError = require('../utils/appError');
const {
  formatUtcToShopLocal,
  getShopDateUtcRange,
  parseApiDateTimeToUtc,
} = require('../utils/datetime');
const { toPaise, paiseToRupees } = require('./payment-calculation.service');

/**
 * Resolves preset or custom date range in the shop's local timezone (Asia/Kolkata) into UTC Date bounds.
 *
 * @param {{ preset?: string, startDate?: string, endDate?: string }} [params]
 * @returns {{ startUtc?: Date, endUtc?: Date, preset: string }}
 */
function resolveReportDateRange({ preset, startDate, endDate } = {}) {
  const now = new Date();
  const localTodayStr = (formatUtcToShopLocal(now) || now.toISOString()).slice(0, 10);

  if (!preset && !startDate && !endDate) {
    return { preset: 'all_time' };
  }

  const normalizedPreset = (preset || 'custom').toLowerCase();

  if (normalizedPreset === 'today') {
    const range = getShopDateUtcRange(localTodayStr);
    return { preset: 'today', startUtc: range.startUtc, endUtc: range.endUtc };
  }

  if (normalizedPreset === 'yesterday') {
    const todayRange = getShopDateUtcRange(localTodayStr);
    const yestDate = new Date(todayRange.startUtc.getTime() - 24 * 60 * 60 * 1000);
    const yestStr = (formatUtcToShopLocal(yestDate) || yestDate.toISOString()).slice(0, 10);
    const range = getShopDateUtcRange(yestStr);
    return { preset: 'yesterday', startUtc: range.startUtc, endUtc: range.endUtc };
  }

  if (normalizedPreset === 'last_7_days') {
    const todayRange = getShopDateUtcRange(localTodayStr);
    const startUtc = new Date(todayRange.startUtc.getTime() - 6 * 24 * 60 * 60 * 1000);
    return { preset: 'last_7_days', startUtc, endUtc: todayRange.endUtc };
  }

  if (normalizedPreset === 'last_30_days') {
    const todayRange = getShopDateUtcRange(localTodayStr);
    const startUtc = new Date(todayRange.startUtc.getTime() - 29 * 24 * 60 * 60 * 1000);
    return { preset: 'last_30_days', startUtc, endUtc: todayRange.endUtc };
  }

  if (normalizedPreset === 'this_month') {
    const monthStartStr = `${localTodayStr.slice(0, 7)}-01`;
    const startRange = getShopDateUtcRange(monthStartStr);
    const todayRange = getShopDateUtcRange(localTodayStr);
    return { preset: 'this_month', startUtc: startRange.startUtc, endUtc: todayRange.endUtc };
  }

  // Custom date range
  let startUtc;
  let endUtc;
  if (startDate) {
    const range = getShopDateUtcRange(startDate);
    startUtc = range ? range.startUtc : parseApiDateTimeToUtc(startDate);
    if (!startUtc) throw new AppError('Invalid startDate format', 400);
  }
  if (endDate) {
    const range = getShopDateUtcRange(endDate);
    endUtc = range ? range.endUtc : parseApiDateTimeToUtc(endDate);
    if (!endUtc) throw new AppError('Invalid endDate format', 400);
  }
  if (startUtc && endUtc && startUtc > endUtc) {
    throw new AppError('startDate cannot be later than endDate', 400);
  }

  return { preset: 'custom', startUtc, endUtc };
}

function buildCreatedAtFilter({ startUtc, endUtc }) {
  if (!startUtc && !endUtc) return undefined;
  const filter = {};
  if (startUtc) filter.gte = startUtc;
  if (endUtc) filter.lte = endUtc;
  return filter;
}

function sumPaise(records, field) {
  let total = 0;
  for (const row of records) {
    if (row[field] !== null && row[field] !== undefined) {
      total += toPaise(row[field]);
    }
  }
  return total;
}

/**
 * Aggregates customer analytics.
 */
async function getCustomerAnalytics({ startUtc, endUtc } = {}) {
  const createdFilter = buildCreatedAtFilter({ startUtc, endUtc });
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const [totalCustomers, verifiedCustomers, activeCustomers, blockedCustomers, newRegistrations] =
    await Promise.all([
      prisma.user.count({ where: { role: 'CUSTOMER' } }),
      prisma.user.count({ where: { role: 'CUSTOMER', isEmailVerified: true } }),
      prisma.user.count({ where: { role: 'CUSTOMER', isActive: true } }),
      prisma.user.count({ where: { role: 'CUSTOMER', isActive: false } }),
      prisma.user.count({
        where: {
          role: 'CUSTOMER',
          createdAt: createdFilter || { gte: thirtyDaysAgo },
        },
      }),
    ]);

  return {
    totalCustomers,
    verifiedCustomers,
    activeCustomers,
    blockedCustomers,
    newRegistrations,
  };
}

/**
 * Aggregates single-shop fleet & utilization analytics.
 */
async function getVehicleAnalytics() {
  const now = new Date();

  const [
    totalVehicles,
    availableVehicles,
    rentedVehicles,
    maintenanceVehicles,
    unavailableVehicles,
    reservedBookings,
  ] = await Promise.all([
    prisma.vehicle.count({ where: { isDeleted: false } }),
    prisma.vehicle.count({ where: { isDeleted: false, status: 'AVAILABLE' } }),
    prisma.vehicle.count({ where: { isDeleted: false, status: 'RENTED' } }),
    prisma.vehicle.count({ where: { isDeleted: false, status: 'MAINTENANCE' } }),
    prisma.vehicle.count({ where: { isDeleted: false, status: 'INACTIVE' } }),
    prisma.booking.findMany({
      where: {
        OR: [
          { bookingStatus: 'CONFIRMED' },
          {
            bookingStatus: 'PENDING_PAYMENT',
            OR: [{ reservationExpiresAt: null }, { reservationExpiresAt: { gt: now } }],
          },
        ],
      },
      select: { vehicleId: true },
    }),
  ]);

  const reservedVehicles = new Set(reservedBookings.map((b) => b.vehicleId)).size;
  const activeFleetCount = Math.min(totalVehicles, rentedVehicles + reservedVehicles);
  const utilizationPercentage =
    totalVehicles > 0 ? Number(((activeFleetCount / totalVehicles) * 100).toFixed(2)) : 0;

  return {
    totalVehicles,
    availableVehicles,
    reservedVehicles,
    rentedVehicles,
    maintenanceVehicles,
    unavailableVehicles,
    utilizationPercentage,
  };
}

/**
 * Aggregates booking status and schedule analytics.
 */
async function getBookingAnalytics({ startUtc, endUtc } = {}) {
  const now = new Date();
  const createdAt = buildCreatedAtFilter({ startUtc, endUtc });
  const baseWhere = createdAt ? { createdAt } : {};

  const localTodayStr = (formatUtcToShopLocal(now) || now.toISOString()).slice(0, 10);
  const todayRange = getShopDateUtcRange(localTodayStr);

  const [
    totalBookings,
    pendingBookings,
    confirmedBookings,
    activeBookings,
    completedBookings,
    cancelledBookings,
    expiredBookings,
    todaysBookings,
    upcomingBookings,
  ] = await Promise.all([
    prisma.booking.count({ where: baseWhere }),
    prisma.booking.count({ where: { ...baseWhere, bookingStatus: 'PENDING_PAYMENT' } }),
    prisma.booking.count({ where: { ...baseWhere, bookingStatus: 'CONFIRMED' } }),
    prisma.booking.count({ where: { ...baseWhere, bookingStatus: 'ACTIVE' } }),
    prisma.booking.count({ where: { ...baseWhere, bookingStatus: 'COMPLETED' } }),
    prisma.booking.count({ where: { ...baseWhere, bookingStatus: 'CANCELLED' } }),
    prisma.booking.count({ where: { ...baseWhere, bookingStatus: 'EXPIRED' } }),
    prisma.booking.count({
      where: {
        createdAt: { gte: todayRange.startUtc, lte: todayRange.endUtc },
      },
    }),
    prisma.booking.count({
      where: {
        bookingStatus: { in: ['PENDING_PAYMENT', 'CONFIRMED'] },
        pickupDateTime: { gt: now },
      },
    }),
  ]);

  return {
    totalBookings,
    pendingBookings,
    confirmedBookings,
    activeBookings,
    completedBookings,
    cancelledBookings,
    expiredBookings,
    todaysBookings,
    upcomingBookings,
  };
}

/**
 * Aggregates financial metrics strictly separating collected rental revenue, GST,
 * refundable security deposits (liability), refunds, approved damage deductions, and late penalties.
 */
async function getFinancialAnalytics({ startUtc, endUtc } = {}) {
  const createdAt = buildCreatedAtFilter({ startUtc, endUtc });
  const dateWhere = createdAt ? { createdAt } : {};

  const paidStatuses = ['SUCCESS', 'REFUND_PENDING', 'PARTIALLY_REFUNDED', 'REFUNDED'];

  const [paidPayments, pendingPaymentsList, deposits, refunds, damageReports, penalties] =
    await Promise.all([
      prisma.payment.findMany({
        where: { ...dateWhere, paymentStatus: { in: paidStatuses } },
        select: { rentalAmount: true, gstAmount: true, depositAmount: true, totalAmount: true },
      }),
      prisma.payment.findMany({
        where: { ...dateWhere, paymentStatus: { in: ['CREATED', 'PENDING'] } },
        select: { totalAmount: true },
      }),
      prisma.securityDeposit.findMany({
        where: dateWhere,
        select: { originalAmount: true, deductedAmount: true, refundableAmount: true, depositStatus: true },
      }),
      prisma.refund.findMany({
        where: dateWhere,
        select: {
          rentalRefundAmount: true,
          gstAdjustmentAmount: true,
          depositRefundAmount: true,
          totalRefundAmount: true,
          refundStatus: true,
        },
      }),
      prisma.damageReport.findMany({
        where: { ...dateWhere, deductionApplied: true },
        select: { approvedDeduction: true },
      }),
      prisma.latePenalty.findMany({
        where: dateWhere,
        select: { finalPenalty: true, status: true },
      }),
    ]);

  const totalRentalBasePaise = sumPaise(paidPayments, 'rentalAmount');
  const totalGstCollectedPaise = sumPaise(paidPayments, 'gstAmount');
  const totalCollectedRentalPaise = totalRentalBasePaise + totalGstCollectedPaise;

  const successRefunds = refunds.filter((r) => r.refundStatus === 'SUCCESS');
  const pendingRefundRows = refunds.filter((r) =>
    ['INITIATED', 'PROCESSING'].includes(r.refundStatus)
  );

  const totalRefundedRentalPaise = sumPaise(successRefunds, 'rentalRefundAmount');
  const totalRefundedGstPaise = sumPaise(successRefunds, 'gstAdjustmentAmount');
  const totalRefundedDepositPaise = sumPaise(successRefunds, 'depositRefundAmount');
  const successfulRefundsPaise = sumPaise(successRefunds, 'totalRefundAmount');
  const pendingRefundsPaise = sumPaise(pendingRefundRows, 'totalRefundAmount');

  const netRentalReceiptsPaise = Math.max(0, totalRentalBasePaise - totalRefundedRentalPaise);

  const depositsCollectedPaise = sumPaise(deposits, 'originalAmount');
  const depositsHeldRows = deposits.filter((d) =>
    ['HELD', 'REFUND_PENDING'].includes(d.depositStatus)
  );
  const securityDepositsHeldPaise = sumPaise(depositsHeldRows, 'refundableAmount');

  const approvedDamageDeductionsPaise = sumPaise(damageReports, 'approvedDeduction');

  const paidPenalties = penalties.filter((p) => p.status === 'PAID');
  const unpaidPenalties = penalties.filter((p) =>
    ['CALCULATED', 'PENDING_PAYMENT', 'DISPUTED'].includes(p.status)
  );
  const latePenaltiesCollectedPaise = sumPaise(paidPenalties, 'finalPenalty');
  const latePenaltiesPendingPaise = sumPaise(unpaidPenalties, 'finalPenalty');
  const pendingPaymentsPaise = sumPaise(pendingPaymentsList, 'totalAmount');

  return {
    currency: env.payment.currency,
    totalRentalBaseAmount: paiseToRupees(totalRentalBasePaise),
    totalGstCollected: paiseToRupees(totalGstCollectedPaise),
    totalCollectedRentalAmount: paiseToRupees(totalCollectedRentalPaise),
    totalRefundedRentalAmount: paiseToRupees(totalRefundedRentalPaise),
    totalRefundedGstAdjustment: paiseToRupees(totalRefundedGstPaise),
    netRentalReceipts: paiseToRupees(netRentalReceiptsPaise),
    securityDepositsCollected: paiseToRupees(depositsCollectedPaise),
    securityDepositsHeld: paiseToRupees(securityDepositsHeldPaise),
    securityDepositsRefunded: paiseToRupees(totalRefundedDepositPaise),
    outstandingSecurityDepositLiabilities: paiseToRupees(securityDepositsHeldPaise),
    approvedDamageDeductions: paiseToRupees(approvedDamageDeductionsPaise),
    latePenaltiesCollected: paiseToRupees(latePenaltiesCollectedPaise),
    latePenaltiesPending: paiseToRupees(latePenaltiesPendingPaise),
    pendingPayments: paiseToRupees(pendingPaymentsPaise),
    pendingRefunds: paiseToRupees(pendingRefundsPaise),
    successfulRefunds: paiseToRupees(successfulRefundsPaise),
  };
}

module.exports = {
  resolveReportDateRange,
  getCustomerAnalytics,
  getVehicleAnalytics,
  getBookingAnalytics,
  getFinancialAnalytics,
};
