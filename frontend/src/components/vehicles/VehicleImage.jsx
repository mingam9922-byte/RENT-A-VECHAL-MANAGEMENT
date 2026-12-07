import { useEffect, useState } from 'react';
import { VEHICLE_TYPES } from '../../utils/constants';
import { resolveVehicleImageUrl } from '../../services/vehicle.service';

function TwoWheelerPlaceholderIllustration({ vehicleType }) {
  const isScooter = vehicleType === VEHICLE_TYPES.SCOOTER;

  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-warm-grey/40 px-4 text-center">
      {isScooter ? (
        <svg
          viewBox="0 0 120 72"
          className="h-16 w-28"
          fill="none"
          aria-hidden="true"
        >
          <circle cx="28" cy="52" r="12" stroke="#242424" strokeWidth="3" fill="#FFFFFF" />
          <circle cx="90" cy="52" r="12" stroke="#242424" strokeWidth="3" fill="#FFFFFF" />
          <path
            d="M28 52 C28 38, 42 36, 54 36 L66 36 C68 48, 72 52, 82 52 M84 22 L76 48 M78 22 L88 22"
            stroke="#C96A4D"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M36 33 L56 33" stroke="#55521F" strokeWidth="4" strokeLinecap="round" />
        </svg>
      ) : (
        <svg
          viewBox="0 0 120 72"
          className="h-16 w-28"
          fill="none"
          aria-hidden="true"
        >
          <circle cx="26" cy="50" r="14" stroke="#242424" strokeWidth="3" fill="#FFFFFF" />
          <circle cx="94" cy="50" r="14" stroke="#242424" strokeWidth="3" fill="#FFFFFF" />
          <path
            d="M26 50 L48 30 L74 30 L94 50 M48 30 L60 50 L74 30 M74 30 L80 20 L88 20"
            stroke="#C96A4D"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M40 28 L56 28" stroke="#55521F" strokeWidth="4" strokeLinecap="round" />
        </svg>
      )}
      <span className="text-[11px] font-medium uppercase tracking-wider text-text-muted">
        {isScooter ? 'Scooter Photo Pending' : 'Motorcycle Photo Pending'}
      </span>
    </div>
  );
}

export default function VehicleImage({
  src,
  alt = 'Vehicle image',
  vehicleType = VEHICLE_TYPES.BIKE,
  aspectClass = 'aspect-[16/10]',
  className = '',
}) {
  const [hasError, setHasError] = useState(false);
  const resolvedSrc = resolveVehicleImageUrl(src);

  useEffect(() => {
    setHasError(false);
  }, [resolvedSrc]);

  return (
    <div
      className={`w-full overflow-hidden rounded-sm border border-border bg-warm-grey/30 ${aspectClass} ${className}`}
    >
      {resolvedSrc && !hasError ? (
        <img
          src={resolvedSrc}
          alt={alt}
          loading="lazy"
          onError={() => setHasError(true)}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
        />
      ) : (
        <TwoWheelerPlaceholderIllustration vehicleType={vehicleType} />
      )}
    </div>
  );
}
