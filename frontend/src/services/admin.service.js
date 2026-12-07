import api from './api';

async function getProfile() {
  const response = await api.get('/admin/profile');
  return response.data;
}

async function getDashboardOverview(params = {}) {
  const response = await api.get('/admin/dashboard/overview', { params });
  return response.data;
}

async function getCustomersDashboard(params = {}) {
  const response = await api.get('/admin/dashboard/customers', { params });
  return response.data;
}

async function getVehiclesDashboard() {
  const response = await api.get('/admin/dashboard/vehicles');
  return response.data;
}

async function getBookingsDashboard(params = {}) {
  const response = await api.get('/admin/dashboard/bookings', { params });
  return response.data;
}

async function getFinanceDashboard(params = {}) {
  const response = await api.get('/admin/dashboard/finance', { params });
  return response.data;
}

async function getRecentActivities(params = {}) {
  const response = await api.get('/admin/dashboard/recent-activities', { params });
  return response.data;
}

async function getAdminVehicles(params = {}) {
  const response = await api.get('/admin/vehicles', { params });
  return response.data;
}

async function getAdminVehicleById(id) {
  const response = await api.get(`/admin/vehicles/${id}`);
  return response.data;
}

async function getAdminBookings(params = {}) {
  const cleaned = {};
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') cleaned[k] = v;
  });
  const response = await api.get('/admin/bookings', { params: cleaned });
  return response.data;
}

async function getAdminHandovers(params = {}) {
  const response = await api.get('/admin/handovers', { params });
  return response.data;
}

async function getAdminVehicleReturns(params = {}) {
  const response = await api.get('/admin/vehicle-returns', { params });
  return response.data;
}

async function getAdminDeposits(params = {}) {
  const cleaned = {};
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') cleaned[k] = v;
  });
  const response = await api.get('/admin/deposits', { params: cleaned });
  return response.data;
}

async function getAdminLatePenalties(params = {}) {
  const cleaned = {};
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') cleaned[k] = v;
  });
  const response = await api.get('/admin/late-penalties', { params: cleaned });
  return response.data;
}

async function waiveLatePenalty(penaltyId, { reason }) {
  const response = await api.post(`/admin/late-penalties/${penaltyId}/waive`, { reason });
  return response.data;
}

async function updateShopLocation(payload) {
  const response = await api.patch('/admin/shop/location', payload);
  return response.data;
}

export const adminService = {
  getProfile,
  getDashboardOverview,
  getCustomersDashboard,
  getVehiclesDashboard,
  getBookingsDashboard,
  getFinanceDashboard,
  getRecentActivities,
  getAdminVehicles,
  getAdminVehicleById,
  getAdminBookings,
  getAdminHandovers,
  getAdminVehicleReturns,
  getAdminDeposits,
  getAdminLatePenalties,
  waiveLatePenalty,
  updateShopLocation,
};

export default adminService;
