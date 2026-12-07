const paymentService = require('../services/payment.service');
const AppError = require('../utils/appError');

/**
 * POST /api/payments/webhook
 */
async function handleGatewayWebhook(req, res, next) {
  try {
    const signature = req.headers['x-razorpay-signature'];
    if (!signature || typeof signature !== 'string') {
      return next(new AppError('Missing payment webhook signature header', 401));
    }

    const rawBody = req.rawBody;
    if (!rawBody || rawBody.length === 0) {
      return next(new AppError('Webhook request body is empty', 400));
    }

    const result = await paymentService.processPaymentWebhook({
      rawBody,
      signature,
      eventIdHeader: req.headers['x-razorpay-event-id'],
    });

    return res.status(200).json({
      success: true,
      duplicate: result.duplicate,
      message: result.message,
      data: {
        eventId: result.eventId,
        eventType: result.eventType,
      },
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  handleGatewayWebhook,
};
