const { prisma } = require('../config/database');
const AppError = require('../utils/appError');

/**
 * Creates a single notification, ignoring duplicate reminderKey safely.
 *
 * @param {{
 *   recipientId: number,
 *   recipientRole: 'CUSTOMER' | 'SHOPKEEPER' | 'ADMIN',
 *   title: string,
 *   message: string,
 *   notificationType?: string,
 *   relatedBookingId?: number | null,
 *   reminderKey?: string | null
 * }} payload
 * @param {import('@prisma/client').PrismaClient | object} [db=prisma]
 */
async function createNotification(
  {
    recipientId,
    recipientRole,
    title,
    message,
    notificationType = 'GENERAL',
    relatedBookingId = null,
    reminderKey = null,
  },
  db = prisma
) {
  if (reminderKey && db.notification && typeof db.notification.findUnique === 'function') {
    const existing = await db.notification.findUnique({
      where: { reminderKey },
      select: { id: true },
    });
    if (existing) {
      return { created: false, notification: null };
    }
  }

  try {
    const created = await db.notification.create({
      data: {
        recipientId,
        recipientRole,
        title,
        message,
        notificationType,
        relatedBookingId,
        reminderKey,
        isRead: false,
      },
    });
    return { created: true, notification: created };
  } catch (error) {
    if (error && error.code === 'P2002' && reminderKey) {
      return { created: false, notification: null };
    }
    throw error;
  }
}

/**
 * Sends a notification to all active users of a specific role (SHOPKEEPER or ADMIN).
 */
async function notifyRoleUsers(
  role,
  { title, message, notificationType = 'GENERAL', relatedBookingId = null, reminderKeyPrefix = null },
  db = prisma
) {
  const recipients = await db.user.findMany({
    where: { role, isActive: true },
    select: { id: true, role: true },
  });

  const results = [];
  for (const user of recipients) {
    const reminderKey = reminderKeyPrefix ? `${reminderKeyPrefix}:${user.id}` : null;
    const res = await createNotification(
      {
        recipientId: user.id,
        recipientRole: role,
        title,
        message,
        notificationType,
        relatedBookingId,
        reminderKey,
      },
      db
    );
    if (res.created) {
      results.push(res.notification);
    }
  }
  return results;
}

/**
 * Lists notifications belonging exclusively to the authenticated user.
 */
async function listUserNotifications({ userId, unreadOnly = false, page = 1, limit = 20 }) {
  const where = { recipientId: userId };
  if (unreadOnly) {
    where.isRead = false;
  }

  const skip = (page - 1) * limit;
  const [total, unreadCount, rows] = await Promise.all([
    prisma.notification.count({ where }),
    prisma.notification.count({ where: { recipientId: userId, isRead: false } }),
    prisma.notification.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
    }),
  ]);

  return {
    notifications: rows,
    unreadCount,
    pagination: {
      page,
      limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / limit),
    },
  };
}

/**
 * Returns unread notification count for the authenticated user.
 */
async function getUnreadNotificationCount(userId) {
  const unreadCount = await prisma.notification.count({
    where: {
      recipientId: userId,
      isRead: false,
    },
  });

  return { unreadCount };
}

/**
 * Marks a specific notification as read after verifying recipient ownership.
 */
async function markNotificationAsRead({ notificationId, userId }) {
  const notification = await prisma.notification.findUnique({
    where: { id: notificationId },
  });

  if (!notification) {
    throw new AppError('Notification not found', 404);
  }

  if (notification.recipientId !== userId) {
    throw new AppError('You do not have permission to access this notification', 403);
  }

  if (notification.isRead) {
    return notification;
  }

  return prisma.notification.update({
    where: { id: notificationId },
    data: {
      isRead: true,
      readAt: new Date(),
    },
  });
}

/**
 * Marks all unread notifications as read for the authenticated user.
 */
async function markAllNotificationsAsRead(userId) {
  const result = await prisma.notification.updateMany({
    where: {
      recipientId: userId,
      isRead: false,
    },
    data: {
      isRead: true,
      readAt: new Date(),
    },
  });

  return { updatedCount: result.count || 0 };
}

module.exports = {
  createNotification,
  notifyRoleUsers,
  listUserNotifications,
  getUnreadNotificationCount,
  markNotificationAsRead,
  markAllNotificationsAsRead,
};
