import { Bike } from 'lucide-react';
import { VEHICLE_TYPES } from '../../utils/constants';

export default function VehicleImage({
  src,
  alt = 'Vehicle preview',
  vehicleType = VEHICLE_TYPES.BIKE,
  className = '',
}) {
  if (src) {
    return (
      <div className={`overflow-hidden rounded-sm border border-border bg-warm-grey/35 ${className}`}>
        <img src={src} alt={alt} className="h-48 w-full object-cover" loading="lazy" />
      </div>
    );
  }

  return (
    <div
      className={`flex h-48 w-full flex-col items-center justify-center gap-2 rounded-sm border border-border bg-warm-grey/45 px-4 text-center ${className}`}
    >
      <div className="flex h-11 w-11 items-center justify-center rounded-sm border border-border bg-surface text-primary">
        <Bike className="h-6 w-6" aria-hidden="true" />
      </div>
      <span className="text-xs font-medium uppercase tracking-wider text-text-muted">
        {vehicleType === VEHICLE_TYPES.SCOOTER ? 'City Scooter' : 'Commuter Bike'}
      </span>
    </div>
  );
}
