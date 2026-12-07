import { Link } from 'react-router-dom';
import { Fuel, ShieldCheck } from 'lucide-react';
import { formatCurrency, formatEnumLabel } from '../../utils/formatters';
import Button from '../common/Button';
import VehicleImage from './VehicleImage';
import VehicleStatus from './VehicleStatus';

export default function VehicleCard({ vehicle, actionHref, actionLabel = 'View Details' }) {
  const {
    id,
    name,
    brand,
    model,
    vehicleType,
    fuelType,
    hourlyRate,
    dailyRate,
    securityDeposit,
    status,
    imageUrl,
    isSamplePreview,
    note,
  } = vehicle || {};

  const displayTitle = name || [brand, model].filter(Boolean).join(' ') || 'Two-Wheeler';
  const targetLink = actionHref || `/vehicles/${id || 'preview'}`;

  return (
    <article className="editorial-card flex flex-col justify-between p-4 transition-colors hover:border-warm-grey">
      <div>
        <div className="relative">
          <VehicleImage src={imageUrl} alt={displayTitle} vehicleType={vehicleType} />
          {isSamplePreview ? (
            <span className="absolute left-2.5 top-2.5 rounded-sm border border-secondary/40 bg-surface/95 px-2 py-0.5 text-[11px] font-medium text-text-dark">
              Static Design Preview
            </span>
          ) : null}
        </div>

        <div className="mt-4 flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-text-muted">
              {formatEnumLabel(vehicleType || 'BIKE')}
            </p>
            <h3 className="mt-0.5 text-lg font-medium text-text-dark">{displayTitle}</h3>
          </div>
          <VehicleStatus status={status} />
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

        {note ? <p className="mt-3 text-xs leading-relaxed text-text-muted">{note}</p> : null}
      </div>

      <div className="mt-5 flex items-end justify-between gap-3 border-t border-border pt-4">
        <div>
          <p className="text-xs text-text-muted">From</p>
          <p className="text-base font-medium text-text-dark">
            {formatCurrency(dailyRate ?? hourlyRate ?? 0)}
            <span className="text-xs font-normal text-text-muted">
              {dailyRate ? ' / day' : ' / hr'}
            </span>
          </p>
        </div>

        <Link to={targetLink}>
          <Button variant={isSamplePreview ? 'outline' : 'primary'} size="sm">
            {actionLabel}
          </Button>
        </Link>
      </div>
    </article>
  );
}
