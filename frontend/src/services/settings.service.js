import api from './api';

async function getOperationalSettings() {
  const response = await api.get('/admin/settings/operations');
  return response.data;
}

async function updateOperationalSettings(payload) {
  const response = await api.put('/admin/settings/operations', payload);
  return response.data;
}

export const settingsService = {
  getOperationalSettings,
  updateOperationalSettings,
};

export default settingsService;
