const express = require('express');
const authMiddleware = require('../middleware/auth.middleware');
const roleMiddleware = require('../middleware/role.middleware');
const { validateBody } = require('../middleware/validate.middleware');
const { updateShopLocationSchema } = require('../validators/admin-step8.validator');
const shopLocationController = require('../controllers/shop-location.controller');

const publicShopRouter = express.Router();
publicShopRouter.get('/location', shopLocationController.getShopLocation);

const adminShopRouter = express.Router();
adminShopRouter.patch(
  '/location',
  authMiddleware,
  roleMiddleware('ADMIN'),
  validateBody(updateShopLocationSchema),
  shopLocationController.updateShopLocation
);

module.exports = {
  publicShopRouter,
  adminShopRouter,
};
