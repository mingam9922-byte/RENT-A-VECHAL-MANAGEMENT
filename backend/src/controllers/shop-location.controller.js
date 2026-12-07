const shopLocationService = require('../services/shop-location.service');

async function getShopLocation(req, res, next) {
  try {
    const location = await shopLocationService.getShopLocation();
    res.status(200).json({
      success: true,
      message: 'Rental shop location retrieved successfully',
      data: { location },
    });
  } catch (error) {
    next(error);
  }
}

async function updateShopLocation(req, res, next) {
  try {
    const location = await shopLocationService.updateShopLocation({
      adminId: req.user.id,
      ...req.body,
    });
    res.status(200).json({
      success: true,
      message: 'Rental shop location updated successfully',
      data: { location },
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getShopLocation,
  updateShopLocation,
};
