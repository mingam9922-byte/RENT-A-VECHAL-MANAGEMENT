import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Calculator, RefreshCw } from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import PageHeader from '../../components/layout/PageHeader';
import {
  Button,
  EmptyState,
  ErrorMessage,
  LoadingSpinner,
  SuccessMessage,
} from '../../components/common';
import { BookingStatus } from '../../components/bookings';
import bookingService from '../../services/booking.service';
import returnService from '../../services/return.service';
import { ROLES } from '../../utils/constants';
import { formatCurrencyExact, formatShopDateTime } from '../../utils/formatters';
import { extractApiErrorMessage } from '../../utils/validators';

export default function ShopkeeperLateReturnsPage() {
  const [overdueOrReturned, setOverdueOrReturned] = useState([]);
  const [calculatedPenalties, setCalculatedPenalties] = useState({});
  const [isLoading, setIsLoading] = useState(true);
  const [calculatingId, setCalculatingId] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const loadLateCandidates = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const [activeRes, completedRes] = await Promise.all([
        bookingService.getShopkeeperBookings({ bookingStatus: 'ACTIVE', limit: 50 }),
        bookingService.getShopkeeperBookings({ bookingStatus: 'COMPLETED', limit: 30 }),
      ]);

      const now = Date.now();
      const overdueActive = (activeRes?.data?.bookings || []).filter(
        (b) => new Date(b.returnDateTime).getTime() < now
      );
      const lateCompleted = (completedRes?.data?.bookings || []).filter(
        (b) =>
          b.actualReturnDateTime &&
          new Date(b.actualReturnDateTime).getTime() > new Date(b.returnDateTime).getTime()
      );

      setOverdueOrReturned([...overdueActive, ...lateCompleted]);
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Unable to load late return records.'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLateCandidates();
  }, [loadLateCandidates]);

  const handleCalculatePenalty = async (booking) => {
    setErrorMessage('');
    setSuccessMessage('');
    setCalculatingId(booking.id);

    try {
      const res = await returnService.calculateLatePenalty(booking.id, {
        actualReturnTime: booking.actualReturnDateTime || new Date().toISOString(),
      });
      const penalty = res?.data?.latePenalty;
      if (penalty) {
        setCalculatedPenalties((prev) => ({ ...prev, [booking.id]: penalty }));
        setSuccessMessage(
          `Recorded late penalty for ${booking.bookingNumber}: ${formatCurrencyExact(penalty.finalPenalty)} (${penalty.billableLateHours} billable hrs @ ${formatCurrencyExact(penalty.hourlyRate)}/hr).`
        );
      }
    } catch (error) {
      setErrorMessage(
        extractApiErrorMessage(error, 'Unable to calculate late penalty on backend.')
      );
    } finally {
      setCalculatingId(null);
    }
  };

  return (
    <DashboardLayout role={ROLES.SHOPKEEPER}>
      <PageHeader
        eyebrow="Overdue Management"
        title="Late Return & Penalties"
        subtitle="Review overdue rentals and trigger backend penalty calculations using configured hourly penalty & grace period rules."
        actions={
          <Button variant="outline" size="sm" onClick={loadLateCandidates}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </Button>
        }
      />

      {errorMessage ? <ErrorMessage title="Penalty Error" message={errorMessage} className="mb-4" /> : null}
      {successMessage ? <SuccessMessage title="Calculated" message={successMessage} className="mb-4" /> : null}

      {isLoading ? (
        <LoadingSpinner fullPage label="Checking overdue and late bookings..." />
      ) : overdueOrReturned.length === 0 ? (
        <EmptyState
          icon={AlertTriangle}
          title="No overdue or late returns"
          description="Overdue active trips and late completed returns will appear here automatically."
        />
      ) : (
        <div className="space-y-4">
          {overdueOrReturned.map((b) => {
            const penalty = calculatedPenalties[b.id];
            return (
              <article key={b.id} className="editorial-card space-y-3 p-5 text-xs">
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border pb-3">
                  <div>
                    <p className="font-medium text-text-dark">
                      {b.bookingNumber} &middot; {b.customer?.fullName || `#${b.customerId}`}
                    </p>
                    <p className="text-text-muted">
                      {b.vehicle?.vehicleName} ({b.vehicle?.registrationNumber})
                    </p>
                  </div>
                  <BookingStatus status={b.bookingStatus} />
                </div>

                <div className="grid gap-2 sm:grid-cols-2">
                  <p className="text-text-muted">
                    Scheduled Return:{' '}
                    <strong className="text-text-dark">{formatShopDateTime(b.returnDateTime)}</strong>
                  </p>
                  <p className="text-text-muted">
                    Actual Return:{' '}
                    <strong className="text-primary">
                      {b.actualReturnDateTime ? formatShopDateTime(b.actualReturnDateTime) : 'Still out'}
                    </strong>
                  </p>
                </div>

                {penalty ? (
                  <div className="rounded-sm border border-primary/30 bg-primary-soft p-3 text-text-dark">
                    Late by {penalty.lateMinutes} mins ({penalty.billableLateHours} billable hrs @{' '}
                    {formatCurrencyExact(penalty.hourlyRate)}/hr) &rarr; Final Penalty:{' '}
                    <strong>{formatCurrencyExact(penalty.finalPenalty)}</strong> ({penalty.status})
                  </div>
                ) : (
                  <div className="flex justify-end">
                    <Button
                      variant="primary"
                      size="sm"
                      loading={calculatingId === b.id}
                      onClick={() => handleCalculatePenalty(b)}
                    >
                      <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
                      Calculate &amp; Record Penalty
                    </Button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </DashboardLayout>
  );
}
