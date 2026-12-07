import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bike,
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  QrCode,
  RefreshCw,
  RotateCcw,
  Wrench,
} from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import PageHeader from '../../components/layout/PageHeader';
import {
  Button,
  EmptyState,
  ErrorMessage,
  LoadingSpinner,
} from '../../components/common';
import { BookingStatus } from '../../components/bookings';
import shopkeeperService from '../../services/shopkeeper.service';
import { ROLES } from '../../utils/constants';
import { formatShopDateTime } from '../../utils/formatters';
import { extractApiErrorMessage } from '../../utils/validators';

export default function ShopkeeperDashboardPage() {
  const [overview, setOverview] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const loadDashboard = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const data = await shopkeeperService.getDashboardOverview();
      setOverview(data);
    } catch (error) {
      setErrorMessage(
        extractApiErrorMessage(error, 'Unable to load shopkeeper dashboard statistics.')
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const stats = overview?.stats || {
    totalVehicles: 0,
    availableVehicles: 0,
    reservedVehicles: 0,
    rentedVehicles: 0,
    maintenanceVehicles: 0,
    todaysPickupsCount: 0,
    todaysReturnsCount: 0,
    pendingReturnInspections: 0,
  };

  const kpiCards = [
    { label: 'Total Vehicles', value: stats.totalVehicles, icon: Bike, tone: 'text-text-dark bg-warm-grey/45' },
    { label: 'Available Vehicles', value: stats.availableVehicles, icon: CheckCircle2, tone: 'text-olive bg-olive-soft' },
    { label: 'Reserved Vehicles', value: stats.reservedVehicles, icon: CalendarClock, tone: 'text-secondary bg-secondary-soft' },
    { label: 'Currently Rented', value: stats.rentedVehicles, icon: Clock3, tone: 'text-secondary bg-secondary-soft' },
    { label: 'Under Maintenance', value: stats.maintenanceVehicles, icon: Wrench, tone: 'text-primary bg-primary-soft' },
    { label: "Today's Pickups", value: stats.todaysPickupsCount, icon: QrCode, tone: 'text-primary bg-primary-soft' },
    { label: "Today's Returns", value: stats.todaysReturnsCount, icon: RotateCcw, tone: 'text-olive bg-olive-soft' },
    { label: 'Pending Inspections', value: stats.pendingReturnInspections, icon: ClipboardCheck, tone: 'text-primary bg-primary-soft' },
  ];

  const todaysPickups = overview?.todaysPickups || [];
  const todaysReturns = overview?.todaysReturns || [];
  const recentBookings = overview?.recentBookings || [];

  return (
    <DashboardLayout role={ROLES.SHOPKEEPER}>
      <PageHeader
        eyebrow="Single Rental Shop Operations"
        title="Shopkeeper Dashboard"
        subtitle="Manage vehicle fleet readiness, scan customer QR passes, confirm pickups, inspect returns, and review damage deductions."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={loadDashboard} disabled={isLoading}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Refresh
            </Button>
            <Link to="/shopkeeper/qr-scanner">
              <Button variant="primary" size="sm">
                <QrCode className="h-4 w-4" aria-hidden="true" />
                Open QR Scanner
              </Button>
            </Link>
          </div>
        }
      />

      {errorMessage ? <ErrorMessage title="Dashboard Error" message={errorMessage} className="mb-6" /> : null}

      {isLoading ? (
        <LoadingSpinner fullPage label="Loading shopkeeper desk..." />
      ) : (
        <div className="space-y-8">
          {/* 8 Summary Cards */}
          <section aria-label="Shopkeeper KPIs" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {kpiCards.map((card) => {
              const Icon = card.icon;
              return (
                <div key={card.label} className="editorial-card flex items-start justify-between p-4">
                  <div>
                    <p className="text-xs font-medium text-text-muted">{card.label}</p>
                    <p className="mt-2 font-serif text-3xl text-text-dark">{card.value}</p>
                  </div>
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-sm border border-border ${card.tone}`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                </div>
              );
            })}
          </section>

          {/* Today's Important Tasks */}
          <section className="grid gap-6 lg:grid-cols-2">
            <div className="editorial-card space-y-4 p-5">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div>
                  <h2 className="font-serif text-lg text-text-dark">Today&apos;s Pickups</h2>
                  <p className="text-xs text-text-muted">Scheduled customer handovers today</p>
                </div>
                <Link to="/shopkeeper/bookings" className="text-xs font-medium text-primary hover:underline">
                  View all
                </Link>
              </div>

              {todaysPickups.length === 0 ? (
                <p className="text-xs text-text-muted">No pickups scheduled for today.</p>
              ) : (
                <div className="space-y-2.5">
                  {todaysPickups.map((b) => (
                    <div
                      key={b.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-border bg-background p-3 text-xs"
                    >
                      <div>
                        <p className="font-medium text-text-dark">
                          {b.bookingNumber} &middot; {b.customer?.fullName || 'Customer'}
                        </p>
                        <p className="text-text-muted">
                          {b.vehicle?.vehicleName || b.vehicle?.model} &middot;{' '}
                          {formatShopDateTime(b.pickupDateTime)}
                        </p>
                      </div>
                      <Link to="/shopkeeper/qr-scanner">
                        <Button variant="primary" size="sm">
                          Verify QR
                        </Button>
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="editorial-card space-y-4 p-5">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div>
                  <h2 className="font-serif text-lg text-text-dark">Today&apos;s Returns</h2>
                  <p className="text-xs text-text-muted">Active rentals scheduled back today</p>
                </div>
                <Link to="/shopkeeper/returns" className="text-xs font-medium text-primary hover:underline">
                  Return Desk
                </Link>
              </div>

              {todaysReturns.length === 0 ? (
                <p className="text-xs text-text-muted">No returns scheduled for today.</p>
              ) : (
                <div className="space-y-2.5">
                  {todaysReturns.map((b) => (
                    <div
                      key={b.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-border bg-background p-3 text-xs"
                    >
                      <div>
                        <p className="font-medium text-text-dark">
                          {b.bookingNumber} &middot; {b.customer?.fullName || 'Customer'}
                        </p>
                        <p className="text-text-muted">
                          {b.vehicle?.vehicleName || b.vehicle?.model} &middot; Due{' '}
                          {formatShopDateTime(b.returnDateTime)}
                        </p>
                      </div>
                      <Link to={`/shopkeeper/returns?bookingId=${b.id}`}>
                        <Button variant="secondary" size="sm">
                          Inspect Return
                        </Button>
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Recent Bookings */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-serif text-xl text-text-dark">Recent Shop Bookings</h2>
              <Link
                to="/shopkeeper/bookings"
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                Manage All Bookings
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            {recentBookings.length === 0 ? (
              <EmptyState
                icon={CalendarCheck}
                title="No bookings recorded yet"
                description="Customer bookings for this shop appear here automatically."
              />
            ) : (
              <div className="grid gap-3">
                {recentBookings.map((booking) => (
                  <article
                    key={booking.id}
                    className="editorial-card flex flex-wrap items-center justify-between gap-3 p-4 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-text-dark">{booking.bookingNumber}</span>
                        <BookingStatus status={booking.bookingStatus} />
                      </div>
                      <p className="text-text-muted">
                        Customer: {booking.customer?.fullName || `#${booking.customerId}`} &middot;{' '}
                        Vehicle: {booking.vehicle?.vehicleName || booking.vehicle?.model}
                      </p>
                      <p className="text-text-muted">
                        Pickup: {formatShopDateTime(booking.pickupDateTime)} &middot; Return:{' '}
                        {formatShopDateTime(booking.returnDateTime)}
                      </p>
                    </div>

                    <div className="flex gap-2">
                      {booking.bookingStatus === 'CONFIRMED' ? (
                        <Link to={`/shopkeeper/pickup/${booking.id}`}>
                          <Button variant="outline" size="sm">
                            Pickup Desk
                          </Button>
                        </Link>
                      ) : null}
                      {booking.bookingStatus === 'ACTIVE' ? (
                        <Link to={`/shopkeeper/returns?bookingId=${booking.id}`}>
                          <Button variant="outline" size="sm">
                            Return Desk
                          </Button>
                        </Link>
                      ) : null}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </DashboardLayout>
  );
}
