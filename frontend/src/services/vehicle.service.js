import api, { API_BASE_URL } from './api';

export const BACKEND_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, '');

export function resolveVehicleImageUrl(imagePath) {
  if (!imagePath || typeof imagePath !== 'string') return '';
  if (/^https?:\/\//i.test(imagePath) || imagePath.startsWith('data:')) {
    return imagePath;
  }
  const normalizedPath = imagePath.startsWith('/') ? imagePath : `/${imagePath}`;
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

/**
 * Fetches vehicles from GET /api/vehicles with backend-supported filters, search, sorting, and pagination.
 */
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

/**
 * Convenience wrapper returning currently available vehicles via GET /api/vehicles.
 */
async function getAvailableVehicles(params = {}) {
  return getVehicles({
    ...params,
    status: 'AVAILABLE',
  });
}

/**
 * Convenience wrapper forwarding keyword search to GET /api/vehicles?search=...
 */
async function searchVehicles(searchTerm, params = {}) {
  return getVehicles({
    ...params,
    search: searchTerm,
  });
}

/**
 * Fetches full details for a single vehicle from GET /api/vehicles/:id.
 */
async function getVehicleById(vehicleId) {
  const response = await api.get(`/vehicles/${vehicleId}`);
  return response.data;
}

/**
 * Checks date-range availability via GET /api/vehicles/:id/availability when dates are supplied.
 */
async function checkVehicleAvailability(vehicleId, { pickupDateTime, returnDateTime }) {
  const response = await api.get(`/vehicles/${vehicleId}/availability`, {
    params: {
      pickupDateTime,
      returnDateTime,
    },
  });
  return response.data;
}

export const vehicleService = {
  getVehicles,
  getAvailableVehicles,
  searchVehicles,
  getVehicleById,
  checkVehicleAvailability,
  resolveVehicleImageUrl,
};

export default vehicleService;
