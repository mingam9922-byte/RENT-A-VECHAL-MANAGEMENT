const express = require('express');
const authMiddleware = require('../middleware/auth.middleware');
const roleMiddleware = require('../middleware/role.middleware');
const { validateBody, validateParams } = require('../middleware/validate.middleware');
const { bookingIdParamSchema } = require('../validators/booking.validator');
const {
  identityConfirmationSchema,
  pickupApprovalSchema,
} = require('../validators/pickup.validator');
const pickupController = require('../controllers/pickup.controller');

const router = express.Router();

// Mounted at /api/shopkeeper/bookings
router.post(
  '/:id/identity-confirmation',
  authMiddleware,
  roleMiddleware('SHOPKEEPER', 'ADMIN'),
  validateParams(bookingIdParamSchema),
  validateBody(identityConfirmationSchema),
  pickupController.confirmIdentity
);

router.post(
  '/:id/pickup',
  authMiddleware,
  roleMiddleware('SHOPKEEPER', 'ADMIN'),
  validateParams(bookingIdParamSchema),
  validateBody(pickupApprovalSchema),
  pickupController.approvePickup
);

module.exports = router;
