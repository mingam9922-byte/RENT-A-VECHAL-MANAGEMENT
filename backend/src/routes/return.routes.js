const express = require('express');
const authMiddleware = require('../middleware/auth.middleware');
const roleMiddleware = require('../middleware/role.middleware');
const { validateBody, validateParams } = require('../middleware/validate.middleware');
const { bookingIdParamSchema } = require('../validators/booking.validator');
const { vehicleReturnSchema } = require('../validators/return.validator');
const returnController = require('../controllers/return.controller');

const router = express.Router();

// Mounted at /api/shopkeeper/bookings
router.post(
  '/:id/return',
  authMiddleware,
  roleMiddleware('SHOPKEEPER', 'ADMIN'),
  validateParams(bookingIdParamSchema),
  validateBody(vehicleReturnSchema),
  returnController.processReturn
);

module.exports = router;
