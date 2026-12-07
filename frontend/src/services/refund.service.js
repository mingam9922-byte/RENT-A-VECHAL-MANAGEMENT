import api from './api';

async function listAdminRefunds(params = {}) {
  const cleaned = {};
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') cleaned[k] = v;
  });
  const response = await api.get('/admin/refunds', { params: cleaned });
  return response.data;
}

async function initiateCancellationRefund(bookingId, { reason } = {}) {
  const response = await api.post(`/payments/refund/cancellation/${bookingId}`, {
    ...(reason ? { reason } : {}),
  });
  return response.data;
}

export const refundService = {
  listAdminRefunds,
  initiateCancellationRefund,
};

export default refundService;
