import api from './api';

async function listMyNotifications(params = {}) {
  const response = await api.get('/notifications', { params });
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

export const notificationService = {
  listMyNotifications,
  getUnreadCount,
  markAsRead,
};

export default notificationService;
