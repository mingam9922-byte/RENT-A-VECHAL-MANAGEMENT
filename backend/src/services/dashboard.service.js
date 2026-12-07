const { prisma } = require('../config/database');
const AppError = require('../utils/appError');
const analyticsService = require('./analytics.service');
const { formatComplaint } = require('./complaint.service');

/**
 * Returns complete Admin dashboard overview combining customer, vehicle, booking,
 * financial analytics, and open support/maintenance alerts.
 */
async function getDashboardOverview(dateParams = {}) {
  const dateRange = analyticsService.resolveReportDateRange(dateParams);

  const [customers, vehicles, bookings, finance, openComplaints] = await Promise.all([
    analyticsService.getCustomerAnalytics(dateRange),
    analyticsService.getVehicleAnalytics(),
    analyticsService.getBookingAnalytics(dateRange),
    analyticsService.getFinancialAnalytics(dateRange),
    prisma.complaint.count({
      where: { complaintStatus: { in: ['OPEN', 'UNDER_REVIEW', 'WAITING_FOR_CUSTOMER'] } },
    }),
  ]);

  return {
    dateFilter: {
      preset: dateRange.preset,
      startDate: dateRange.startUtc || null,
      endDate: dateRange.endUtc || null,
    },
    customers,
    vehicles,
    bookings,
    finance,
    support: {
      openComplaints,
    },
  };
}

/**
 * Returns customer dashboard metrics plus recent customer booking activity summary.
 */
async function getCustomerDashboard(dateParams = {}) {
  const dateRange = analyticsService.resolveReportDateRange(dateParams);
  const [summary, recentCustomers] = await Promise.all([
    analyticsService.getCustomerAnalytics(dateRange),
    prisma.user.findMany({
      where: { role: 'CUSTOMER' },
      take: 10,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        fullName: true,
        email: true,
        isEmailVerified: true,
        isActive: true,
        createdAt: true,
        _count: { select: { bookings: true } },
      },
    }),
  ]);

  return {
    summary,
    recentCustomers: recentCustomers.map((c) => ({
      id: c.id,
      fullName: c.fullName,
      email: c.email,
      isEmailVerified: c.isEmailVerified,
      isActive: c.isActive,
      createdAt: c.createdAt,
      totalBookings: c._count ? c._count.bookings : 0,
    })),
  };
}

/**
 * Returns paginated recent admin activities from AdminAuditLog.
 */
async function getRecentActivities({ page = 1, limit = 15 } = {}) {
  const skip = (page - 1) * limit;
  const [total, rows] = await Promise.all([
    prisma.adminAuditLog.count(),
    prisma.adminAuditLog.findMany({
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { id: true, fullName: true, role: true } },
      },
    }),
  ]);

  return {
    activities: rows,
    pagination: {
      page,
      limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / limit),
    },
  };
}

/**
 * Single-shop Shopkeeper profile view for Admin.
 */
async function getShopkeeperProfile() {
  const shopkeeper = await prisma.user.findFirst({
    where: { role: 'SHOPKEEPER' },
    orderBy: { id: 'asc' },
    select: {
      id: true,
      fullName: true,
      email: true,
      phone: true,
      role: true,
      isEmailVerified: true,
      isActive: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  if (!shopkeeper) {
    throw new AppError('No shopkeeper account configured for this rental shop', 404);
  }

  return { shopkeeper };
}

/**
 * Shopkeeper activity feed (handovers, completed returns, damage inspections, and complaints).
 */
async function getShopkeeperActivity({ page = 1, limit = 10 } = {}) {
  const shopkeeper = await prisma.user.findFirst({
    where: { role: 'SHOPKEEPER' },
    orderBy: { id: 'asc' },
    select: { id: true, fullName: true },
  });

  if (!shopkeeper) {
    throw new AppError('No shopkeeper account configured for this rental shop', 404);
  }

  const skip = (page - 1) * limit;
  const [handovers, inspections, complaints] = await Promise.all([
    prisma.vehicleHandover.findMany({
      where: { shopkeeperId: shopkeeper.id },
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        booking: { select: { id: true, bookingNumber: true, bookingStatus: true } },
        vehicle: { select: { id: true, vehicleName: true, registrationNumber: true } },
      },
    }),
    prisma.damageInspection.findMany({
      where: { shopkeeperId: shopkeeper.id },
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        booking: { select: { id: true, bookingNumber: true } },
        vehicle: { select: { id: true, vehicleName: true, registrationNumber: true } },
      },
    }),
    prisma.complaint.findMany({
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        booking: { select: { id: true, bookingNumber: true } },
      },
    }),
  ]);

  return {
    shopkeeper,
    handovers,
    damageInspections: inspections,
    recentComplaints: complaints.map(formatComplaint),
  };
}

/**
 * Single-shop Shopkeeper operational performance metrics.
 */
async function getShopkeeperPerformance() {
  const shopkeeper = await prisma.user.findFirst({
    where: { role: 'SHOPKEEPER' },
    orderBy: { id: 'asc' },
    select: { id: true, fullName: true, email: true, isActive: true },
  });

  if (!shopkeeper) {
    throw new AppError('No shopkeeper account configured for this rental shop', 404);
  }

  const [
    totalPickupsProcessed,
    totalReturnsCompleted,
    totalInspectionsConducted,
    approvedDamageReports,
    rejectedDamageReports,
    shopkeeperComplaintsCount,
  ] = await Promise.all([
    prisma.vehicleHandover.count({ where: { shopkeeperId: shopkeeper.id, pickupApproved: true } }),
    prisma.vehicleHandover.count({ where: { shopkeeperId: shopkeeper.id, returnApproved: true } }),
    prisma.damageInspection.count({ where: { shopkeeperId: shopkeeper.id } }),
    prisma.damageReport.count({ where: { status: { in: ['APPROVED', 'RESOLVED'] } } }),
    prisma.damageReport.count({ where: { status: 'REJECTED' } }),
    prisma.complaint.count({ where: { complaintCategory: 'SHOPKEEPER_BEHAVIOUR' } }),
  ]);

  return {
    shopkeeper,
    metrics: {
      totalPickupsProcessed,
      totalReturnsCompleted,
      totalInspectionsConducted,
      approvedDamageReports,
      rejectedDamageReports,
      shopkeeperComplaintsCount,
    },
  };
}

/**
 * Admin Support Dashboard summary using existing Step 7 Complaint model.
 */
async function getSupportDashboard() {
  const [
    totalComplaints,
    openCount,
    underReviewCount,
    waitingForCustomerCount,
    resolvedCount,
    rejectedCount,
    closedCount,
    recentComplaints,
  ] = await Promise.all([
    prisma.complaint.count(),
    prisma.complaint.count({ where: { complaintStatus: 'OPEN' } }),
    prisma.complaint.count({ where: { complaintStatus: 'UNDER_REVIEW' } }),
    prisma.complaint.count({ where: { complaintStatus: 'WAITING_FOR_CUSTOMER' } }),
    prisma.complaint.count({ where: { complaintStatus: 'RESOLVED' } }),
    prisma.complaint.count({ where: { complaintStatus: 'REJECTED' } }),
    prisma.complaint.count({ where: { complaintStatus: 'CLOSED' } }),
    prisma.complaint.findMany({
      take: 10,
      orderBy: { createdAt: 'desc' },
      include: {
        customer: { select: { id: true, fullName: true } },
        booking: { select: { id: true, bookingNumber: true } },
      },
    }),
  ]);

  return {
    summary: {
      totalComplaints,
      open: openCount,
      underReview: underReviewCount,
      waitingForCustomer: waitingForCustomerCount,
      resolved: resolvedCount,
      rejected: rejectedCount,
      closed: closedCount,
    },
    recentComplaints: recentComplaints.map(formatComplaint),
  };
}

module.exports = {
  getDashboardOverview,
  getCustomerDashboard,
  getRecentActivities,
  getShopkeeperProfile,
  getShopkeeperActivity,
  getShopkeeperPerformance,
  getSupportDashboard,
};
