const handoverService = require('../services/handover.service');

/**
 * GET /api/customer/bookings/:id/handover
 */
async function getCustomerHandover(req, res, next) {
  try {
    const result = await handoverService.getCustomerHandover({
      bookingId: req.params.id,
      customerId: req.user.id,
    });

    res.status(200).json({
      success: true,
      message: 'Booking handover details retrieved successfully',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/customer/bookings/:id/return-status
 */
async function getCustomerReturnStatus(req, res, next) {
  try {
    const result = await handoverService.getCustomerReturnStatus({
      bookingId: req.params.id,
      customerId: req.user.id,
    });

    res.status(200).json({
      success: true,
      message: 'Booking return status retrieved successfully',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/admin/handovers
 */
async function listAdminHandovers(req, res, next) {
  try {
    const result = await handoverService.listAdminHandovers(req.query);

    res.status(200).json({
      success: true,
      message: 'Vehicle handovers retrieved successfully',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/admin/pickup-verifications
 */
async function listAdminPickupVerifications(req, res, next) {
  try {
    const result = await handoverService.listAdminPickupVerifications(req.query);

    res.status(200).json({
      success: true,
      message: 'Pickup verifications retrieved successfully',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/admin/vehicle-returns
 */
async function listAdminVehicleReturns(req, res, next) {
  try {
    const result = await handoverService.listAdminHandovers({
      ...req.query,
      returnApproved: true,
    });

    res.status(200).json({
      success: true,
      message: 'Vehicle returns retrieved successfully',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getCustomerHandover,
  getCustomerReturnStatus,
  listAdminHandovers,
  listAdminPickupVerifications,
  listAdminVehicleReturns,
};
