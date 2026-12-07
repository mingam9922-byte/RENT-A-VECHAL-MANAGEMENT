const analyticsService = require('../services/analytics.service');

async function getBookingAnalytics(req, res, next) {
  try {
    const range = analyticsService.resolveReportDateRange(req.query);
    const data = await analyticsService.getBookingAnalytics(range);
    res.status(200).json({
      success: true,
      message: 'Booking analytics retrieved successfully',
      data,
    });
  } catch (error) {
    next(error);
  }
}

async function getRevenueAnalytics(req, res, next) {
  try {
    const range = analyticsService.resolveReportDateRange(req.query);
    const data = await analyticsService.getFinancialAnalytics(range);
    res.status(200).json({
      success: true,
      message: 'Revenue analytics retrieved successfully',
      data,
    });
  } catch (error) {
    next(error);
  }
}

async function getVehicleAnalytics(req, res, next) {
  try {
    const data = await analyticsService.getVehicleAnalytics();
    res.status(200).json({
      success: true,
      message: 'Vehicle analytics retrieved successfully',
      data,
    });
  } catch (error) {
    next(error);
  }
}

async function getCustomerAnalytics(req, res, next) {
  try {
    const range = analyticsService.resolveReportDateRange(req.query);
    const data = await analyticsService.getCustomerAnalytics(range);
    res.status(200).json({
      success: true,
      message: 'Customer analytics retrieved successfully',
      data,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getBookingAnalytics,
  getRevenueAnalytics,
  getVehicleAnalytics,
  getCustomerAnalytics,
};
