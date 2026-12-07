import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardCheck, Clock3, RefreshCw, RotateCcw } from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import PageHeader from '../../components/layout/PageHeader';
import {
  Button,
  EmptyState,
  ErrorMessage,
  LoadingSpinner,
  Modal,
} from '../../components/common';
import { BookingStatus } from '../../components/bookings';
import bookingService from '../../services/booking.service';
import { ROLES } from '../../utils/constants';
import { formatRentalUnit, formatShopDateTime } from '../../utils/formatters';
import { extractApiErrorMessage } from '../../utils/validators';

export default function ShopkeeperActiveRentalsPage() {
  const [bookings, setBookings] = useState([]);
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const loadActiveRentals = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const res = await bookingService.getShopkeeperBookings({
        bookingStatus: 'ACTIVE',
        limit: 50,
        sortOrder: 'asc',
      });
      setBookings(res?.data?.bookings || []);
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Unable to load active rentals.'));
      setBookings([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadActiveRentals();
  }, [loadActiveRentals]);

  return (
    <DashboardLayout role={ROLES.SHOPKEEPER}>
      <PageHeader
        eyebrow="Vehicles Out on Trip"
        title="Active Rentals"
        subtitle="Monitor currently rented bikes and scooters and launch return inspections as customers arrive back at the shop."
        actions={
          <Button variant="outline" size="sm" onClick={loadActiveRentals}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </Button>
        }
      />

      {errorMessage ? <ErrorMessage title="Load Error" message={errorMessage} className="mb-6" /> : null}

      {isLoading ? (
        <LoadingSpinner fullPage label="Loading active rentals..." />
      ) : bookings.length === 0 ? (
        <EmptyState
          icon={Clock3}
          title="No active rentals right now"
          description="Confirmed pickups transition here once the shopkeeper completes handover confirmation."
        />
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => {
            const isOverdue = new Date(booking.returnDateTime).getTime() < Date.now();
            return (
              <article key={booking.id} className="editorial-card space-y-4 p-5">
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border pb-3">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wider text-text-muted">
                      #{booking.id} &middot; {booking.bookingNumber}
                    </p>
                    <h2 className="mt-0.5 text-base font-medium text-text-dark">
                      {booking.vehicle?.vehicleName || booking.vehicle?.model} (
                      {booking.vehicle?.registrationNumber})
                    </h2>
                    <p className="text-xs text-text-muted">
                      Customer: <strong>{booking.customer?.fullName || `#${booking.customerId}`}</strong>
                      {booking.customer?.phone ? ` · ${booking.customer.phone}` : ''}
                    </p>
                  </div>

                  <BookingStatus status={booking.bookingStatus} />
                </div>

                <div className="grid gap-2 text-xs text-text-muted sm:grid-cols-3">
                  <div>
                    Pickup:{' '}
                    <strong className="text-text-dark">
                      {formatShopDateTime(booking.actualPickupDateTime || booking.pickupDateTime)}
                    </strong>
                  </div>
                  <div>
                    Scheduled Return:{' '}
                    <strong className={isOverdue ? 'text-primary' : 'text-text-dark'}>
                      {formatShopDateTime(booking.returnDateTime)}
                      {isOverdue ? ' (Overdue)' : ''}
                    </strong>
                  </div>
                  <div>
                    Duration:{' '}
                    <strong className="text-text-dark">
                      {booking.durationUnits} {formatRentalUnit(booking.rentalDuration)}
                      {booking.durationUnits === 1 ? '' : 's'}
                    </strong>
                  </div>
                </div>

                <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-3">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setSelectedBooking(booking)}
                  >
                    View Details
                  </Button>
                  <Link to={`/shopkeeper/damage-inspection/${booking.id}`}>
                    <Button variant="outline" size="sm">
                      <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      Damage Inspection
                    </Button>
                  </Link>
                  <Link to={`/shopkeeper/returns?bookingId=${booking.id}`}>
                    <Button variant="primary" size="sm">
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      Start Return Inspection
                    </Button>
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal
        isOpen={Boolean(selectedBooking)}
        onClose={() => setSelectedBooking(null)}
        title={`Active Rental — ${selectedBooking?.bookingNumber || ''}`}
      >
        {selectedBooking ? (
          <dl className="space-y-2 text-xs">
            <div className="flex justify-between">
              <dt className="text-text-muted">Customer</dt>
              <dd className="font-medium text-text-dark">{selectedBooking.customer?.fullName}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-text-muted">Phone</dt>
              <dd className="font-medium text-text-dark">{selectedBooking.customer?.phone || 'N/A'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-text-muted">Vehicle Reg No.</dt>
              <dd className="font-medium text-text-dark">
                {selectedBooking.vehicle?.registrationNumber}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-text-muted">Scheduled Return</dt>
              <dd className="font-medium text-text-dark">
                {formatShopDateTime(selectedBooking.returnDateTime)}
              </dd>
            </div>
          </dl>
        ) : null}
      </Modal>
    </DashboardLayout>
  );
}
