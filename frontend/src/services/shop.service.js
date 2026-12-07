import api from './api';

/**
 * Fetches the single rental shop's location from GET /api/shop/location.
 */
async function getShopLocation() {
  const response = await api.get('/shop/location');
  return response.data;
}

export const shopService = {
  getShopLocation,
};

export default shopService;
