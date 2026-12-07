const qrService = require('../services/qr.service');
const otpService = require('../services/otp.service');

/**
 * POST /api/bookings/:id/generate-qr
 */
async function generateQr(req, res, next) {
  try {
    const result = await qrService.generateBookingQr({
      bookingId: req.params.id,
      customerId: req.user.id,
    });

    res.status(201).json({
      success: true,
      message: 'Booking pickup QR code generated successfully',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/bookings/:id/qr and GET /api/customer/bookings/:id/qr
 */
async function getCustomerQr(req, res, next) {
  try {
    const result = await qrService.getCustomerQrInfo({
      bookingId: req.params.id,
      customerId: req.user.id,
    });

    res.status(200).json({
      success: true,
      message: 'Booking QR status retrieved successfully',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/shopkeeper/qr/verify
 */
async function verifyQr(req, res, next) {
  try {
    const result = await qrService.verifyScannedQr({
      qrToken: req.body.qrToken,
      shopkeeperId: req.user.id,
    });

    res.status(200).json({
      success: true,
      message: 'Booking QR verified successfully',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/shopkeeper/qr/send-pickup-otp
 */
async function sendPickupOtp(req, res, next) {
  try {
    const result = await otpService.sendPickupOtp({
      bookingId: req.body.bookingId,
      shopkeeperId: req.user.id,
    });

    res.status(200).json({
      success: true,
      message: 'Pickup OTP generated and dispatched to customer mobile number',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/shopkeeper/qr/verify-pickup-otp
 */
async function verifyPickupOtp(req, res, next) {
  try {
    const result = await otpService.verifyPickupOtp({
      bookingId: req.body.bookingId,
      otp: req.body.otp,
      shopkeeperId: req.user.id,
    });

    res.status(200).json({
      success: true,
      message: 'Pickup OTP verified successfully',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  generateQr,
  getCustomerQr,
  verifyQr,
  sendPickupOtp,
  verifyPickupOtp,
};
