import api from './api';

function cleanParams(params = {}) {
  const cleaned = {};
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') cleaned[k] = v;
  });
  return cleaned;
}

async function getBookingAnalytics(params = {}) {
  const response = await api.get('/admin/analytics/bookings', { params: cleanParams(params) });
  return response.data;
}

async function getRevenueAnalytics(params = {}) {
  const response = await api.get('/admin/analytics/revenue', { params: cleanParams(params) });
  return response.data;
}

async function getVehicleAnalytics() {
  const response = await api.get('/admin/analytics/vehicles');
  return response.data;
}

async function getCustomerAnalytics(params = {}) {
  const response = await api.get('/admin/analytics/customers', { params: cleanParams(params) });
  return response.data;
}

async function getReport(reportType, params = {}) {
  const response = await api.get(`/admin/reports/${reportType}`, {
    params: cleanParams({ ...params, export: 'json' }),
  });
  return response.data;
}

async function downloadExportedReport(reportType, format, params = {}) {
  const response = await api.get(`/admin/reports/${reportType}`, {
    params: cleanParams({ ...params, export: format }),
    responseType: 'blob',
  });
  const blobUrl = URL.createObjectURL(response.data);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = `${reportType}-report.${format}`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(blobUrl);
}

export const reportService = {
  getBookingAnalytics,
  getRevenueAnalytics,
  getVehicleAnalytics,
  getCustomerAnalytics,
  getReport,
  downloadExportedReport,
};

export default reportService;
