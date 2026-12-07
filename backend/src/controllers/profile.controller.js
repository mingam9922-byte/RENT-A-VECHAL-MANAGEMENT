/**
 * Returns the authenticated customer's profile.
 */
function getCustomerProfile(req, res) {
  res.status(200).json({
    success: true,
    message: 'Customer profile retrieved successfully',
    data: {
      user: req.user,
    },
  });
}

/**
 * Returns the authenticated shopkeeper's profile.
 */
function getShopkeeperProfile(req, res) {
  res.status(200).json({
    success: true,
    message: 'Shopkeeper profile retrieved successfully',
    data: {
      user: req.user,
    },
  });
}

/**
 * Returns the authenticated admin's profile.
 */
function getAdminProfile(req, res) {
  res.status(200).json({
    success: true,
    message: 'Admin profile retrieved successfully',
    data: {
      user: req.user,
    },
  });
}

module.exports = {
  getCustomerProfile,
  getShopkeeperProfile,
  getAdminProfile,
};
