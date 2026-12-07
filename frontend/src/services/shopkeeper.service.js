import api from './api';
import bookingService from './booking.service';
import vehicleService from './vehicle.service';
import { getTodayShopDateString } from '../utils/formatters';

/**
 * Fetches authenticated shopkeeper's profile via GET /api/shopkeeper/profile.
 */
async function getProfile() {
  const response = await api.get('/shopkeeper/profile');
  return response.data;
}

/**
 * Aggregates live shopkeeper operational dashboard statistics from real backend endpoints.
 * Missing backend dependency: no dedicated GET /api/shopkeeper/dashboard summary endpoint exists.
 */
async function getDashboardOverview() {
  const todayStr = getTodayShopDateString();

  const [vehiclesRes, bookingsRes, damageReportsRes] = await Promise.all([
    vehicleService.getShopkeeperVehicles({ page: 1, limit: 100 }),
    bookingService.getShopkeeperBookings({ page: 1, limit: 100, sortOrder: 'desc' }),
    api.get('/shopkeeper/damage-reports', { params: { page: 1, limit: 50 } }).catch(() => null),
  ]);

  const vehicles = vehiclesRes?.data?.vehicles || [];
  const bookings = bookingsRes?.data?.bookings || [];
  const reports = damageReportsRes?.data?.data?.reports || [];

  const availableVehicles = vehicles.filter((v) => v.status === 'AVAILABLE').length;
  const rentedVehicles = vehicles.filter((v) => v.status === 'RENTED').length;
  const maintenanceVehicles = vehicles.filter((v) => v.status === 'MAINTENANCE').length;

  const activeBookings = bookings.filter((b) => b.bookingStatus === 'ACTIVE');
  const upcomingConfirmedBookings = bookings.filter((b) => b.bookingStatus === 'CONFIRMED');
  const reservedVehicleIds = new Set(
    bookings
      .filter((b) => b.bookingStatus === 'CONFIRMED' || b.bookingStatus === 'PENDING_PAYMENT')
      .map((b) => b.vehicleId)
  );

  const todaysPickups = bookings.filter((b) => {
    const pickupDate = (b.pickupDateTimeLocal || b.pickupDateTime || '').slice(0, 10);
    return (
      pickupDate === todayStr &&
      (b.bookingStatus === 'CONFIRMED' || b.bookingStatus === 'PENDING_PAYMENT')
    );
  });

  const todaysReturns = bookings.filter((b) => {
    const returnDate = (b.returnDateTimeLocal || b.returnDateTime || '').slice(0, 10);
    return returnDate === todayStr && b.bookingStatus === 'ACTIVE';
  });

  const pendingReturnInspections =
    activeBookings.filter((b) => new Date(b.returnDateTime).getTime() <= Date.now()).length +
    reports.filter((r) => r.status === 'PENDING_SHOPKEEPER_REVIEW' || r.status === 'DETECTED').length;

  return {
    stats: {
      totalVehicles: vehiclesRes?.data?.pagination?.total ?? vehicles.length,
      availableVehicles,
      reservedVehicles: reservedVehicleIds.size,
      rentedVehicles,
      maintenanceVehicles,
      todaysPickupsCount: todaysPickups.length,
      todaysReturnsCount: todaysReturns.length,
      pendingReturnInspections,
    },
    todaysPickups: todaysPickups.slice(0, 5),
    todaysReturns: todaysReturns.slice(0, 5),
    recentBookings: bookings.slice(0, 6),
    pendingDamageReports: reports.filter(
      (r) => r.status === 'PENDING_SHOPKEEPER_REVIEW' || r.status === 'DETECTED'
    ),
  };
}

async function getAdminShopkeeperProfile() {
  const response = await api.get('/admin/shopkeeper/profile');
  return response.data;
}

async function getAdminShopkeeperActivity(params = {}) {
  const response = await api.get('/admin/shopkeeper/activity', { params });
  return response.data;
}

async function getAdminShopkeeperPerformance() {
  const response = await api.get('/admin/shopkeeper/performance');
  return response.data;
}

export const shopkeeperService = {
  getProfile,
  getDashboardOverview,
  getAdminShopkeeperProfile,
  getAdminShopkeeperActivity,
  getAdminShopkeeperPerformance,
};

export default shopkeeperService;
