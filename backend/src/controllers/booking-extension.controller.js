const bookingExtensionService = require('../services/booking-extension.service');

/**
 * POST /api/bookings/:id/extend
 */
async function requestExtension(req, res, next) {
  try {
    const result = await bookingExtensionService.requestBookingExtension({
      bookingId: req.params.id,
      customerId: req.user.id,
      requestedReturnDateTime: req.body.requestedReturnDateTime,
    });

    res.status(201).json({
      success: true,
      available: result.available,
      message: result.message,
      data: { extension: result.extension },
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  requestExtension,
};
