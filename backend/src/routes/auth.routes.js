const express = require('express');
const authController = require('../controllers/auth.controller');
const authMiddleware = require('../middleware/auth.middleware');
const { validateBody } = require('../middleware/validate.middleware');
const {
  loginRateLimiter,
  otpRateLimiter,
  registerRateLimiter,
} = require('../middleware/rateLimit.middleware');
const {
  registerSchema,
  verifyEmailSchema,
  resendOtpSchema,
  loginSchema,
  googleLoginSchema,
  demoLoginSchema,
} = require('../validators/auth.validator');

const router = express.Router();

router.post('/register', registerRateLimiter, validateBody(registerSchema), authController.register);
router.post('/verify-email', otpRateLimiter, validateBody(verifyEmailSchema), authController.verifyEmail);
router.post('/resend-otp', otpRateLimiter, validateBody(resendOtpSchema), authController.resendOtp);
router.post('/login', loginRateLimiter, validateBody(loginSchema), authController.login);
router.post('/google', loginRateLimiter, validateBody(googleLoginSchema), authController.googleLogin);
router.get('/demo-status', authController.demoStatus);
router.post('/demo-login', loginRateLimiter, validateBody(demoLoginSchema), authController.demoLogin);
router.post('/logout', authMiddleware, authController.logout);

module.exports = router;
