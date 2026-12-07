import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  Calendar,
  CalendarCheck,
  Clock,
  Clock3,
  CreditCard,
  QrCode,
  RefreshCw,
  Search,
  XCircle,
} from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import PageHeader from '../../components/layout/PageHeader';
import {
  Button,
  EmptyState,
  ErrorMessage,
  Input,
  LoadingSpinner,
  Pagination,
} from '../../components/common';
import {
  BookingStatus,
  CancellationDialog,
  ExtensionRequest,
} from '../../components/bookings';
import { PaymentStatus } from '../../components/payments';
import { VehicleImage } from '../../components/vehicles';
import bookingService from '../../services/booking.service';
import paymentService from '../../services/payment.service';
import notificationService from '../../services/notification.service';
import { ROLES } from '../../utils/constants';
import {
  formatCurrencyExact,
  formatRentalUnit,
  formatShopDateTime,
  getVehiclePrimaryImage,
} from '../../utils/formatters';
import { extractApiErrorMessage } from '../../utils/validators';

const FILTER_TABS = [
  { key: 'ALL', label: 'All', category: '', status: '' },
  { key: 'UPCOMING', label: 'Upcoming', category: 'UPCOMING', status: '' },
  { key: 'CONFIRMED', label: 'Confirmed', category: '', status: 'CONFIRMED' },
  { key: 'ACTIVE', label: 'Active', category: 'ACTIVE', status: '' },
  { key: 'COMPLETED', label: 'Completed', category: 'COMPLETED', status: '' },
  { key: 'CANCELLED', label: 'Cancelled', category: 'CANCELLED', status: '' },
  { key: 'PENDING_PAYMENT', label: 'Pending Payment', category: '', status: 'PENDING_PAYMENT' },
];

export default function CustomerBookingsPage() {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const selectedVehicleId = searchParams.get('vehicleId');
  const selectedVehicle = location.state?.selectedVehicle || null;

  const [activeTabKey, setActiveTabKey] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [page, setPage] = useState(1);

  const [bookings, setBookings] = useState([]);
  const [paymentsByBooking, setPaymentsByBooking] = useState({});
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [notifications, setNotifications] = useState([]);

  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const [cancelTarget, setCancelTarget] = useState(null);
  const [extendTarget, setExtendTarget] = useState(null);

  const activeTab = FILTER_TABS.find((t) => t.key === activeTabKey) || FILTER_TABS[0];

  const loadBookingsAndReminders = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');

    try {
      const [bookingsRes, paymentsRes, notificationsRes] = await Promise.all([
        bookingService.getMyBookings({
          category: activeTab.category || undefined,
          status: activeTab.status || undefined,
          page,
          limit: 12,
        }),
        paymentService.getMyPayments({ limit: 50 }).catch(() => null),
        notificationService.listMyNotifications({ limit: 4, unreadOnly: true }).catch(() => null),
      ]);

      const payload = bookingsRes?.data || {};
      setBookings(payload.bookings || []);
      setPagination(payload.pagination || { page, limit: 12, total: 0, totalPages: 1 });

      const paymentList = paymentsRes?.data?.payments || [];
      const map = {};
      paymentList.forEach((item) => {
        if (!map[item.bookingId] || item.paymentStatus === 'SUCCESS') {
          map[item.bookingId] = item;
        }
      });
      setPaymentsByBooking(map);
      setNotifications(notificationsRes?.data?.notifications || []);
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Unable to load your bookings.'));
      setBookings([]);
    } finally {
      setIsLoading(false);
    }
  }, [activeTab.category, activeTab.status, page]);

  useEffect(() => {
    loadBookingsAndReminders();
  }, [loadBookingsAndReminders]);

  const filteredBookings = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return bookings.filter((booking) => {
      if (query) {
        const numberMatch = (booking.bookingNumber || '').toLowerCase().includes(query);
        const idMatch = String(booking.id) === query;
        const vehicleNameMatch = (booking.vehicle?.vehicleName || '').toLowerCase().includes(query);
        const modelMatch = `${booking.vehicle?.brand || ''} ${booking.vehicle?.model || ''}`
          .toLowerCase()
          .includes(query);
        if (!numberMatch && !idMatch && !vehicleNameMatch && !modelMatch) {
          return false;
        }
      }

      if (dateFilter) {
        const pickupLocal = (booking.pickupDateTimeLocal || booking.pickupDateTime || '').slice(
          0,
          10
        );
        const returnLocal = (booking.returnDateTimeLocal || booking.returnDateTime || '').slice(
          0,
          10
        );
        if (pickupLocal !== dateFilter && returnLocal !== dateFilter) {
          return false;
        }
      }

      return true;
    });
  }, [bookings, searchQuery, dateFilter]);

  const handleMarkNotificationRead = async (notifId) => {
    try {
      await notificationService.markAsRead(notifId);
      setNotifications((prev) => prev.filter((item) => item.id !== notifId));
    } catch {
      // Non-blocking
    }
  };

  return (
    <DashboardLayout role={ROLES.CUSTOMER}>
      {selectedVehicleId ? (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-sm border border-primary/35 bg-primary-soft px-4 py-3 text-sm text-text-dark">
          <div className="flex items-center gap-2.5">
            <CalendarCheck className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <p>
              Ready to reserve{' '}
              <strong>
                {selectedVehicle
                  ? selectedVehicle.vehicleName ||
                    `${selectedVehicle.brand} ${selectedVehicle.model}`
                  : `Vehicle #${selectedVehicleId}`}
              </strong>
              ?
            </p>
          </div>
          <Link to={`/booking/${selectedVehicleId}`}>
            <Button variant="primary" size="sm">
              Start Booking Flow
            </Button>
          </Link>
        </div>
      ) : null}

      <PageHeader
        eyebrow="Customer Bookings"
        title="My Bookings"
        subtitle="Search, filter, pay pending reservations, access pickup QR passes, request extensions, or cancel bookings."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={loadBookingsAndReminders}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Refresh
            </Button>
            <Link to="/vehicles">
              <Button variant="primary" size="sm">
                Browse Vehicles
              </Button>
            </Link>
          </div>
        }
      />

      {notifications.length > 0 ? (
        <section className="mb-6 space-y-2">
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-secondary">
            <Bell className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Recent Reminders</span>
          </div>
          <div className="grid gap-2">
            {notifications.map((notif) => (
              <div
                key={notif.id}
                className="flex flex-wrap items-start justify-between gap-3 rounded-sm border border-secondary/35 bg-secondary-soft px-4 py-2.5 text-xs text-text-dark"
              >
                <div>
                  <span className="font-medium">{notif.title}: </span>
                  <span className="text-text-muted">{notif.message}</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleMarkNotificationRead(notif.id)}
                  className="font-medium text-secondary underline hover:text-text-dark"
                >
                  Dismiss
                </button>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* Status Tabs + Search & Date Filter */}
      <div className="mb-6 space-y-4">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Booking status filters">
          {FILTER_TABS.map((tab) => {
            const isActive = activeTabKey === tab.key;
            return (
              <Button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={isActive}
                variant={isActive ? 'primary' : 'outline'}
                size="sm"
                onClick={() => {
                  setActiveTabKey(tab.key);
                  setPage(1);
                }}
              >
                {tab.label}
              </Button>
            );
          })}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search by Booking ID (BK-...) or vehicle..."
              aria-label="Search bookings"
              className="h-11 w-full rounded-sm border border-border bg-surface pl-9 pr-3 text-sm text-text-dark placeholder:text-text-muted focus:border-primary focus:outline-none"
            />
          </div>

          <Input
            type="date"
            aria-label="Filter by pickup or return date"
            value={dateFilter}
            onChange={(event) => setDateFilter(event.target.value)}
          />

          {(searchQuery || dateFilter) && (
            <div className="flex items-center">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearchQuery('');
                  setDateFilter('');
                }}
              >
                Clear Search &amp; Date
              </Button>
            </div>
          )}
        </div>
      </div>

      {errorMessage ? <ErrorMessage title="Load Issue" message={errorMessage} className="mb-6" /> : null}

      {isLoading ? (
        <LoadingSpinner fullPage label="Loading your bookings..." />
      ) : filteredBookings.length === 0 ? (
        <EmptyState
          icon={CalendarCheck}
          title="No matching bookings found"
          description="No bookings match the selected status tab, search query, or date."
          action={
            <Link to="/vehicles">
              <Button variant="primary" size="sm">
                Explore Vehicles
              </Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {filteredBookings.map((booking) => {
            const vehicle = booking.vehicle || {};
            const payment = paymentsByBooking[booking.id] || null;
            const vehicleTitle =
              vehicle.vehicleName ||
              `${vehicle.brand || ''} ${vehicle.model || ''}`.trim() ||
              `Vehicle #${booking.vehicleId}`;

            const canPay = booking.bookingStatus === 'PENDING_PAYMENT';
            const canCancel =
              booking.bookingStatus === 'PENDING_PAYMENT' ||
              booking.bookingStatus === 'CONFIRMED';
            const canExtend = booking.bookingStatus === 'ACTIVE';

            return (
              <article key={booking.id} className="editorial-card space-y-4 p-5">
                <div className="flex flex-col gap-4 sm:flex-row">
                  <div className="w-full sm:w-40 shrink-0">
                    <VehicleImage
                      src={getVehiclePrimaryImage(vehicle)}
                      alt={vehicleTitle}
                      vehicleType={vehicle.vehicleType}
                    />
                  </div>

                  <div className="flex-1 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-medium uppercase tracking-wider text-text-muted">
                          #{booking.id} &middot; {booking.bookingNumber}
                        </p>
                        <h2 className="mt-0.5 text-lg font-medium text-text-dark">
                          {vehicleTitle}
                        </h2>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <BookingStatus status={booking.bookingStatus} />
                        <PaymentStatus status={payment?.paymentStatus || booking.paymentStatus} />
                      </div>
                    </div>

                    <div className="grid gap-2 text-xs text-text-muted sm:grid-cols-2 lg:grid-cols-3">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                        <span>Pickup: {formatShopDateTime(booking.pickupDateTime)}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 text-secondary" aria-hidden="true" />
                        <span>Return: {formatShopDateTime(booking.returnDateTime)}</span>
                      </div>
                      <div>
                        Duration:{' '}
                        <strong className="text-text-dark">
                          {booking.durationUnits} {formatRentalUnit(booking.rentalDuration)}
                          {booking.durationUnits === 1 ? '' : 's'}
                        </strong>
                      </div>
                    </div>

                    <div className="grid gap-2 rounded-sm border border-border bg-background px-3.5 py-2.5 text-xs sm:grid-cols-4">
                      <div>
                        <span className="text-text-muted">Rental: </span>
                        <strong className="text-text-dark">
                          {formatCurrencyExact(
                            payment ? payment.rentalAmount : booking.estimatedRentalAmount
                          )}
                        </strong>
                      </div>
                      <div>
                        <span className="text-text-muted">GST: </span>
                        <strong className="text-text-dark">
                          {payment ? formatCurrencyExact(payment.gstAmount) : 'At checkout'}
                        </strong>
                      </div>
                      <div>
                        <span className="text-text-muted">Deposit: </span>
                        <strong className="text-olive">
                          {formatCurrencyExact(
                            payment ? payment.depositAmount : vehicle.securityDeposit || 0
                          )}
                        </strong>
                      </div>
                      <div>
                        <span className="text-text-muted">Total Paid: </span>
                        <strong className="text-primary">
                          {payment ? formatCurrencyExact(payment.totalAmount) : 'Pending'}
                        </strong>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-3">
                  <Link to={`/customer/bookings/${booking.id}`}>
                    <Button variant="outline" size="sm">
                      {booking.bookingStatus === 'CONFIRMED' ? (
                        <>
                          <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                          Details &amp; QR
                        </>
                      ) : (
                        <>
                          View Details
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </>
                      )}
                    </Button>
                  </Link>

                  {canPay ? (
                    <Link to={`/checkout/${booking.id}`}>
                      <Button variant="primary" size="sm">
                        <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                        Complete Payment
                      </Button>
                    </Link>
                  ) : null}

                  {canExtend ? (
                    <Button variant="outline" size="sm" onClick={() => setExtendTarget(booking)}>
                      <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
                      Extend
                    </Button>
                  ) : null}

                  {canCancel ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCancelTarget({ booking, payment })}
                    >
                      <XCircle className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                      Cancel
                    </Button>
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

      <CancellationDialog
        isOpen={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        booking={cancelTarget?.booking}
        payment={cancelTarget?.payment}
        onCancelled={loadBookingsAndReminders}
      />

      <ExtensionRequest
        isOpen={Boolean(extendTarget)}
        onClose={() => setExtendTarget(null)}
        booking={extendTarget}
        onExtended={loadBookingsAndReminders}
      />
    </DashboardLayout>
  );
}
