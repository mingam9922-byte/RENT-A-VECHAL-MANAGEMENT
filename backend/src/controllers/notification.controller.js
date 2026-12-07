const notificationService = require('../services/notification.service');

async function listMyNotifications(req, res, next) {
  try {
    const data = await notificationService.listUserNotifications({
      userId: req.user.id,
      unreadOnly: req.query.unreadOnly,
      page: req.query.page,
      limit: req.query.limit,
    });
    res.status(200).json({
      success: true,
      message: 'Notifications retrieved successfully',
      data,
    });
  } catch (error) {
    next(error);
  }
}

async function getUnreadCount(req, res, next) {
  try {
    const data = await notificationService.getUnreadNotificationCount(req.user.id);
    res.status(200).json({
      success: true,
      message: 'Unread notification count retrieved successfully',
      data,
    });
  } catch (error) {
    next(error);
  }
}

async function markAsRead(req, res, next) {
  try {
    const notification = await notificationService.markNotificationAsRead({
      notificationId: req.params.id,
      userId: req.user.id,
    });
    res.status(200).json({
      success: true,
      message: 'Notification marked as read',
      data: { notification },
    });
  } catch (error) {
    next(error);
  }
}

async function markAllAsRead(req, res, next) {
  try {
    const result = await notificationService.markAllNotificationsAsRead(req.user.id);
    res.status(200).json({
      success: true,
      message: 'All notifications marked as read',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  listMyNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
};
