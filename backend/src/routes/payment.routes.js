const express = require('express');
const authMiddleware = require('../middleware/auth.middleware');
const roleMiddleware = require('../middleware/role.middleware');
const {
  validateBody,
  validateParams,
  validateQuery,
} = require('../middleware/validate.middleware');
const {
  createOrderSchema,
  verifyPaymentSchema,
  depositRefundSchema,
  paymentIdParamSchema,
  bookingIdParamSchema,
  myPaymentsQuerySchema,
} = require('../validators/payment.validator');
const paymentController = require('../controllers/payment.controller');
const depositController = require('../controllers/deposit.controller');
const refundRoutes = require('./refund.routes');
const webhookRoutes = require('./webhook.routes');

const router = express.Router();

// Webhook endpoint (authenticated via gateway HMAC signature)
router.use('/webhook', webhookRoutes);

// Refund endpoints
router.use('/refund', refundRoutes);

// Customer checkout endpoints
router.post(
  '/create-order',
  authMiddleware,
  roleMiddleware('CUSTOMER'),
  validateBody(createOrderSchema),
  paymentController.createOrder
);

router.post(
  '/verify',
  authMiddleware,
  roleMiddleware('CUSTOMER'),
  validateBody(verifyPaymentSchema),
  paymentController.verifyPayment
);

// Security deposit release endpoint (restricted to return-approval workflow: SHOPKEEPER / ADMIN)
router.post(
  '/deposit/refund/:bookingId',
  authMiddleware,
  roleMiddleware('SHOPKEEPER', 'ADMIN'),
  validateParams(bookingIdParamSchema),
  validateBody(depositRefundSchema),
  depositController.releaseDeposit
);

// Customer payment history (must be registered before /:id)
router.get(
  '/my',
  authMiddleware,
  roleMiddleware('CUSTOMER'),
  validateQuery(myPaymentsQuerySchema),
  paymentController.getMyPayments
);

// Single payment details (owner or ADMIN)
router.get(
  '/:id',
  authMiddleware,
  roleMiddleware('CUSTOMER', 'ADMIN'),
  validateParams(paymentIdParamSchema),
  paymentController.getPaymentById
);

module.exports = router;
