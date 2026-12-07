const dashboardService = require('../services/dashboard.service');
const analyticsService = require('../services/analytics.service');
const disputeResolutionService = require('../services/dispute-resolution.service');

async function getOverview(req, res, next) {
  try {
    const data = await dashboardService.getDashboardOverview(req.query);
    res.status(200).json({
      success: true,
      message: 'Admin dashboard overview retrieved successfully',
      data,
    });
  } catch (error) {
    next(error);
  }
}

async function getCustomersDashboard(req, res, next) {
  try {
    const data = await dashboardService.getCustomerDashboard(req.query);
    res.status(200).json({
      success: true,
      message: 'Customer dashboard analytics retrieved successfully',
      data,
    });
  } catch (error) {
    next(error);
  }
}

async function getVehiclesDashboard(req, res, next) {
  try {
    const data = await analyticsService.getVehicleAnalytics();
    res.status(200).json({
      success: true,
      message: 'Vehicle dashboard analytics retrieved successfully',
      data,
    });
  } catch (error) {
    next(error);
  }
}

async function getBookingsDashboard(req, res, next) {
  try {
    const range = analyticsService.resolveReportDateRange(req.query);
    const data = await analyticsService.getBookingAnalytics(range);
    res.status(200).json({
      success: true,
      message: 'Booking dashboard analytics retrieved successfully',
      data,
    });
  } catch (error) {
    next(error);
  }
}

async function getFinanceDashboard(req, res, next) {
  try {
    const range = analyticsService.resolveReportDateRange(req.query);
    const data = await analyticsService.getFinancialAnalytics(range);
    res.status(200).json({
      success: true,
      message: 'Financial dashboard analytics retrieved successfully',
      data,
    });
  } catch (error) {
    next(error);
  }
}

async function getRecentActivities(req, res, next) {
  try {
    const data = await dashboardService.getRecentActivities(req.query);
    res.status(200).json({
      success: true,
      message: 'Recent admin activities retrieved successfully',
      data,
    });
  } catch (error) {
    next(error);
  }
}

async function getShopkeeperProfile(req, res, next) {
  try {
    const data = await dashboardService.getShopkeeperProfile();
    res.status(200).json({
      success: true,
      message: 'Shopkeeper profile retrieved successfully',
      data,
    });
  } catch (error) {
    next(error);
  }
}

async function getShopkeeperActivity(req, res, next) {
  try {
    const data = await dashboardService.getShopkeeperActivity(req.query);
    res.status(200).json({
      success: true,
      message: 'Shopkeeper activity retrieved successfully',
      data,
    });
  } catch (error) {
    next(error);
  }
}

async function getShopkeeperPerformance(req, res, next) {
  try {
    const data = await dashboardService.getShopkeeperPerformance();
    res.status(200).json({
      success: true,
      message: 'Shopkeeper performance metrics retrieved successfully',
      data,
    });
  } catch (error) {
    next(error);
  }
}

async function getSupportDashboard(req, res, next) {
  try {
    const data = await dashboardService.getSupportDashboard();
    res.status(200).json({
      success: true,
      message: 'Admin support dashboard retrieved successfully',
      data,
    });
  } catch (error) {
    next(error);
  }
}

async function listSupportComplaints(req, res, next) {
  try {
    const data = await disputeResolutionService.listAdminComplaints(req.query);
    res.status(200).json({
      success: true,
      message: 'Support complaints retrieved successfully',
      data,
    });
  } catch (error) {
    next(error);
  }
}

async function updateSupportComplaint(req, res, next) {
  try {
    const body = req.body;
    if (
      body.resolutionNotes ||
      body.approvedRefundAmount !== undefined ||
      body.waiveLatePenalty !== undefined ||
      Array.isArray(body.approveDamageReportIds) ||
      Array.isArray(body.rejectDamageReportIds)
    ) {
      const data = await disputeResolutionService.resolveComplaintDispute({
        complaintId: req.params.id,
        adminId: req.user.id,
        resolutionNotes: body.resolutionNotes || body.adminResponse || 'Resolved by Admin support',
        adminResponse: body.adminResponse,
        approveDamageReportIds: body.approveDamageReportIds || [],
        rejectDamageReportIds: body.rejectDamageReportIds || [],
        waiveLatePenalty: Boolean(body.waiveLatePenalty),
        approvedRefundAmount: body.approvedRefundAmount || 0,
        finalStatus: body.complaintStatus === 'CLOSED' ? 'CLOSED' : 'RESOLVED',
      });
      return res.status(200).json({
        success: true,
        message: 'Support complaint resolved successfully',
        data,
      });
    }

    const complaint = await disputeResolutionService.updateComplaintStatus({
      complaintId: req.params.id,
      adminId: req.user.id,
      complaintStatus: body.complaintStatus || 'UNDER_REVIEW',
      adminResponse: body.adminResponse,
    });

    return res.status(200).json({
      success: true,
      message: 'Support complaint updated successfully',
      data: { complaint },
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getOverview,
  getCustomersDashboard,
  getVehiclesDashboard,
  getBookingsDashboard,
  getFinanceDashboard,
  getRecentActivities,
  getShopkeeperProfile,
  getShopkeeperActivity,
  getShopkeeperPerformance,
  getSupportDashboard,
  listSupportComplaints,
  updateSupportComplaint,
};
