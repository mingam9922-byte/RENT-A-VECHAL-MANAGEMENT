import StatusBadge from '../common/StatusBadge';
import { VEHICLE_STATUSES } from '../../utils/constants';

const VEHICLE_STATUS_CONFIG = {
  [VEHICLE_STATUSES.AVAILABLE]: { label: 'Available', tone: 'olive' },
  [VEHICLE_STATUSES.RENTED]: { label: 'Rented', tone: 'secondary' },
  [VEHICLE_STATUSES.MAINTENANCE]: { label: 'Maintenance', tone: 'primary' },
  [VEHICLE_STATUSES.INACTIVE]: { label: 'Inactive', tone: 'neutral' },
};

export default function VehicleStatus({ status = VEHICLE_STATUSES.AVAILABLE, className = '' }) {
  const config = VEHICLE_STATUS_CONFIG[status] || { label: status, tone: 'neutral' };
  return <StatusBadge status={status} label={config.label} tone={config.tone} className={className} />;
}
