import { Link } from 'react-router-dom';
import { Fuel, ShieldCheck } from 'lucide-react';
import {
  formatCurrency,
  formatEnumLabel,
  formatRentalUnit,
  getVehiclePrimaryImage,
} from '../../utils/formatters';
import Button from '../common/Button';
import VehicleImage from './VehicleImage';
import AvailabilityBadge from './AvailabilityBadge';

export default function VehicleCard({ vehicle, actionHref, actionLabel = 'View Details' }) {
  if (!vehicle) return null;

  const {
    id,
    vehicleName,
    brand,
    model,
    vehicleType,
    fuelType,
    rentalPrice,
    rentalDuration,
    securityDeposit,
    status,
  } = vehicle;

  const primaryImage = getVehiclePrimaryImage(vehicle);
  const displayTitle = vehicleName || [brand, model].filter(Boolean).join(' ') || 'Two-Wheeler';
  const typeWord = vehicleType === 'SCOOTER' ? 'scooter' : 'motorcycle';
  const imageAlt = `${[brand, model].filter(Boolean).join(' ') || displayTitle} ${typeWord}`.trim();
  const targetLink = actionHref || `/vehicles/${id}`;
  const isMaintenance = status === 'MAINTENANCE';

  return (
    <article className="editorial-card group flex flex-col justify-between p-4 transition-colors hover:border-warm-grey">
      <div>
        <VehicleImage src={primaryImage} alt={imageAlt} vehicleType={vehicleType} />

        <div className="mt-4 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-wider text-text-muted">
              {formatEnumLabel(vehicleType || 'BIKE')}
              {brand ? ` · ${brand}` : ''}
            </p>
            <h3 className="mt-0.5 truncate text-lg font-medium text-text-dark">{displayTitle}</h3>
            {model ? <p className="truncate text-xs text-text-muted">Model: {model}</p> : null}
          </div>

          <AvailabilityBadge status={status} className="shrink-0" />
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-text-muted">
          {fuelType ? (
            <span className="inline-flex items-center gap-1">
              <Fuel className="h-3.5 w-3.5 text-secondary" aria-hidden="true" />
              {formatEnumLabel(fuelType)}
            </span>
          ) : null}
          {securityDeposit !== undefined ? (
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5 text-olive" aria-hidden="true" />
              Deposit {formatCurrency(securityDeposit)}
            </span>
          ) : null}
        </div>
      </div>

      <div className="mt-5 flex items-end justify-between gap-3 border-t border-border pt-4">
        <div>
          <p className="text-xs text-text-muted">Rental rate</p>
          <p className="text-base font-medium text-text-dark">
            {formatCurrency(rentalPrice)}
            <span className="text-xs font-normal text-text-muted">
              {' '}
              / {formatRentalUnit(rentalDuration)}
            </span>
          </p>
        </div>

        <Link to={targetLink}>
          <Button variant={isMaintenance ? 'outline' : 'primary'} size="sm">
            {actionLabel}
          </Button>
        </Link>
      </div>
    </article>
  );
}
