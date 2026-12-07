import api from './api';

async function processVehicleReturn(bookingId, payload) {
  const response = await api.post(`/shopkeeper/bookings/${bookingId}/return`, payload);
  return response.data;
}

async function calculateLatePenalty(bookingId, { actualReturnTime } = {}) {
  const response = await api.post(`/shopkeeper/bookings/${bookingId}/calculate-late-penalty`, {
    ...(actualReturnTime ? { actualReturnTime } : {}),
  });
  return response.data;
}

export const returnService = {
  processVehicleReturn,
  calculateLatePenalty,
};

export default returnService;
