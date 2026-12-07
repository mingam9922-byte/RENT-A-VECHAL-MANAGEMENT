import StatusBadge from '../common/StatusBadge';
import { VEHICLE_STATUSES } from '../../utils/constants';

const STATUS_BADGE_MAP = {
  [VEHICLE_STATUSES.AVAILABLE]: { label: 'Available', tone: 'olive' },
  RESERVED: { label: 'Reserved', tone: 'secondary' },
  [VEHICLE_STATUSES.RENTED]: { label: 'Rented', tone: 'secondary' },
  [VEHICLE_STATUSES.MAINTENANCE]: { label: 'Under Maintenance', tone: 'primary' },
  [VEHICLE_STATUSES.INACTIVE]: { label: 'Unavailable', tone: 'neutral' },
  UNAVAILABLE: { label: 'Unavailable', tone: 'neutral' },
};

export default function AvailabilityBadge({ status = VEHICLE_STATUSES.AVAILABLE, className = '' }) {
  const config = STATUS_BADGE_MAP[status] || { label: status || 'Unknown', tone: 'neutral' };
  return (
    <StatusBadge
      status={status}
      label={config.label}
      tone={config.tone}
      className={className}
    />
  );
}
