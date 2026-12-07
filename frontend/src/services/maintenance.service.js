import api from './api';

async function listAdminMaintenance(params = {}) {
  const cleaned = {};
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') cleaned[k] = v;
  });
  const response = await api.get('/admin/maintenance', { params: cleaned });
  return response.data;
}

async function getMaintenanceByVehicle(vehicleId) {
  const response = await api.get(`/admin/maintenance/vehicle/${vehicleId}`);
  return response.data;
}

async function createMaintenance(payload) {
  const response = await api.post('/admin/maintenance', payload);
  return response.data;
}

async function updateMaintenance(maintenanceId, payload) {
  const response = await api.patch(`/admin/maintenance/${maintenanceId}`, payload);
  return response.data;
}

export const maintenanceService = {
  listAdminMaintenance,
  getMaintenanceByVehicle,
  createMaintenance,
  updateMaintenance,
};

export default maintenanceService;
