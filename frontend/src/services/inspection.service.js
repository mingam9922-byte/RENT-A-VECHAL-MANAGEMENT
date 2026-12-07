import api from './api';

async function createInspection({ bookingId, inspectionType, overallCondition, inspectionNotes }) {
  const response = await api.post('/shopkeeper/damage-inspections', {
    bookingId: Number(bookingId),
    inspectionType,
    overallCondition,
    ...(inspectionNotes ? { inspectionNotes } : {}),
  });
  return response.data;
}

async function uploadInspectionImages(inspectionId, { imageType, imageCategory = 'GENERAL', files = [] }) {
  const formData = new FormData();
  formData.append('imageType', imageType);
  formData.append('imageCategory', imageCategory);
  files.forEach((file) => {
    formData.append('images', file);
  });

  const response = await api.post(`/shopkeeper/damage-inspections/${inspectionId}/images`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
}

async function analyzeInspection(inspectionId, payload = {}) {
  const response = await api.post(`/shopkeeper/damage-inspections/${inspectionId}/analyze`, payload);
  return response.data;
}

async function listDamageReports(params = {}) {
  const cleaned = {};
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      cleaned[key] = value;
    }
  });
  const response = await api.get('/shopkeeper/damage-reports', { params: cleaned });
  return response.data;
}

async function decideDamageReport(reportId, { decision, approvedDeduction = 0, reason }) {
  const response = await api.patch(`/shopkeeper/damage-reports/${reportId}/decision`, {
    decision,
    approvedDeduction: Number(approvedDeduction),
    reason,
  });
  return response.data;
}

export const inspectionService = {
  createInspection,
  uploadInspectionImages,
  analyzeInspection,
  listDamageReports,
  decideDamageReport,
};

export default inspectionService;
