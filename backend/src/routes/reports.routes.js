const express = require('express');
const authMiddleware = require('../middleware/auth.middleware');
const roleMiddleware = require('../middleware/role.middleware');
const { validateQuery } = require('../middleware/validate.middleware');
const {
  dateReportQuerySchema,
  simpleExportQuerySchema,
} = require('../validators/admin-step8.validator');
const reportsController = require('../controllers/reports.controller');

const router = express.Router();

// Mounted at /api/admin/reports
router.use(authMiddleware, roleMiddleware('ADMIN'));

router.get('/bookings', validateQuery(dateReportQuerySchema), reportsController.getBookingsReport);
router.get('/revenue', validateQuery(dateReportQuerySchema), reportsController.getRevenueReport);
router.get('/vehicles', validateQuery(simpleExportQuerySchema), reportsController.getVehiclesReport);
router.get('/customers', validateQuery(simpleExportQuerySchema), reportsController.getCustomersReport);
router.get('/maintenance', validateQuery(simpleExportQuerySchema), reportsController.getMaintenanceReport);

module.exports = router;
