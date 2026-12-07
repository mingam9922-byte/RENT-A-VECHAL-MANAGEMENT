import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck, KeyRound, RefreshCw, RotateCcw } from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import PageHeader from '../../components/layout/PageHeader';
import {
  Button,
  EmptyState,
  ErrorMessage,
  Input,
  LoadingSpinner,
  Modal,
  Pagination,
} from '../../components/common';
import { BookingStatus } from '../../components/bookings';
import { PaymentStatus } from '../../components/payments';
import { VehicleImage } from '../../components/vehicles';
import bookingService from '../../services/booking.service';
import { ROLES } from '../../utils/constants';
import {
  formatCurrencyExact,
  formatShopDateTime,
  getTodayShopDateString,
  getVehiclePrimaryImage,
} from '../../utils/formatters';
import { extractApiErrorMessage } from '../../utils/validators';

const BOOKING_TABS = [
  { key: 'TODAYS_PICKUP', label: "Today's Pickup" },
  { key: 'UPCOMING', label: 'Upcoming Pickup' },
  { key: 'ACTIVE', label: 'Active Rental' },
  { key: 'COMPLETED', label: 'Completed' },
  { key: 'CANCELLED', label: 'Cancelled' },
  { key: 'ALL', label: 'All' },
];

export default function ShopkeeperBookingsPage() {
  const [activeTab, setActiveTab] = useState('UPCOMING');
  const [dateFilter, setDateFilter] = useState('');
  const [page, setPage] = useState(1);

  const [bookings, setBookings] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const todayStr = getTodayShopDateString();

  const loadBookings = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');

    let bookingStatusParam;
    let dateParam = dateFilter || undefined;

    if (activeTab === 'TODAYS_PICKUP') {
      bookingStatusParam = 'CONFIRMED';
      dateParam = todayStr;
    } else if (activeTab === 'UPCOMING') {
      bookingStatusParam = 'CONFIRMED';
    } else if (activeTab === 'ACTIVE') {
      bookingStatusParam = 'ACTIVE';
    } else if (activeTab === 'COMPLETED') {
      bookingStatusParam = 'COMPLETED';
    } else if (activeTab === 'CANCELLED') {
      bookingStatusParam = 'CANCELLED';
    }

    try {
      const response = await bookingService.getShopkeeperBookings({
        bookingStatus: bookingStatusParam,
        date: dateParam,
        page,
        limit: 12,
        sortOrder: activeTab === 'UPCOMING' || activeTab === 'TODAYS_PICKUP' ? 'asc' : 'desc',
      });
      const data = response?.data || {};
      setBookings(data.bookings || []);
      setPagination(data.pagination || { page, limit: 12, total: 0, totalPages: 1 });
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Unable to load shopkeeper bookings.'));
      setBookings([]);
    } finally {
      setIsLoading(false);
    }
  }, [activeTab, dateFilter, page, todayStr]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const visibleBookings = useMemo(() => {
    if (activeTab === 'TODAYS_PICKUP') {
      return bookings.filter(
        (b) => (b.pickupDateTimeLocal || b.pickupDateTime || '').slice(0, 10) === todayStr
      );
    }
    return bookings;
  }, [bookings, activeTab, todayStr]);

  return (
    <DashboardLayout role={ROLES.SHOPKEEPER}>
      <PageHeader
        eyebrow="Counter Schedule"
        title="Shop Bookings"
        subtitle="Review upcoming pickups, active rentals, completed trips, and customer handover readiness."
        actions={
          <Button variant="outline" size="sm" onClick={loadBookings}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </Button>
        }
      />

      <div className="mb-6 space-y-4">
        <div className="flex flex-wrap gap-2">
          {BOOKING_TABS.map((tab) => (
            <Button
              key={tab.key}
              variant={activeTab === tab.key ? 'primary' : 'outline'}
              size="sm"
              onClick={() => {
                setActiveTab(tab.key);
                setPage(1);
              }}
            >
              {tab.label}
            </Button>
          ))}
        </div>

        <div className="max-w-xs">
          <Input
            label="Filter by Date"
            type="date"
            value={dateFilter}
            disabled={activeTab === 'TODAYS_PICKUP'}
            onChange={(e) => {
              setDateFilter(e.target.value);
              setPage(1);
            }}
          />
        </div>
      </div>

      {errorMessage ? <ErrorMessage title="Load Error" message={errorMessage} className="mb-6" /> : null}

      {isLoading ? (
        <LoadingSpinner fullPage label="Loading bookings..." />
      ) : visibleBookings.length === 0 ? (
        <EmptyState
          icon={CalendarCheck}
          title="No bookings in this view"
          description="No shopkeeper bookings matched the selected filter."
        />
      ) : (
        <div className="space-y-4">
          {visibleBookings.map((booking) => {
            const vehicle = booking.vehicle || {};
            const customer = booking.customer || {};
            const vehicleTitle =
              vehicle.vehicleName || `${vehicle.brand || ''} ${vehicle.model || ''}`.trim();

            return (
              <article key={booking.id} className="editorial-card space-y-4 p-5">
                <div className="flex flex-col gap-4 sm:flex-row">
                  <div className="w-full sm:w-36 shrink-0">
                    <VehicleImage
                      src={getVehiclePrimaryImage(vehicle)}
                      alt={vehicleTitle}
                      vehicleType={vehicle.vehicleType}
                    />
                  </div>

                  <div className="flex-1 space-y-2">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-medium uppercase tracking-wider text-text-muted">
                          #{booking.id} &middot; {booking.bookingNumber}
                        </p>
                        <h2 className="text-base font-medium text-text-dark">{vehicleTitle}</h2>
                        <p className="text-xs text-text-muted">
                          Customer: <strong>{customer.fullName || `#${booking.customerId}`}</strong>
                          {customer.phone ? ` · ${customer.phone}` : ''}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <BookingStatus status={booking.bookingStatus} />
                        <PaymentStatus status={booking.paymentStatus} />
                      </div>
                    </div>

                    <p className="text-xs text-text-muted">
                      Pickup: <strong className="text-text-dark">{formatShopDateTime(booking.pickupDateTime)}</strong>{' '}
                      &middot; Return:{' '}
                      <strong className="text-text-dark">{formatShopDateTime(booking.returnDateTime)}</strong>
                    </p>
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

                  {booking.bookingStatus === 'CONFIRMED' ? (
                    <Link to={`/shopkeeper/pickup/${booking.id}`}>
                      <Button variant="primary" size="sm">
                        <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                        Pickup Verification
                      </Button>
                    </Link>
                  ) : null}

                  {booking.bookingStatus === 'ACTIVE' ? (
                    <Link to={`/shopkeeper/returns?bookingId=${booking.id}`}>
                      <Button variant="secondary" size="sm">
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        Start Return Inspection
                      </Button>
                    </Link>
                  ) : null}
                </div>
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

      <Modal
        isOpen={Boolean(selectedBooking)}
        onClose={() => setSelectedBooking(null)}
        title={`Booking ${selectedBooking?.bookingNumber || ''}`}
      >
        {selectedBooking ? (
          <dl className="space-y-2 text-xs">
            <div className="flex justify-between">
              <dt className="text-text-muted">Customer</dt>
              <dd className="font-medium text-text-dark">
                {selectedBooking.customer?.fullName} ({selectedBooking.customer?.email})
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-text-muted">Phone</dt>
              <dd className="font-medium text-text-dark">
                {selectedBooking.customer?.phone || 'N/A'}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-text-muted">Vehicle</dt>
              <dd className="font-medium text-text-dark">
                {selectedBooking.vehicle?.vehicleName} ({selectedBooking.vehicle?.registrationNumber})
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-text-muted">Estimated Base Rental</dt>
              <dd className="font-medium text-text-dark">
                {formatCurrencyExact(selectedBooking.estimatedRentalAmount)}
              </dd>
            </div>
          </dl>
        ) : null}
      </Modal>
    </DashboardLayout>
  );
}
