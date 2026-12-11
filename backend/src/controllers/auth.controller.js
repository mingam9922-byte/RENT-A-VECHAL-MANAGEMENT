const authService = require('../services/auth.service');

/**
 * POST /api/auth/register
 */
async function register(req, res, next) {
  try {
    const result = await authService.registerCustomer(req.body);
    res.status(201).json({
      success: true,
      message: 'Registration successful. Please verify your email using the OTP sent to your email address.',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/auth/verify-email
 */
async function verifyEmail(req, res, next) {
  try {
    await authService.verifyEmailOtp(req.body);
    res.status(200).json({
      success: true,
      message: 'Email verified successfully. You can now log in.',
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/auth/resend-otp
 */
async function resendOtp(req, res, next) {
  try {
    await authService.resendVerificationOtp(req.body);
    res.status(200).json({
      success: true,
      message: 'If an unverified account exists for this email, a new verification OTP has been sent.',
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/auth/login
 */
async function login(req, res, next) {
  try {
    const result = await authService.loginWithPassword(req.body);
    res.status(200).json({
      success: true,
      message: 'Login successful',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/auth/google
 */
async function googleLogin(req, res, next) {
  try {
    const result = await authService.loginWithGoogle(req.body);
    res.status(200).json({
      success: true,
      message: 'Google authentication successful',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/auth/demo-status
 */
async function demoStatus(req, res, next) {
  try {
    const status = await authService.getDemoLoginStatus();
    res.status(200).json({
      success: true,
      message: 'Demo login status retrieved successfully',
      data: status,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/auth/demo-login
 */
async function demoLogin(req, res, next) {
  try {
    const result = await authService.loginDemoAccount(req.body);
    res.status(200).json({
      success: true,
      message: `Signed in to isolated DEMO ${result.user.role} account`,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/auth/logout
 * Uses stateless Bearer JWT authentication: client discards the stored token.
 */
function logout(req, res) {
  res.status(200).json({
    success: true,
    message: 'Logout successful. Discard the JWT on the client; stateless tokens remain valid until expiry.',
  });
}

module.exports = {
  register,
  verifyEmail,
  resendOtp,
  login,
  googleLogin,
  demoStatus,
  demoLogin,
  logout,
};
