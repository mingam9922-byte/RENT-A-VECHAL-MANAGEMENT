const crypto = require('crypto');
const Razorpay = require('razorpay');
const env = require('../config/environment');
const AppError = require('../utils/appError');
const { sanitizeSensitiveText } = require('../utils/sanitize');

let cachedClient = null;

/**
 * Returns a configured Razorpay SDK client or throws 503 if keys are missing.
 *
 * @returns {Razorpay}
 */
function getRazorpayClient() {
  if (!env.payment.razorpayKeyId || !env.payment.razorpayKeySecret) {
    throw new AppError(
      'Payment gateway (Razorpay) credentials are not configured on the server',
      503
    );
  }

  if (!cachedClient) {
    cachedClient = new Razorpay({
      key_id: env.payment.razorpayKeyId,
      key_secret: env.payment.razorpayKeySecret,
    });
  }

  return cachedClient;
}

/**
 * Constant-time hex HMAC-SHA256 verification helper.
 *
 * @param {string | Buffer} payload
 * @param {string} secret
 * @param {string} providedSignature
 * @returns {boolean}
 */
function verifyHmacSha256(payload, secret, providedSignature) {
  if (!secret || !providedSignature || typeof providedSignature !== 'string') {
    return false;
  }

  const expectedHex = crypto.createHmac('sha256', secret).update(payload).digest('hex');
  const expectedBuf = Buffer.from(expectedHex, 'utf8');
  const providedBuf = Buffer.from(providedSignature.trim(), 'utf8');

  if (expectedBuf.length !== providedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

/**
 * Creates a payment order in Razorpay (test or live depending on configured credentials).
 *
 * @param {{ amountPaise: number, currency: string, receipt: string, notes?: Record<string, string> }} params
 * @returns {Promise<{ orderId: string, amountPaise: number, currency: string, keyId: string }>}
 */
async function createGatewayOrder({ amountPaise, currency, receipt, notes = {} }) {
  const client = getRazorpayClient();

  try {
    const order = await client.orders.create({
      amount: amountPaise,
      currency,
      receipt,
      notes,
    });

    return {
      orderId: order.id,
      amountPaise: order.amount,
      currency: order.currency,
      keyId: env.payment.razorpayKeyId,
    };
  } catch (error) {
    console.error(`[Gateway Order Error] ${sanitizeSensitiveText(error.message)}`);
    throw new AppError('Unable to create payment order with gateway. Please try again.', 502);
  }
}

/**
 * Verifies a Razorpay checkout signature (order_id|payment_id).
 *
 * @param {{ gatewayOrderId: string, gatewayPaymentId: string, gatewaySignature: string }} params
 * @returns {boolean}
 */
function verifyCheckoutSignature({ gatewayOrderId, gatewayPaymentId, gatewaySignature }) {
  if (!env.payment.razorpayKeySecret) {
    throw new AppError(
      'Payment gateway secret is not configured on the server',
      503
    );
  }

  return verifyHmacSha256(
    `${gatewayOrderId}|${gatewayPaymentId}`,
    env.payment.razorpayKeySecret,
    gatewaySignature
  );
}

/**
 * Fetches payment details from Razorpay to independently verify amount, currency, and status.
 *
 * @param {string} gatewayPaymentId
 * @returns {Promise<object>}
 */
async function fetchGatewayPayment(gatewayPaymentId) {
  const client = getRazorpayClient();

  try {
    return await client.payments.fetch(gatewayPaymentId);
  } catch (error) {
    console.error(`[Gateway Fetch Payment Error] ${sanitizeSensitiveText(error.message)}`);
    throw new AppError('Unable to verify payment status with payment gateway', 502);
  }
}

/**
 * Verifies a Razorpay webhook signature using the raw request body bytes.
 *
 * @param {{ rawBody: Buffer | string, signature: string }} params
 * @returns {boolean}
 */
function verifyWebhookSignature({ rawBody, signature }) {
  if (!env.payment.razorpayWebhookSecret) {
    throw new AppError(
      'Payment webhook secret is not configured on the server',
      503
    );
  }

  return verifyHmacSha256(rawBody, env.payment.razorpayWebhookSecret, signature);
}

/**
 * Initiates an asynchronous refund via Razorpay.
 *
 * @param {{ gatewayPaymentId: string, amountPaise: number, receipt: string, notes?: Record<string, string> }} params
 * @returns {Promise<{ refundId: string, status: string }>}
 */
async function initiateGatewayRefund({ gatewayPaymentId, amountPaise, receipt, notes = {} }) {
  const client = getRazorpayClient();

  try {
    const refund = await client.payments.refund(gatewayPaymentId, {
      amount: amountPaise,
      speed: 'normal',
      receipt,
      notes,
    });

    return {
      refundId: refund.id,
      status: refund.status || 'pending',
    };
  } catch (error) {
    console.error(`[Gateway Refund Error] ${sanitizeSensitiveText(error.message)}`);
    throw new AppError('Payment gateway failed to initiate refund', 502);
  }
}

module.exports = {
  createGatewayOrder,
  verifyCheckoutSignature,
  fetchGatewayPayment,
  verifyWebhookSignature,
  initiateGatewayRefund,
};
