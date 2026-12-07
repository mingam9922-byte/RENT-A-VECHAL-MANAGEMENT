import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, History, RefreshCw } from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import PageHeader from '../../components/layout/PageHeader';
import {
  Button,
  EmptyState,
  ErrorMessage,
  LoadingSpinner,
  Pagination,
} from '../../components/common';
import { BookingStatus } from '../../components/bookings';
import bookingService from '../../services/booking.service';
import { ROLES } from '../../utils/constants';
import { formatCurrencyExact, formatShopDateTime } from '../../utils/formatters';
import { extractApiErrorMessage } from '../../utils/validators';

export default function CustomerHistoryPage() {
  const [filterCategory, setFilterCategory] = useState('COMPLETED');
  const [page, setPage] = useState(1);
  const [bookings, setBookings] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const loadHistory = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const response = await bookingService.getMyBookings({
        category: filterCategory,
        page,
        limit: 8,
        sortOrder: 'desc',
      });
      const data = response?.data || {};
      setBookings(data.bookings || []);
      setPagination(data.pagination || { page, limit: 8, total: 0, totalPages: 1 });
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Unable to load booking history.'));
      setBookings([]);
    } finally {
      setIsLoading(false);
    }
  }, [filterCategory, page]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  return (
    <DashboardLayout role={ROLES.CUSTOMER}>
      <PageHeader
        eyebrow="Rental Archive"
        title="Booking History"
        subtitle="Review your completed trips and cancelled or expired bookings."
        actions={
          <Button variant="outline" size="sm" onClick={loadHistory}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </Button>
        }
      />

      <div className="mb-6 flex flex-wrap gap-2">
        {[
          { value: 'COMPLETED', label: 'Completed Rentals' },
          { value: 'CANCELLED', label: 'Cancelled & Expired' },
        ].map((tab) => (
          <Button
            key={tab.value}
            variant={filterCategory === tab.value ? 'primary' : 'outline'}
            size="sm"
            onClick={() => {
              setFilterCategory(tab.value);
              setPage(1);
            }}
          >
            {tab.label}
          </Button>
        ))}
      </div>

      {errorMessage ? <ErrorMessage title="Load Issue" message={errorMessage} className="mb-6" /> : null}

      {isLoading ? (
        <LoadingSpinner fullPage label="Loading booking history..." />
      ) : bookings.length === 0 ? (
        <EmptyState
          icon={History}
          title={
            filterCategory === 'COMPLETED'
              ? 'No completed trips yet'
              : 'No cancelled bookings recorded'
          }
          description="Your finished or cancelled reservations will be listed here with full settlement details."
        />
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => {
            const vehicle = booking.vehicle || {};
            const title =
              vehicle.vehicleName ||
              `${vehicle.brand || ''} ${vehicle.model || ''}`.trim() ||
              `Vehicle #${booking.vehicleId}`;

            return (
              <article
                key={booking.id}
                className="editorial-card flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-medium uppercase tracking-wider text-text-muted">
                      {booking.bookingNumber}
                    </span>
                    <BookingStatus status={booking.bookingStatus} />
                  </div>
                  <h2 className="text-base font-medium text-text-dark">{title}</h2>
                  <p className="text-xs text-text-muted">
                    {formatShopDateTime(booking.pickupDateTime)} &rarr;{' '}
                    {formatShopDateTime(booking.actualReturnDateTime || booking.returnDateTime)}
                  </p>
                  <p className="text-xs text-text-dark">
                    Base Rental:{' '}
                    <strong>{formatCurrencyExact(booking.estimatedRentalAmount)}</strong>
                  </p>
                </div>

                <Link to={`/customer/bookings/${booking.id}`}>
                  <Button variant="outline" size="sm">
                    Inspect Details
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                </Link>
              </article>
            );
          })}

          <Pagination
            currentPage={pagination.page || page}
            totalPages={pagination.totalPages || 1}
            onPageChange={setPage}
          />
        </div>
      )}
    </DashboardLayout>
  );
}
