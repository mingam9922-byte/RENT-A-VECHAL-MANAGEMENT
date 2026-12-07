import api from './api';
import bookingService from './booking.service';
import paymentService from './payment.service';
import authService from './auth.service';
import { ROLES } from '../utils/constants';

/**
 * Aggregates real customer dashboard summary metrics from existing backend endpoints.
 * Missing backend dependency: there is no dedicated GET /api/customer/dashboard summary endpoint
 * or GET /api/customer/deposits endpoint, so stats are computed from /bookings/my and /payments/my.
 */
async function getDashboardOverview() {
  const [bookingsRes, paymentsRes] = await Promise.all([
    bookingService.getMyBookings({ page: 1, limit: 100, sortOrder: 'desc' }),
    paymentService.getMyPayments({ page: 1, limit: 100 }).catch(() => null),
  ]);

  const bookings = bookingsRes?.data?.bookings || [];
  const totalBookings = bookingsRes?.data?.pagination?.total ?? bookings.length;
  const payments = paymentsRes?.data?.payments || [];

  const activeRentals = bookings.filter((b) => b.bookingStatus === 'ACTIVE').length;
  const upcomingBookings = bookings.filter(
    (b) => b.bookingStatus === 'CONFIRMED' || b.bookingStatus === 'PENDING_PAYMENT'
  ).length;
  const completedRentals = bookings.filter((b) => b.bookingStatus === 'COMPLETED').length;

  let pendingRefunds = 0;
  payments.forEach((payment) => {
    const hasPendingRefundRecord =
      Array.isArray(payment.refunds) &&
      payment.refunds.some((r) => r.refundStatus === 'INITIATED' || r.refundStatus === 'PROCESSING');
    const isDepositPendingRelease =
      payment.securityDeposit?.depositStatus === 'REFUND_PENDING' ||
      payment.paymentStatus === 'REFUND_PENDING';
    if (hasPendingRefundRecord || isDepositPendingRelease) {
      pendingRefunds += 1;
    }
  });

  return {
    stats: {
      totalBookings,
      activeRentals,
      upcomingBookings,
      completedRentals,
      pendingRefunds,
    },
    recentBookings: bookings.slice(0, 5),
    payments,
  };
}

async function getProfile() {
  return authService.getCurrentUserProfile(ROLES.CUSTOMER);
}

async function getAdminCustomersOverview(params = {}) {
  const [dashRes, reportRes] = await Promise.all([
    api.get('/admin/dashboard/customers', { params }),
    api.get('/admin/reports/customers', { params: { export: 'json' } }).catch(() => null),
  ]);
  return {
    dashboard: dashRes?.data?.data || {},
    reportCustomers: reportRes?.data?.data?.customers || [],
  };
}

export const customerService = {
  getDashboardOverview,
  getProfile,
  getAdminCustomersOverview,
};

export default customerService;
