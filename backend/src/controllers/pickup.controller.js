const pickupService = require('../services/pickup.service');

/**
 * POST /api/shopkeeper/bookings/:id/identity-confirmation
 */
async function confirmIdentity(req, res, next) {
  try {
    const result = await pickupService.confirmCustomerIdentity({
      bookingId: req.params.id,
      shopkeeperId: req.user.id,
      confirmed: req.body.confirmed,
    });

    res.status(200).json({
      success: true,
      message: 'Manual customer identity confirmation recorded',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/shopkeeper/bookings/:id/pickup
 */
async function approvePickup(req, res, next) {
  try {
    const result = await pickupService.approveVehiclePickup({
      bookingId: req.params.id,
      shopkeeperId: req.user.id,
      pickupFuelLevel: req.body.pickupFuelLevel,
      pickupNotes: req.body.pickupNotes,
    });

    res.status(200).json({
      success: true,
      message: 'Vehicle pickup approved and handover recorded',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  confirmIdentity,
  approvePickup,
};
