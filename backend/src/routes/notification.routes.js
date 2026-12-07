const express = require('express');
const authMiddleware = require('../middleware/auth.middleware');
const {
  validateParams,
  validateQuery,
} = require('../middleware/validate.middleware');
const {
  notificationsQuerySchema,
  notificationIdParamSchema,
} = require('../validators/admin-step8.validator');
const notificationController = require('../controllers/notification.controller');

const router = express.Router();

// Mounted at /api/notifications
router.use(authMiddleware);

router.get('/', validateQuery(notificationsQuerySchema), notificationController.listMyNotifications);
router.get('/unread-count', notificationController.getUnreadCount);
router.patch('/read-all', notificationController.markAllAsRead);
router.patch(
  '/:id/read',
  validateParams(notificationIdParamSchema),
  notificationController.markAsRead
);

module.exports = router;
