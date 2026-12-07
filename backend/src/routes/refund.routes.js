const express = require('express');
const authMiddleware = require('../middleware/auth.middleware');
const roleMiddleware = require('../middleware/role.middleware');
const { validateBody, validateParams } = require('../middleware/validate.middleware');
const {
  bookingIdParamSchema,
  cancellationRefundSchema,
} = require('../validators/payment.validator');
const refundController = require('../controllers/refund.controller');

const router = express.Router();

router.post(
  '/cancellation/:bookingId',
  authMiddleware,
  roleMiddleware('CUSTOMER', 'ADMIN'),
  validateParams(bookingIdParamSchema),
  validateBody(cancellationRefundSchema),
  refundController.initiateCancellationRefund
);

module.exports = router;
