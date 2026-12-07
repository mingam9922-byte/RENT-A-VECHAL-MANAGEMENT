import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bike,
  CalendarCheck,
  CheckCircle2,
  Clock,
  CreditCard,
  LifeBuoy,
  RefreshCw,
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
import { VehicleImage } from '../../components/vehicles';
import { useAuth } from '../../context/AuthContext';
import customerService from '../../services/customer.service';
import { ROLES } from '../../utils/constants';
import {
  formatCurrencyExact,
  formatShopDateTime,
  getVehiclePrimaryImage,
} from '../../utils/formatters';
import { extractApiErrorMessage } from '../../utils/validators';

export default function CustomerDashboardPage() {
  const { user } = useAuth();
  const [overview, setOverview] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const loadDashboard = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const data = await customerService.getDashboardOverview();
      setOverview(data);
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Unable to load dashboard summary.'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const stats = overview?.stats || {
    totalBookings: 0,
    activeRentals: 0,
    upcomingBookings: 0,
    completedRentals: 0,
    pendingRefunds: 0,
  };

  const recentBookings = overview?.recentBookings || [];

  const summaryCards = [
    {
      label: 'Total Bookings',
      value: stats.totalBookings,
      icon: CalendarCheck,
      toneClass: 'text-primary bg-primary-soft border-primary/25',
    },
    {
      label: 'Active Rentals',
      value: stats.activeRentals,
      icon: Bike,
      toneClass: 'text-secondary bg-secondary-soft border-secondary/35',
    },
    {
      label: 'Upcoming Bookings',
      value: stats.upcomingBookings,
      icon: Clock,
      toneClass: 'text-primary bg-primary-soft border-primary/25',
    },
    {
      label: 'Completed Rentals',
      value: stats.completedRentals,
      icon: CheckCircle2,
      toneClass: 'text-olive bg-olive-soft border-olive/30',
    },
    {
      label: 'Pending Refunds',
      value: stats.pendingRefunds,
      icon: RefreshCw,
      toneClass: 'text-secondary bg-secondary-soft border-secondary/35',
    },
  ];

  return (
    <DashboardLayout role={ROLES.CUSTOMER}>
      <PageHeader
        eyebrow="Customer Dashboard"
        title={`Welcome back${user?.fullName ? `, ${user.fullName}` : ''}`}
        subtitle="Manage your reservations, view active rides, check security deposits, and track support updates."
        actions={
          <Button variant="outline" size="sm" onClick={loadDashboard} disabled={isLoading}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </Button>
        }
      />

      {errorMessage ? <ErrorMessage title="Load Issue" message={errorMessage} className="mb-6" /> : null}

      {isLoading ? (
        <LoadingSpinner fullPage label="Loading your dashboard..." />
      ) : (
        <div className="space-y-8">
          {/* Summary KPI Cards */}
          <section aria-label="Booking summary statistics" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {summaryCards.map((card) => {
              const Icon = card.icon;
              return (
                <div key={card.label} className="editorial-card flex items-start justify-between p-4">
                  <div>
                    <p className="text-xs font-medium text-text-muted">{card.label}</p>
                    <p className="mt-2 font-serif text-3xl text-text-dark">{card.value}</p>
                  </div>
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-sm border ${card.toneClass}`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                </div>
              );
            })}
          </section>

          {/* Quick Actions */}
          <section className="editorial-card p-5">
            <h2 className="font-serif text-lg text-text-dark">Quick Actions</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Link to="/vehicles">
                <Button variant="primary" fullWidth>
                  <Bike className="h-4 w-4" aria-hidden="true" />
                  Browse Vehicles
                </Button>
              </Link>
              <Link to="/customer/bookings">
                <Button variant="outline" fullWidth>
                  <CalendarCheck className="h-4 w-4" aria-hidden="true" />
                  View My Bookings
                </Button>
              </Link>
              <Link to="/customer/payment-history">
                <Button variant="outline" fullWidth>
                  <CreditCard className="h-4 w-4" aria-hidden="true" />
                  View Payment History
                </Button>
              </Link>
              <Link to="/customer/support">
                <Button variant="outline" fullWidth>
                  <LifeBuoy className="h-4 w-4" aria-hidden="true" />
                  Contact Support
                </Button>
              </Link>
            </div>
          </section>

          {/* Recent Bookings */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-serif text-xl text-text-dark">Recent Bookings</h2>
                <p className="text-xs text-text-muted">Your latest reservations and rental activity.</p>
              </div>

              <Link
                to="/customer/bookings"
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                View all bookings
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            {recentBookings.length === 0 ? (
              <EmptyState
                icon={Bike}
                title="No bookings yet"
                description="You have not booked a two-wheeler yet. Explore available bikes and scooters to get started."
                action={
                  <Link to="/vehicles">
                    <Button variant="primary" size="sm">
                      Browse Available Vehicles
                    </Button>
                  </Link>
                }
              />
            ) : (
              <div className="grid gap-4">
                {recentBookings.map((booking) => {
                  const vehicle = booking.vehicle || {};
                  const vehicleTitle =
                    vehicle.vehicleName ||
                    `${vehicle.brand || ''} ${vehicle.model || ''}`.trim() ||
                    `Vehicle #${booking.vehicleId}`;

                  return (
                    <article
                      key={booking.id}
                      className="editorial-card flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center"
                    >
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                        <div className="w-full sm:w-36 shrink-0">
                          <VehicleImage
                            src={getVehiclePrimaryImage(vehicle)}
                            alt={vehicleTitle}
                            vehicleType={vehicle.vehicleType}
                            aspectClass="aspect-[16/10]"
                          />
                        </div>

                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-medium uppercase tracking-wider text-text-muted">
                              {booking.bookingNumber}
                            </span>
                            <BookingStatus status={booking.bookingStatus} />
                          </div>
                          <h3 className="text-base font-medium text-text-dark">{vehicleTitle}</h3>
                          <p className="text-xs text-text-muted">
                            Pickup: {formatShopDateTime(booking.pickupDateTime)} &middot; Return:{' '}
                            {formatShopDateTime(booking.returnDateTime)}
                          </p>
                          <p className="text-xs text-text-dark">
                            Rental Amount:{' '}
                            <strong>{formatCurrencyExact(booking.estimatedRentalAmount)}</strong>
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0">
                        <Link to={`/customer/bookings/${booking.id}`}>
                          <Button variant="outline" size="sm">
                            View Details
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}
    </DashboardLayout>
  );
}
