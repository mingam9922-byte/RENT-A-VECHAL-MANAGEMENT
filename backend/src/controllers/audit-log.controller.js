const auditLogService = require('../services/audit-log.service');

async function listAuditLogs(req, res, next) {
  try {
    const data = await auditLogService.listAdminAuditLogs(req.query);
    res.status(200).json({
      success: true,
      message: 'Admin audit logs retrieved successfully',
      data,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  listAuditLogs,
};
