import { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';
import { VEHICLE_TYPES } from '../../utils/constants';
import { resolveVehicleImageUrl } from '../../services/vehicle.service';

function NeutralImageFallback({ vehicleType }) {
  const typeLabel = vehicleType === VEHICLE_TYPES.SCOOTER ? 'Scooter' : 'Motorcycle';

  return (
    <div
      className="flex h-full w-full flex-col items-center justify-center gap-2 bg-warm-grey/30 px-4 text-center"
      role="img"
      aria-label={`${typeLabel} image coming soon`}
    >
      <div className="flex h-11 w-11 items-center justify-center rounded-full border border-border bg-surface text-text-muted">
        <ImageOff className="h-5 w-5" aria-hidden="true" />
      </div>
      <span className="text-xs font-medium tracking-wide text-text-muted">
        Image coming soon
      </span>
    </div>
  );
}

export default function VehicleImage({
  src,
  alt = 'Two-wheeler photograph',
  vehicleType = VEHICLE_TYPES.BIKE,
  aspectClass = 'aspect-[16/10]',
  fit = 'contain',
  loading = 'lazy',
  className = '',
}) {
  const [hasError, setHasError] = useState(false);
  const resolvedSrc = resolveVehicleImageUrl(src);

  useEffect(() => {
    setHasError(false);
  }, [resolvedSrc]);

  const objectFitClass = fit === 'cover' ? 'object-cover' : 'object-contain p-2';

  return (
    <div
      className={`flex w-full items-center justify-center overflow-hidden rounded-sm border border-border bg-surface ${aspectClass} ${className}`}
    >
      {resolvedSrc && !hasError ? (
        <img
          src={resolvedSrc}
          alt={alt}
          loading={loading}
          decoding="async"
          onError={() => setHasError(true)}
          className={`h-full w-full ${objectFitClass} transition-transform duration-300 group-hover:scale-[1.02]`}
        />
      ) : (
        <NeutralImageFallback vehicleType={vehicleType} />
      )}
    </div>
  );
}
