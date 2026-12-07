import api from './api';

/**
 * Strictly read-only audit trail query via GET /api/admin/audit-logs.
 */
async function listAuditLogs(params = {}) {
  const cleaned = {};
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') cleaned[k] = v;
  });
  const response = await api.get('/admin/audit-logs', { params: cleaned });
  return response.data;
}

export const auditService = {
  listAuditLogs,
};

export default auditService;
