const express = require('express');
const authMiddleware = require('../middleware/auth.middleware');
const roleMiddleware = require('../middleware/role.middleware');
const { validateBody } = require('../middleware/validate.middleware');
const { otpRateLimiter } = require('../middleware/rateLimit.middleware');
const {
  verifyQrSchema,
  sendPickupOtpSchema,
  verifyPickupOtpSchema,
} = require('../validators/qr.validator');
const qrController = require('../controllers/qr.controller');

const router = express.Router();

// Mounted at /api/shopkeeper/qr
router.post(
  '/verify',
  authMiddleware,
  roleMiddleware('SHOPKEEPER', 'ADMIN'),
  validateBody(verifyQrSchema),
  qrController.verifyQr
);

router.post(
  '/send-pickup-otp',
  authMiddleware,
  roleMiddleware('SHOPKEEPER', 'ADMIN'),
  otpRateLimiter,
  validateBody(sendPickupOtpSchema),
  qrController.sendPickupOtp
);

router.post(
  '/verify-pickup-otp',
  authMiddleware,
  roleMiddleware('SHOPKEEPER', 'ADMIN'),
  otpRateLimiter,
  validateBody(verifyPickupOtpSchema),
  qrController.verifyPickupOtp
);

module.exports = router;
