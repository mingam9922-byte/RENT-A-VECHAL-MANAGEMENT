import api from './api';

/**
 * Releases or deducts the booking's held security deposit via POST /api/payments/deposit/refund/:bookingId.
 */
async function releaseSecurityDeposit(bookingId, { approvedDeductionAmount = 0, reason } = {}) {
  const response = await api.post(`/payments/deposit/refund/${bookingId}`, {
    approvedDeductionAmount: Number(approvedDeductionAmount),
    ...(reason ? { reason } : {}),
  });
  return response.data;
}

export const depositService = {
  releaseSecurityDeposit,
};

export default depositService;
