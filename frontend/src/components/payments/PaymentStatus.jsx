import StatusBadge from '../common/StatusBadge';

const PAYMENT_TONES = {
  SUCCESS: { label: 'Paid (Verified)', tone: 'olive' },
  PAID: { label: 'Paid (Verified)', tone: 'olive' },
  CREATED: { label: 'Order Created', tone: 'secondary' },
  PENDING: { label: 'Payment Pending', tone: 'primary' },
  UNPAID: { label: 'Awaiting Payment', tone: 'primary' },
  FAILED: { label: 'Payment Failed', tone: 'primary' },
  REFUND_PENDING: { label: 'Refund Pending', tone: 'secondary' },
  PARTIALLY_REFUNDED: { label: 'Partially Refunded', tone: 'secondary' },
  REFUNDED: { label: 'Refunded', tone: 'neutral' },
};

export default function PaymentStatus({ status = 'UNPAID', className = '' }) {
  const config = PAYMENT_TONES[status] || { label: status, tone: 'neutral' };
  return (
    <StatusBadge
      status={status}
      label={config.label}
      tone={config.tone}
      className={className}
    />
  );
}
