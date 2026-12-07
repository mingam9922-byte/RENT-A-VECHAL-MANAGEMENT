const express = require('express');
const authMiddleware = require('../middleware/auth.middleware');
const roleMiddleware = require('../middleware/role.middleware');
const { validateParams } = require('../middleware/validate.middleware');
const { bookingIdParamSchema } = require('../validators/booking.validator');
const qrController = require('../controllers/qr.controller');
const handoverController = require('../controllers/handover.controller');

const router = express.Router();

// Mounted at /api/customer/bookings
router.get(
  '/:id/qr',
  authMiddleware,
  roleMiddleware('CUSTOMER'),
  validateParams(bookingIdParamSchema),
  qrController.getCustomerQr
);

router.get(
  '/:id/handover',
  authMiddleware,
  roleMiddleware('CUSTOMER'),
  validateParams(bookingIdParamSchema),
  handoverController.getCustomerHandover
);

router.get(
  '/:id/return-status',
  authMiddleware,
  roleMiddleware('CUSTOMER'),
  validateParams(bookingIdParamSchema),
  handoverController.getCustomerReturnStatus
);

module.exports = router;
