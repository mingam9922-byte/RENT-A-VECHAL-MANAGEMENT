import { useCallback, useEffect, useState } from 'react';
import { Clock3, RefreshCw } from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import PageHeader from '../../components/layout/PageHeader';
import { Button, EmptyState, ErrorMessage, LoadingSpinner, StatusBadge } from '../../components/common';
import { BookingStatus } from '../../components/bookings';
import adminService from '../../services/admin.service';
import { ROLES } from '../../utils/constants';
import { formatShopDateTime } from '../../utils/formatters';
import { extractApiErrorMessage } from '../../utils/validators';

export default function AdminActiveRentalsPage() {
  const [bookings, setBookings] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const loadActive = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const res = await adminService.getAdminBookings({
        bookingStatus: 'ACTIVE',
        limit: 50,
        sortOrder: 'asc',
      });
      setBookings(res?.data?.bookings || []);
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Unable to load active rentals.'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadActive();
  }, [loadActive]);

  return (
    <DashboardLayout role={ROLES.ADMIN}>
      <PageHeader
        eyebrow="Live Operations"
        title="Active Rentals"
        subtitle="Audit all vehicles currently checked out to customers and check scheduled return deadlines."
        actions={
          <Button variant="outline" size="sm" onClick={loadActive}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </Button>
        }
      />

      {errorMessage ? <ErrorMessage title="Load Error" message={errorMessage} className="mb-6" /> : null}

      {isLoading ? (
        <LoadingSpinner fullPage label="Loading active rentals..." />
      ) : bookings.length === 0 ? (
        <EmptyState icon={Clock3} title="No active rentals" description="No vehicles are out on rent right now." />
      ) : (
        <div className="space-y-3">
          {bookings.map((b) => {
            const isOverdue = new Date(b.returnDateTime).getTime() < Date.now();
            return (
              <article key={b.id} className="editorial-card flex flex-wrap items-center justify-between gap-3 p-5 text-xs">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-text-dark">{b.bookingNumber}</span>
                    <BookingStatus status={b.bookingStatus} />
                    <StatusBadge
                      label={isOverdue ? 'Overdue' : 'On Schedule'}
                      tone={isOverdue ? 'primary' : 'olive'}
                    />
                  </div>
                  <p className="text-text-muted">
                    Customer: <strong>{b.customer?.fullName}</strong> &middot; Vehicle:{' '}
                    <strong>
                      {b.vehicle?.vehicleName} ({b.vehicle?.registrationNumber})
                    </strong>
                  </p>
                  <p className="text-text-muted">
                    Pickup: {formatShopDateTime(b.actualPickupDateTime || b.pickupDateTime)} &middot;
                    Scheduled Return: <strong>{formatShopDateTime(b.returnDateTime)}</strong>
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </DashboardLayout>
  );
}
