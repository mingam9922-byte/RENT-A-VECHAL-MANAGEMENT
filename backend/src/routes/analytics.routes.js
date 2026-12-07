const express = require('express');
const authMiddleware = require('../middleware/auth.middleware');
const roleMiddleware = require('../middleware/role.middleware');
const { validateQuery } = require('../middleware/validate.middleware');
const { dateReportQuerySchema } = require('../validators/admin-step8.validator');
const analyticsController = require('../controllers/analytics.controller');

const router = express.Router();

router.use(authMiddleware, roleMiddleware('ADMIN'));

router.get('/bookings', validateQuery(dateReportQuerySchema), analyticsController.getBookingAnalytics);
router.get('/revenue', validateQuery(dateReportQuerySchema), analyticsController.getRevenueAnalytics);
router.get('/vehicles', analyticsController.getVehicleAnalytics);
router.get('/customers', validateQuery(dateReportQuerySchema), analyticsController.getCustomerAnalytics);

module.exports = router;
