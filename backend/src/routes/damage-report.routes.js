const express = require('express');
const authMiddleware = require('../middleware/auth.middleware');
const roleMiddleware = require('../middleware/role.middleware');
const {
  validateBody,
  validateParams,
  validateQuery,
} = require('../middleware/validate.middleware');
const {
  damageReportIdParamSchema,
  listDamageReportsQuerySchema,
  damageDecisionSchema,
} = require('../validators/damage.validator');
const damageReportController = require('../controllers/damage-report.controller');

const router = express.Router();

// Mounted at /api/shopkeeper/damage-reports
router.get(
  '/',
  authMiddleware,
  roleMiddleware('SHOPKEEPER', 'ADMIN'),
  validateQuery(listDamageReportsQuerySchema),
  damageReportController.listDamageReports
);

router.patch(
  '/:id/decision',
  authMiddleware,
  roleMiddleware('SHOPKEEPER', 'ADMIN'),
  validateParams(damageReportIdParamSchema),
  validateBody(damageDecisionSchema),
  damageReportController.decideDamageReport
);

module.exports = router;
