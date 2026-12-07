import api from './api';

/**
 * Creates (or reuses idempotently) a combined checkout payment order (rental + GST + security deposit)
 * via POST /api/payments/create-order.
 */
async function createPaymentOrder(bookingId) {
  const response = await api.post('/payments/create-order', {
    bookingId: Number(bookingId),
  });
  return response.data;
}

/**
 * Verifies Razorpay checkout signature and confirms booking via POST /api/payments/verify.
 */
async function verifyPayment({
  bookingId,
  gatewayOrderId,
  gatewayPaymentId,
  gatewaySignature,
}) {
  const response = await api.post('/payments/verify', {
    bookingId: Number(bookingId),
    gatewayOrderId,
    gatewayPaymentId,
    gatewaySignature,
  });
  return response.data;
}

/**
 * Initiates a cancellation refund (rental + GST policy + 100% security deposit)
 * via POST /api/payments/refund/cancellation/:bookingId.
 */
async function initiateCancellationRefund(bookingId, { reason } = {}) {
  const response = await api.post(`/payments/refund/cancellation/${bookingId}`, {
    ...(reason ? { reason } : {}),
  });
  return response.data;
}

/**
 * Fetches authenticated customer's payment history via GET /api/payments/my.
 */
async function getMyPayments(params = {}) {
  const response = await api.get('/payments/my', { params });
  return response.data;
}

/**
 * Fetches single payment details via GET /api/payments/:id.
 */
async function getPaymentById(paymentId) {
  const response = await api.get(`/payments/${paymentId}`);
  return response.data;
}

async function listAdminPayments(params = {}) {
  const cleaned = {};
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') cleaned[k] = v;
  });
  const response = await api.get('/admin/payments', { params: cleaned });
  return response.data;
}

/**
 * Loads the official Razorpay Checkout SDK dynamically only when initiating payment.
 */
function loadRazorpayCheckoutScript() {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }

    const existingScript = document.querySelector(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existingScript) {
      existingScript.addEventListener('load', () => resolve(true));
      existingScript.addEventListener('error', () => resolve(false));
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export const paymentService = {
  createPaymentOrder,
  verifyPayment,
  initiateCancellationRefund,
  getMyPayments,
  getPaymentById,
  listAdminPayments,
  loadRazorpayCheckoutScript,
};

export default paymentService;
