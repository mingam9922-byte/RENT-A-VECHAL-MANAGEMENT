import api from './api';

async function checkVehicleAvailability(vehicleId, { pickupDateTime, returnDateTime }) {
  const response = await api.get(`/vehicles/${vehicleId}/availability`, {
    params: { pickupDateTime, returnDateTime },
  });
  return response.data;
}

async function createBooking({ vehicleId, pickupDateTime, returnDateTime }) {
  const response = await api.post('/bookings', {
    vehicleId: Number(vehicleId),
    pickupDateTime,
    returnDateTime,
  });
  return response.data;
}

async function getMyBookings(params = {}) {
  const cleaned = {};
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      cleaned[key] = value;
    }
  });
  const response = await api.get('/bookings/my', { params: cleaned });
  return response.data;
}

async function getShopkeeperBookings(params = {}) {
  const cleaned = {};
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      cleaned[key] = value;
    }
  });
  const response = await api.get('/shopkeeper/bookings', { params: cleaned });
  return response.data;
}

async function getBookingById(bookingId) {
  const response = await api.get(`/bookings/${bookingId}`);
  return response.data;
}

async function requestBookingExtension(bookingId, { requestedReturnDateTime }) {
  const response = await api.post(`/bookings/${bookingId}/extend`, {
    requestedReturnDateTime,
  });
  return response.data;
}

async function cancelBooking(bookingId, { reason } = {}) {
  const response = await api.post(`/bookings/${bookingId}/cancel`, {
    ...(reason ? { reason } : {}),
  });
  return response.data;
}

async function generateBookingQr(bookingId) {
  const response = await api.post(`/bookings/${bookingId}/generate-qr`);
  return response.data;
}

async function getBookingQrStatus(bookingId) {
  const response = await api.get(`/bookings/${bookingId}/qr`);
  return response.data;
}

async function getCustomerHandover(bookingId) {
  const response = await api.get(`/customer/bookings/${bookingId}/handover`);
  return response.data;
}

async function getCustomerReturnStatus(bookingId) {
  const response = await api.get(`/customer/bookings/${bookingId}/return-status`);
  return response.data;
}

async function getCustomerLatePenalty(bookingId) {
  const response = await api.get(`/customer/bookings/${bookingId}/late-penalty`);
  return response.data;
}

export const bookingService = {
  checkVehicleAvailability,
  createBooking,
  getMyBookings,
  getShopkeeperBookings,
  getBookingById,
  requestBookingExtension,
  cancelBooking,
  generateBookingQr,
  getBookingQrStatus,
  getCustomerHandover,
  getCustomerReturnStatus,
  getCustomerLatePenalty,
};

export default bookingService;
