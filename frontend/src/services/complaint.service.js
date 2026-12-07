import api from './api';

/**
 * Fetches complaints submitted by the authenticated customer via GET /api/customer/complaints.
 */
async function listMyComplaints(params = {}) {
  const cleaned = {};
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      cleaned[key] = value;
    }
  });
  const response = await api.get('/customer/complaints', { params: cleaned });
  return response.data;
}

/**
 * Fetches full complaint details & message thread via GET /api/customer/complaints/:id.
 */
async function getComplaintById(complaintId) {
  const response = await api.get(`/customer/complaints/${complaintId}`);
  return response.data;
}

/**
 * Submits a new complaint with optional evidence image uploads via POST /api/customer/complaints.
 */
async function createComplaint({ bookingId, complaintCategory, subject, description, files = [] }) {
  const formData = new FormData();
  formData.append('bookingId', String(bookingId));
  formData.append('complaintCategory', complaintCategory);
  formData.append('subject', subject);
  formData.append('description', description);

  if (Array.isArray(files)) {
    files.forEach((file) => {
      formData.append('images', file);
    });
  }

  const response = await api.post('/customer/complaints', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
}

/**
 * Posts a customer reply to an active complaint via POST /api/customer/complaints/:id/reply.
 */
async function replyToComplaint(complaintId, { message, files = [] }) {
  const formData = new FormData();
  formData.append('message', message);
  if (Array.isArray(files)) {
    files.forEach((file) => {
      formData.append('images', file);
    });
  }

  const response = await api.post(`/customer/complaints/${complaintId}/reply`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
}

export const complaintService = {
  listMyComplaints,
  getComplaintById,
  createComplaint,
  replyToComplaint,
};

export default complaintService;
