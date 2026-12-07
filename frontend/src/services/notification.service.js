import api from './api';

async function listMyNotifications(params = {}) {
  const cleaned = {};
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      cleaned[key] = value;
    }
  });
  const response = await api.get('/notifications', { params: cleaned });
  return response.data;
}

async function getUnreadCount() {
  const response = await api.get('/notifications/unread-count');
  return response.data;
}

async function markAsRead(notificationId) {
  const response = await api.patch(`/notifications/${notificationId}/read`);
  return response.data;
}

async function markAllAsRead() {
  const response = await api.patch('/notifications/read-all');
  return response.data;
}

export const notificationService = {
  listMyNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
};

export default notificationService;
