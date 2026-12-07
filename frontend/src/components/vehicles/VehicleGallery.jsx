import { useEffect, useMemo, useState } from 'react';
import VehicleImage from './VehicleImage';
import { getVehicleGalleryImages } from '../../utils/formatters';
import { resolveVehicleImageUrl } from '../../services/vehicle.service';

export default function VehicleGallery({ vehicle }) {
  const imagePaths = useMemo(() => getVehicleGalleryImages(vehicle), [vehicle]);
  const [selectedIndex, setSelectedIndex] = useState(0);

  useEffect(() => {
    setSelectedIndex(0);
  }, [vehicle?.id]);

  const activeImage = imagePaths[selectedIndex] || '';
  const displayAlt = vehicle?.vehicleName || `${vehicle?.brand || ''} ${vehicle?.model || ''}`.trim();

  return (
    <div className="space-y-3">
      <VehicleImage
        src={activeImage}
        alt={displayAlt || 'Vehicle preview'}
        vehicleType={vehicle?.vehicleType}
        aspectClass="aspect-[16/10]"
      />

      {imagePaths.length > 1 ? (
        <div className="flex flex-wrap gap-2.5" role="list" aria-label="Vehicle thumbnails">
          {imagePaths.map((path, index) => {
            const isSelected = index === selectedIndex;
            const resolvedThumb = resolveVehicleImageUrl(path);
            return (
              <button
                key={`${path}-${index}`}
                type="button"
                onClick={() => setSelectedIndex(index)}
                aria-label={`View vehicle image ${index + 1}`}
                aria-current={isSelected ? 'true' : undefined}
                className={[
                  'h-16 w-24 overflow-hidden rounded-sm border bg-warm-grey/30 transition-colors',
                  isSelected
                    ? 'border-primary ring-2 ring-primary/30'
                    : 'border-border hover:border-warm-grey',
                ].join(' ')}
              >
                <img
                  src={resolvedThumb}
                  alt={`${displayAlt} thumbnail ${index + 1}`}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
