const express = require('express');
const authMiddleware = require('../middleware/auth.middleware');
const roleMiddleware = require('../middleware/role.middleware');
const {
  validateBody,
  validateParams,
  validateQuery,
} = require('../middleware/validate.middleware');
const { bookingIdParamSchema } = require('../validators/booking.validator');
const {
  calculateLatePenaltyBodySchema,
  penaltyIdParamSchema,
  listLatePenaltiesQuerySchema,
  waivePenaltySchema,
} = require('../validators/penalty.validator');
const latePenaltyController = require('../controllers/late-penalty.controller');

const shopkeeperPenaltyRouter = express.Router();
shopkeeperPenaltyRouter.post(
  '/:id/calculate-late-penalty',
  authMiddleware,
  roleMiddleware('SHOPKEEPER', 'ADMIN'),
  validateParams(bookingIdParamSchema),
  validateBody(calculateLatePenaltyBodySchema),
  latePenaltyController.calculateLatePenalty
);

const customerPenaltyRouter = express.Router();
customerPenaltyRouter.get(
  '/:id/late-penalty',
  authMiddleware,
  roleMiddleware('CUSTOMER'),
  validateParams(bookingIdParamSchema),
  latePenaltyController.getCustomerLatePenalty
);

const adminPenaltyRouter = express.Router();
adminPenaltyRouter.get(
  '/',
  authMiddleware,
  roleMiddleware('ADMIN'),
  validateQuery(listLatePenaltiesQuerySchema),
  latePenaltyController.listAdminLatePenalties
);

adminPenaltyRouter.post(
  '/:id/waive',
  authMiddleware,
  roleMiddleware('ADMIN'),
  validateParams(penaltyIdParamSchema),
  validateBody(waivePenaltySchema),
  latePenaltyController.waiveLatePenalty
);

module.exports = {
  shopkeeperPenaltyRouter,
  customerPenaltyRouter,
  adminPenaltyRouter,
};
