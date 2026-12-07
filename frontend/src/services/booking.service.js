import api from './api';

/**
 * Checks vehicle availability for a specific pickup/return window via GET /api/vehicles/:id/availability.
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

/**
 * Creates a PENDING_PAYMENT booking reservation via POST /api/bookings.
 * Final price and concurrency lock validation occur strictly on the backend.
 */
async function createBooking({ vehicleId, pickupDateTime, returnDateTime }) {
  const response = await api.post('/bookings', {
    vehicleId: Number(vehicleId),
    pickupDateTime,
    returnDateTime,
  });
  return response.data;
}

/**
 * Fetches authenticated customer's bookings from GET /api/bookings/my.
 */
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

/**
 * Fetches single booking details from GET /api/bookings/:id.
 */
async function getBookingById(bookingId) {
  const response = await api.get(`/bookings/${bookingId}`);
  return response.data;
}

/**
 * Requests a return-time extension for an ACTIVE booking via POST /api/bookings/:id/extend.
 */
async function requestBookingExtension(bookingId, { requestedReturnDateTime }) {
  const response = await api.post(`/bookings/${bookingId}/extend`, {
    requestedReturnDateTime,
  });
  return response.data;
}

/**
 * Cancels an eligible pre-pickup booking via POST /api/bookings/:id/cancel.
 */
async function cancelBooking(bookingId, { reason } = {}) {
  const response = await api.post(`/bookings/${bookingId}/cancel`, {
    ...(reason ? { reason } : {}),
  });
  return response.data;
}

/**
 * Generates or regenerates the pickup QR token & PNG image via POST /api/bookings/:id/generate-qr.
 */
async function generateBookingQr(bookingId) {
  const response = await api.post(`/bookings/${bookingId}/generate-qr`);
  return response.data;
}

/**
 * Retrieves current QR verification metadata via GET /api/bookings/:id/qr.
 */
async function getBookingQrStatus(bookingId) {
  const response = await api.get(`/bookings/${bookingId}/qr`);
  return response.data;
}

/**
 * Missing backend dependency notice:
 * There is no standalone POST /api/bookings/calculate-price preview endpoint in backend/src/routes/booking.routes.js.
 * Authoritative checkout totals (rental + configurable GST + security deposit) are computed by POST /api/payments/create-order.
 */

export const bookingService = {
  checkVehicleAvailability,
  createBooking,
  getMyBookings,
  getBookingById,
  requestBookingExtension,
  cancelBooking,
  generateBookingQr,
  getBookingQrStatus,
};

export default bookingService;
