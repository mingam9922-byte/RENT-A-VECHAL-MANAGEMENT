const paymentService = require('../services/payment.service');

/**
 * POST /api/payments/create-order
 */
async function createOrder(req, res, next) {
  try {
    const result = await paymentService.createPaymentOrder({
      bookingId: req.body.bookingId,
      customerId: req.user.id,
    });

    res.status(201).json({
      success: true,
      message: 'Payment order created successfully',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/payments/verify
 */
async function verifyPayment(req, res, next) {
  try {
    const payment = await paymentService.verifyCheckoutPayment({
      bookingId: req.body.bookingId,
      customerId: req.user.id,
      gatewayOrderId: req.body.gatewayOrderId,
      gatewayPaymentId: req.body.gatewayPaymentId,
      gatewaySignature: req.body.gatewaySignature,
    });

    res.status(200).json({
      success: true,
      message: 'Payment verified and booking confirmed successfully',
      data: { payment },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/payments/my
 */
async function getMyPayments(req, res, next) {
  try {
    const result = await paymentService.getCustomerPayments({
      customerId: req.user.id,
      status: req.query.status,
      page: req.query.page,
      limit: req.query.limit,
    });

    res.status(200).json({
      success: true,
      message: 'Payment history retrieved successfully',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/payments/:id
 */
async function getPaymentById(req, res, next) {
  try {
    const payment = await paymentService.getPaymentById({
      paymentId: req.params.id,
      requester: req.user,
    });

    res.status(200).json({
      success: true,
      message: 'Payment details retrieved successfully',
      data: { payment },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/admin/payments
 */
async function listAdminPayments(req, res, next) {
  try {
    const result = await paymentService.listAdminPayments(req.query);

    res.status(200).json({
      success: true,
      message: 'All payment records retrieved successfully',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  createOrder,
  verifyPayment,
  getMyPayments,
  getPaymentById,
  listAdminPayments,
};
