const express = require('express');
const authMiddleware = require('../middleware/auth.middleware');
const roleMiddleware = require('../middleware/role.middleware');
const { validateQuery } = require('../middleware/validate.middleware');
const { auditLogsQuerySchema } = require('../validators/admin-step8.validator');
const auditLogController = require('../controllers/audit-log.controller');

const router = express.Router();

// Mounted at /api/admin/audit-logs (strictly read-only)
router.use(authMiddleware, roleMiddleware('ADMIN'));
router.get('/', validateQuery(auditLogsQuerySchema), auditLogController.listAuditLogs);

module.exports = router;
