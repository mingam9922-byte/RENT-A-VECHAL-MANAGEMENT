const express = require('express');
const authMiddleware = require('../middleware/auth.middleware');
const roleMiddleware = require('../middleware/role.middleware');
const { validateQuery } = require('../middleware/validate.middleware');
const {
  dateReportQuerySchema,
  paginationQuerySchema,
} = require('../validators/admin-step8.validator');
const adminDashboardController = require('../controllers/admin-dashboard.controller');

const router = express.Router();

// Mounted at /api/admin/dashboard
router.use(authMiddleware, roleMiddleware('ADMIN'));

router.get('/overview', validateQuery(dateReportQuerySchema), adminDashboardController.getOverview);
router.get('/customers', validateQuery(dateReportQuerySchema), adminDashboardController.getCustomersDashboard);
router.get('/vehicles', adminDashboardController.getVehiclesDashboard);
router.get('/bookings', validateQuery(dateReportQuerySchema), adminDashboardController.getBookingsDashboard);
router.get('/finance', validateQuery(dateReportQuerySchema), adminDashboardController.getFinanceDashboard);
router.get(
  '/recent-activities',
  validateQuery(paginationQuerySchema),
  adminDashboardController.getRecentActivities
);

module.exports = router;
