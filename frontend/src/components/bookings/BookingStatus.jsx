import StatusBadge from '../common/StatusBadge';
import { BOOKING_STATUSES } from '../../utils/constants';

const BOOKING_STATUS_CONFIG = {
  [BOOKING_STATUSES.PENDING_PAYMENT]: { label: 'Pending Payment', tone: 'primary' },
  [BOOKING_STATUSES.CONFIRMED]: { label: 'Confirmed', tone: 'olive' },
  [BOOKING_STATUSES.ACTIVE]: { label: 'Active Ride', tone: 'secondary' },
  [BOOKING_STATUSES.COMPLETED]: { label: 'Completed', tone: 'olive' },
  [BOOKING_STATUSES.CANCELLED]: { label: 'Cancelled', tone: 'neutral' },
  [BOOKING_STATUSES.EXPIRED]: { label: 'Expired', tone: 'neutral' },
};

export default function BookingStatus({ status = BOOKING_STATUSES.PENDING_PAYMENT, className = '' }) {
  const config = BOOKING_STATUS_CONFIG[status] || { label: status, tone: 'neutral' };
  return <StatusBadge status={status} label={config.label} tone={config.tone} className={className} />;
}
