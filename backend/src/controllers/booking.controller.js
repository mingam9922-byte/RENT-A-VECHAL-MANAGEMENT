const bookingService = require('../services/booking.service');

/**
 * POST /api/bookings
 */
async function createBooking(req, res, next) {
  try {
    const booking = await bookingService.createBooking({
      customerId: req.user.id,
      vehicleId: req.body.vehicleId,
      pickupDateTime: req.body.pickupDateTime,
      returnDateTime: req.body.returnDateTime,
    });

    res.status(201).json({
      success: true,
      message: 'Booking reservation created and awaiting payment verification',
      data: { booking },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/bookings/my
 */
async function getMyBookings(req, res, next) {
  try {
    const result = await bookingService.getCustomerBookings({
      customerId: req.user.id,
      category: req.query.category,
      status: req.query.status,
      page: req.query.page,
      limit: req.query.limit,
      sortOrder: req.query.sortOrder,
    });

    res.status(200).json({
      success: true,
      message: 'Customer bookings retrieved successfully',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/bookings/:id
 */
async function getBookingById(req, res, next) {
  try {
    const booking = await bookingService.getBookingById({
      bookingId: req.params.id,
      requester: req.user,
    });

    res.status(200).json({
      success: true,
      message: 'Booking details retrieved successfully',
      data: { booking },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/bookings/:id/cancel
 */
async function cancelBooking(req, res, next) {
  try {
    const booking = await bookingService.cancelBooking({
      bookingId: req.params.id,
      requester: req.user,
      reason: req.body ? req.body.reason : undefined,
    });

    res.status(200).json({
      success: true,
      message: 'Booking cancelled successfully',
      data: { booking },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/shopkeeper/bookings
 */
async function listShopkeeperBookings(req, res, next) {
  try {
    const result = await bookingService.listStaffBookings(req.query);

    res.status(200).json({
      success: true,
      message: 'Shopkeeper bookings retrieved successfully',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/admin/bookings
 */
async function listAdminBookings(req, res, next) {
  try {
    const result = await bookingService.listStaffBookings(req.query);

    res.status(200).json({
      success: true,
      message: 'All bookings retrieved successfully',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  createBooking,
  getMyBookings,
  getBookingById,
  cancelBooking,
  listShopkeeperBookings,
  listAdminBookings,
};
