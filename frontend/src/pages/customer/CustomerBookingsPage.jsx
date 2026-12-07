import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import {
  Bell,
  Calendar,
  CalendarCheck,
  Clock,
  Clock3,
  CreditCard,
  QrCode,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import PageHeader from '../../components/layout/PageHeader';
import {
  Button,
  EmptyState,
  ErrorMessage,
  LoadingSpinner,
  Pagination,
} from '../../components/common';
import {
  BookingStatus,
  CancellationDialog,
  ExtensionRequest,
} from '../../components/bookings';
import { PaymentStatus } from '../../components/payments';
import bookingService from '../../services/booking.service';
import paymentService from '../../services/payment.service';
import notificationService from '../../services/notification.service';
import { ROLES } from '../../utils/constants';
import {
  formatCurrencyExact,
  formatRentalUnit,
  formatShopDateTime,
} from '../../utils/formatters';
import { extractApiErrorMessage } from '../../utils/validators';

const CATEGORY_TABS = [
  { value: '', label: 'All Bookings' },
  { value: 'UPCOMING', label: 'Upcoming' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

export default function CustomerBookingsPage() {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const selectedVehicleId = searchParams.get('vehicleId');
  const selectedVehicle = location.state?.selectedVehicle || null;

  const [category, setCategory] = useState('');
  const [page, setPage] = useState(1);
  const [bookings, setBookings] = useState([]);
  const [paymentsByBooking, setPaymentsByBooking] = useState({});
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [notifications, setNotifications] = useState([]);

  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const [cancelTarget, setCancelTarget] = useState(null);
  const [extendTarget, setExtendTarget] = useState(null);

  const loadBookingsAndReminders = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');

    try {
      const [bookingsRes, paymentsRes, notificationsRes] = await Promise.all([
        bookingService.getMyBookings({
          category: category || undefined,
          page,
          limit: 8,
        }),
        paymentService.getMyPayments({ limit: 50 }).catch(() => null),
        notificationService.listMyNotifications({ limit: 5, unreadOnly: true }).catch(() => null),
      ]);

      const payload = bookingsRes?.data || {};
      setBookings(payload.bookings || []);
      setPagination(payload.pagination || { page, limit: 8, total: 0, totalPages: 1 });

      const paymentList = paymentsRes?.data?.payments || [];
      const map = {};
      paymentList.forEach((item) => {
        if (!map[item.bookingId] || item.paymentStatus === 'SUCCESS') {
          map[item.bookingId] = item;
        }
      });
      setPaymentsByBooking(map);

      const notifList = notificationsRes?.data?.notifications || [];
      setNotifications(notifList);
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Unable to load your bookings.'));
      setBookings([]);
    } finally {
      setIsLoading(false);
    }
  }, [category, page]);

  useEffect(() => {
    loadBookingsAndReminders();
  }, [loadBookingsAndReminders]);

  const handleMarkNotificationRead = async (notifId) => {
    try {
      await notificationService.markAsRead(notifId);
      setNotifications((prev) => prev.filter((item) => item.id !== notifId));
    } catch {
      // Ignore silent dismiss errors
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
        title="My Bookings & Reservations"
        subtitle="Track upcoming pickups, settle pending payments, view booking QR passes, extend active trips, or cancel reservations."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={loadBookingsAndReminders}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Refresh
            </Button>
            <Link to="/vehicles">
              <Button variant="primary" size="sm">
                Book Another Vehicle
              </Button>
            </Link>
          </div>
        }
      />

      {/* Live Booking Reminders & Notifications */}
      {notifications.length > 0 ? (
        <section className="mb-6 space-y-2">
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-secondary">
            <Bell className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Booking Reminders &amp; Updates</span>
          </div>

          <div className="grid gap-2.5">
            {notifications.map((notif) => (
              <div
                key={notif.id}
                className="flex flex-wrap items-start justify-between gap-3 rounded-sm border border-secondary/35 bg-secondary-soft px-4 py-3 text-xs text-text-dark"
              >
                <div>
                  <p className="font-medium">{notif.title}</p>
                  <p className="mt-0.5 text-text-muted">{notif.message}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleMarkNotificationRead(notif.id)}
                  className="shrink-0 font-medium text-secondary underline hover:text-text-dark"
                >
                  Dismiss
                </button>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* Category Filter Tabs */}
      <div className="mb-6 flex flex-wrap gap-2" role="tablist" aria-label="Booking categories">
        {CATEGORY_TABS.map((tab) => {
          const isActive = category === tab.value;
          return (
            <Button
              key={tab.label}
              type="button"
              role="tab"
              aria-selected={isActive}
              variant={isActive ? 'primary' : 'outline'}
              size="sm"
              onClick={() => {
                setCategory(tab.value);
                setPage(1);
              }}
            >
              {tab.label}
            </Button>
          );
        })}
      </div>

      {errorMessage ? <ErrorMessage title="Load Issue" message={errorMessage} className="mb-6" /> : null}

      {isLoading ? (
        <LoadingSpinner fullPage label="Loading your bookings..." />
      ) : bookings.length === 0 ? (
        <EmptyState
          icon={CalendarCheck}
          title="No bookings in this category"
          description="Browse available bikes and scooters to create your first reservation."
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
          {bookings.map((booking) => {
            const vehicle = booking.vehicle || {};
            const payment = paymentsByBooking[booking.id] || null;
            const vehicleTitle =
              vehicle.vehicleName ||
              `${vehicle.brand || ''} ${vehicle.model || ''}`.trim() ||
              `Vehicle #${booking.vehicleId}`;

            const canPay = booking.bookingStatus === 'PENDING_PAYMENT';
            const canViewQrOrConfirm =
              booking.bookingStatus === 'CONFIRMED' ||
              booking.bookingStatus === 'ACTIVE' ||
              booking.bookingStatus === 'COMPLETED';
            const canCancel =
              booking.bookingStatus === 'PENDING_PAYMENT' ||
              booking.bookingStatus === 'CONFIRMED';
            const canExtend = booking.bookingStatus === 'ACTIVE';

            return (
              <article key={booking.id} className="editorial-card space-y-4 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wider text-text-muted">
                      {booking.bookingNumber}
                    </p>
                    <h2 className="mt-0.5 text-lg font-medium text-text-dark">{vehicleTitle}</h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <BookingStatus status={booking.bookingStatus} />
                    <PaymentStatus status={payment?.paymentStatus || booking.paymentStatus} />
                  </div>
                </div>

                <div className="grid gap-3 text-xs text-text-muted sm:grid-cols-3">
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-primary" aria-hidden="true" />
                    <span>Pickup: {formatShopDateTime(booking.pickupDateTime)}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-secondary" aria-hidden="true" />
                    <span>Return: {formatShopDateTime(booking.returnDateTime)}</span>
                  </div>
                  <div>
                    <span>
                      Base Rate:{' '}
                      <strong className="text-text-dark">
                        {formatCurrencyExact(booking.estimatedRentalAmount)}
                      </strong>{' '}
                      ({booking.durationUnits} {formatRentalUnit(booking.rentalDuration)}
                      {booking.durationUnits === 1 ? '' : 's'})
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
                  <div className="text-xs text-text-muted">
                    {payment ? (
                      <span>
                        Total Paid:{' '}
                        <strong className="text-text-dark">
                          {formatCurrencyExact(payment.totalAmount)}
                        </strong>{' '}
                        (incl. GST &amp; {formatCurrencyExact(payment.depositAmount)} deposit)
                      </span>
                    ) : (
                      <span>
                        Security Deposit:{' '}
                        <strong className="text-olive">
                          {formatCurrencyExact(vehicle.securityDeposit || 0)}
                        </strong>
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {canPay ? (
                      <Link to={`/checkout/${booking.id}`}>
                        <Button variant="primary" size="sm">
                          <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                          Complete Payment
                        </Button>
                      </Link>
                    ) : null}

                    {canViewQrOrConfirm ? (
                      <Link to={`/booking/confirmation/${booking.id}`}>
                        <Button variant="secondary" size="sm">
                          <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                          {booking.bookingStatus === 'CONFIRMED'
                            ? 'Confirmation & QR'
                            : 'View Details'}
                        </Button>
                      </Link>
                    ) : null}

                    {canExtend ? (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setExtendTarget(booking)}
                      >
                        <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
                        Extend Time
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
        onCancelled={() => {
          loadBookingsAndReminders();
        }}
      />

      <ExtensionRequest
        isOpen={Boolean(extendTarget)}
        onClose={() => setExtendTarget(null)}
        booking={extendTarget}
        onExtended={() => {
          loadBookingsAndReminders();
        }}
      />
    </DashboardLayout>
  );
}
