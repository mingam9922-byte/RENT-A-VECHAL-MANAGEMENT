const express = require('express');
const authMiddleware = require('../middleware/auth.middleware');
const roleMiddleware = require('../middleware/role.middleware');
const {
  validateBody,
  validateParams,
  validateQuery,
} = require('../middleware/validate.middleware');
const {
  createBookingSchema,
  extendBookingSchema,
  cancelBookingSchema,
  bookingIdParamSchema,
  customerBookingsQuerySchema,
} = require('../validators/booking.validator');
const bookingController = require('../controllers/booking.controller');
const bookingExtensionController = require('../controllers/booking-extension.controller');
const qrController = require('../controllers/qr.controller');

const router = express.Router();

router.post(
  '/',
  authMiddleware,
  roleMiddleware('CUSTOMER'),
  validateBody(createBookingSchema),
  bookingController.createBooking
);

router.get(
  '/my',
  authMiddleware,
  roleMiddleware('CUSTOMER'),
  validateQuery(customerBookingsQuerySchema),
  bookingController.getMyBookings
);

router.get(
  '/:id',
  authMiddleware,
  roleMiddleware('CUSTOMER', 'SHOPKEEPER', 'ADMIN'),
  validateParams(bookingIdParamSchema),
  bookingController.getBookingById
);

router.post(
  '/:id/extend',
  authMiddleware,
  roleMiddleware('CUSTOMER'),
  validateParams(bookingIdParamSchema),
  validateBody(extendBookingSchema),
  bookingExtensionController.requestExtension
);

router.post(
  '/:id/cancel',
  authMiddleware,
  roleMiddleware('CUSTOMER', 'ADMIN'),
  validateParams(bookingIdParamSchema),
  validateBody(cancelBookingSchema),
  bookingController.cancelBooking
);

// Step 6 QR code generation and status routes
router.post(
  '/:id/generate-qr',
  authMiddleware,
  roleMiddleware('CUSTOMER'),
  validateParams(bookingIdParamSchema),
  qrController.generateQr
);

router.get(
  '/:id/qr',
  authMiddleware,
  roleMiddleware('CUSTOMER'),
  validateParams(bookingIdParamSchema),
  qrController.getCustomerQr
);

module.exports = router;
