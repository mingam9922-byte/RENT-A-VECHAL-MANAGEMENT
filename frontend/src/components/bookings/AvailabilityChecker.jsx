import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import vehicleService from '../../services/vehicle.service';
import { Button } from '../common';
import { formatCurrency, formatRentalUnit } from '../../utils/formatters';

export default function AvailabilityChecker({
  vehicle,
  pickupIso,
  returnIso,
  isScheduleValid,
  availabilityState,
  onCheckAvailability,
}) {
  const [alternatives, setAlternatives] = useState([]);
  const [loadingAlternatives, setLoadingAlternatives] = useState(false);

  const isUnavailable =
    availabilityState?.checked && availabilityState.available === false;

  useEffect(() => {
    let isMounted = true;

    async function fetchAlternativeVehicles() {
      if (!isUnavailable || !vehicle) {
        setAlternatives([]);
        return;
      }

      setLoadingAlternatives(true);
      try {
        const searchTerm = vehicle.model || vehicle.brand || '';
        const response = await vehicleService.getAvailableVehicles({
          search: searchTerm || undefined,
          vehicleType: vehicle.vehicleType,
          limit: 4,
        });
        const list = (response?.data?.vehicles || []).filter(
          (candidate) => candidate.id !== vehicle.id
        );
        if (isMounted) {
          setAlternatives(list.slice(0, 3));
        }
      } catch {
        if (isMounted) {
          setAlternatives([]);
        }
      } finally {
        if (isMounted) {
          setLoadingAlternatives(false);
        }
      }
    }

    fetchAlternativeVehicles();
    return () => {
      isMounted = false;
    };
  }, [isUnavailable, vehicle]);

  return (
    <section className="editorial-card space-y-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-medium text-text-dark">Live Vehicle Availability</h3>
          <p className="text-xs text-text-muted">
            Checks real-time reservations and maintenance schedule for this physical vehicle.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!isScheduleValid || availabilityState?.checking}
          onClick={onCheckAvailability}
        >
          {availabilityState?.checking ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              Checking...
            </>
          ) : (
            'Check Availability'
          )}
        </Button>
      </div>

      {!isScheduleValid ? (
        <p className="rounded-sm border border-border bg-background px-3.5 py-2.5 text-xs text-text-muted">
          Select a valid future pickup date/time and a later return date/time to check slot
          availability.
        </p>
      ) : null}

      {isScheduleValid && availabilityState?.checking ? (
        <div className="flex items-center gap-2 rounded-sm border border-border bg-background px-3.5 py-2.5 text-xs text-text-muted">
          <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden="true" />
          <span>Verifying slot {new Date(pickupIso).toLocaleString()} – {new Date(returnIso).toLocaleString()}...</span>
        </div>
      ) : null}

      {availabilityState?.error ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-sm border border-primary/40 bg-primary-soft px-3.5 py-3 text-xs text-text-dark"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <p>{availabilityState.error}</p>
        </div>
      ) : null}

      {availabilityState?.checked && !availabilityState.checking && !availabilityState.error ? (
        availabilityState.available ? (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-sm border border-olive/35 bg-olive-soft px-3.5 py-3 text-xs text-text-dark"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-olive" aria-hidden="true" />
            <div>
              <p className="font-medium text-olive">Vehicle is available for your selected time</p>
              <p className="mt-0.5 text-text-muted">
                {availabilityState.message || 'Slot open. Final concurrency lock is verified on submit.'}
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-sm border border-primary/40 bg-primary-soft px-3.5 py-3 text-xs text-text-dark"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <div>
                <p className="font-medium text-primary">
                  Sorry! This vehicle is already reserved during your selected time.
                </p>
                {availabilityState.message ? (
                  <p className="mt-0.5 text-text-muted">{availabilityState.message}</p>
                ) : null}
              </div>
            </div>

            {loadingAlternatives ? (
              <p className="text-xs text-text-muted">Searching alternative vehicles of the same model...</p>
            ) : alternatives.length > 0 ? (
              <div className="space-y-2 rounded-sm border border-border bg-background p-3.5">
                <p className="text-xs font-medium text-text-dark">
                  Available Alternative Two-Wheelers
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {alternatives.map((alt) => (
                    <Link
                      key={alt.id}
                      to={`/booking/${alt.id}`}
                      className="flex items-center justify-between rounded-sm border border-border bg-surface px-3 py-2 text-xs transition-colors hover:border-primary"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-text-dark">
                          {alt.vehicleName || `${alt.brand} ${alt.model}`}
                        </p>
                        <p className="text-[11px] text-text-muted">
                          {formatCurrency(alt.rentalPrice)} / {formatRentalUnit(alt.rentalDuration)}
                        </p>
                      </div>
                      <span className="ml-2 shrink-0 font-medium text-primary">Select</span>
                    </Link>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        )
      ) : null}
    </section>
  );
}
