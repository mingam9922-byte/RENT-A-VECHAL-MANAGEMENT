import api from './api';

async function verifyQrToken(qrToken) {
  const response = await api.post('/shopkeeper/qr/verify', { qrToken: String(qrToken).trim() });
  return response.data;
}

async function sendPickupOtp(bookingId) {
  const response = await api.post('/shopkeeper/qr/send-pickup-otp', {
    bookingId: Number(bookingId),
  });
  return response.data;
}

async function verifyPickupOtp({ bookingId, otp }) {
  const response = await api.post('/shopkeeper/qr/verify-pickup-otp', {
    bookingId: Number(bookingId),
    otp: String(otp).trim(),
  });
  return response.data;
}

async function confirmCustomerIdentity(bookingId) {
  const response = await api.post(`/shopkeeper/bookings/${bookingId}/identity-confirmation`, {
    confirmed: true,
  });
  return response.data;
}

async function approveVehiclePickup(bookingId, { pickupFuelLevel, pickupNotes }) {
  const response = await api.post(`/shopkeeper/bookings/${bookingId}/pickup`, {
    pickupFuelLevel,
    ...(pickupNotes ? { pickupNotes } : {}),
  });
  return response.data;
}

export const pickupService = {
  verifyQrToken,
  sendPickupOtp,
  verifyPickupOtp,
  confirmCustomerIdentity,
  approveVehiclePickup,
};

export default pickupService;
