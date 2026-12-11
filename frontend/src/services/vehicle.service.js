import api, { API_BASE_URL } from './api';

export const BACKEND_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, '');

export function resolveVehicleImageUrl(imagePath) {
  if (!imagePath || typeof imagePath !== 'string') return '';
  const trimmed = imagePath.trim();
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('data:')) {
    return trimmed;
  }
  const normalizedPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  // Frontend public static assets (e.g. /images/vehicles/...) resolve on the frontend origin.
  if (normalizedPath.startsWith('/images/')) {
    return normalizedPath;
  }
  return `${BACKEND_ORIGIN}${normalizedPath}`;
}

function cleanQueryParams(params = {}) {
  const cleaned = {};
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      cleaned[key] = value;
    }
  });
  return cleaned;
}

async function getVehicles(params = {}) {
  const response = await api.get('/vehicles', {
    params: cleanQueryParams({
      page: params.page,
      limit: params.limit,
      search: params.search,
      vehicleType: params.vehicleType,
      fuelType: params.fuelType,
      status: params.status,
      minPrice: params.minPrice,
      maxPrice: params.maxPrice,
      sortBy: params.sortBy,
      sortOrder: params.sortOrder,
    }),
  });
  return response.data;
}

async function getAvailableVehicles(params = {}) {
  return getVehicles({ ...params, status: 'AVAILABLE' });
}

async function searchVehicles(searchTerm, params = {}) {
  return getVehicles({ ...params, search: searchTerm });
}

async function getVehicleById(vehicleId) {
  const response = await api.get(`/vehicles/${vehicleId}`);
  return response.data;
}

async function checkVehicleAvailability(vehicleId, { pickupDateTime, returnDateTime }) {
  const response = await api.get(`/vehicles/${vehicleId}/availability`, {
    params: { pickupDateTime, returnDateTime },
  });
  return response.data;
}

// --- Shopkeeper Fleet Management Endpoints ---

async function getShopkeeperVehicles(params = {}) {
  const response = await api.get('/shopkeeper/vehicles', {
    params: cleanQueryParams({
      page: params.page,
      limit: params.limit,
      search: params.search,
      vehicleType: params.vehicleType,
      fuelType: params.fuelType,
      status: params.status,
      minPrice: params.minPrice,
      maxPrice: params.maxPrice,
      sortBy: params.sortBy,
      sortOrder: params.sortOrder,
    }),
  });
  return response.data;
}

async function getShopkeeperVehicleById(vehicleId) {
  const response = await api.get(`/shopkeeper/vehicles/${vehicleId}`);
  return response.data;
}

function buildVehicleFormData(payload, imageFiles = []) {
  const formData = new FormData();
  Object.entries(payload).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      formData.append(key, String(value));
    }
  });
  if (Array.isArray(imageFiles)) {
    imageFiles.forEach((file) => {
      formData.append('images', file);
    });
  }
  return formData;
}

async function createVehicle(payload, imageFiles = []) {
  const formData = buildVehicleFormData(payload, imageFiles);
  const response = await api.post('/shopkeeper/vehicles', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
}

async function updateVehicle(vehicleId, payload, imageFiles = []) {
  const formData = buildVehicleFormData(payload, imageFiles);
  const response = await api.put(`/shopkeeper/vehicles/${vehicleId}`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
}

async function uploadVehicleImages(vehicleId, imageFiles = []) {
  const formData = new FormData();
  imageFiles.forEach((file) => {
    formData.append('images', file);
  });
  const response = await api.post(`/shopkeeper/vehicles/${vehicleId}/images`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
}

async function updateVehicleStatus(vehicleId, status) {
  const response = await api.patch(`/shopkeeper/vehicles/${vehicleId}/status`, { status });
  return response.data;
}

async function deleteVehicle(vehicleId) {
  const response = await api.delete(`/shopkeeper/vehicles/${vehicleId}`);
  return response.data;
}

async function updateVehicleMaintenance(vehicleId, payload) {
  const response = await api.patch(`/shopkeeper/vehicles/${vehicleId}/maintenance`, payload);
  return response.data;
}

async function getVehicleMaintenanceHistory(vehicleId) {
  const response = await api.get(`/shopkeeper/vehicles/${vehicleId}/maintenance`);
  return response.data;
}

export const vehicleService = {
  getVehicles,
  getAvailableVehicles,
  searchVehicles,
  getVehicleById,
  checkVehicleAvailability,
  resolveVehicleImageUrl,
  getShopkeeperVehicles,
  getShopkeeperVehicleById,
  createVehicle,
  updateVehicle,
  uploadVehicleImages,
  updateVehicleStatus,
  deleteVehicle,
  updateVehicleMaintenance,
  getVehicleMaintenanceHistory,
};

export default vehicleService;
