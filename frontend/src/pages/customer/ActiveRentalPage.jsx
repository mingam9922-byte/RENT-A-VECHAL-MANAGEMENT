import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Bike, Clock3, ShieldCheck } from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import PageHeader from '../../components/layout/PageHeader';
import {
  Button,
  EmptyState,
  ErrorMessage,
  LoadingSpinner,
  ShopLocation,
} from '../../components/common';
import { BookingStatus, ExtensionRequest } from '../../components/bookings';
import { VehicleImage } from '../../components/vehicles';
import bookingService from '../../services/booking.service';
import { ROLES } from '../../utils/constants';
import {
  formatCurrencyExact,
  formatRentalUnit,
  formatShopDateTime,
  getVehiclePrimaryImage,
} from '../../utils/formatters';
import { extractApiErrorMessage } from '../../utils/validators';

export default function ActiveRentalPage() {
  const [activeBookings, setActiveBookings] = useState([]);
  const [handoversByBooking, setHandoversByBooking] = useState({});
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [extendTarget, setExtendTarget] = useState(null);

  const loadActiveRentals = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const response = await bookingService.getMyBookings({ category: 'ACTIVE', limit: 20 });
      const list = response?.data?.bookings || [];
      setActiveBookings(list);

      const handoverEntries = await Promise.all(
        list.map(async (b) => {
          try {
            const res = await bookingService.getCustomerHandover(b.id);
            return [b.id, res?.data?.handover || null];
          } catch {
            return [b.id, null];
          }
        })
      );

      setHandoversByBooking(Object.fromEntries(handoverEntries));
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Unable to load active rental details.'));
      setActiveBookings([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadActiveRentals();
  }, [loadActiveRentals]);

  return (
    <DashboardLayout role={ROLES.CUSTOMER}>
      <PageHeader
        eyebrow="Live Trip"
        title="Active Rental"
        subtitle="Track your scheduled return deadline, request an extension if eligible, and check shop drop-off directions."
      />

      {errorMessage ? <ErrorMessage title="Load Issue" message={errorMessage} className="mb-6" /> : null}

      {isLoading ? (
        <LoadingSpinner fullPage label="Checking active rental..." />
      ) : activeBookings.length === 0 ? (
        <div className="space-y-6">
          <EmptyState
            icon={Bike}
            title="No active rental in progress"
            description="When a confirmed vehicle is picked up at the shop desk, your active rental details and return deadline reminder appear here."
            action={
              <div className="flex flex-wrap justify-center gap-3">
                <Link to="/customer/bookings">
                  <Button variant="outline" size="sm">
                    View My Bookings
                  </Button>
                </Link>
                <Link to="/vehicles">
                  <Button variant="primary" size="sm">
                    Browse Vehicles
                  </Button>
                </Link>
              </div>
            }
          />
          <ShopLocation compact />
        </div>
      ) : (
        <div className="space-y-8">
          {activeBookings.map((booking) => {
            const vehicle = booking.vehicle || {};
            const handover = handoversByBooking[booking.id];
            const vehicleTitle =
              vehicle.vehicleName ||
              `${vehicle.brand || ''} ${vehicle.model || ''}`.trim() ||
              `Vehicle #${booking.vehicleId}`;

            const scheduledReturnMs = new Date(booking.returnDateTime).getTime();
            const isOverdue = !Number.isNaN(scheduledReturnMs) && Date.now() > scheduledReturnMs;

            return (
              <div key={booking.id} className="grid gap-6 lg:grid-cols-12">
                <section className="editorial-card space-y-5 p-6 lg:col-span-7">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
                    <div>
                      <p className="text-xs font-medium uppercase tracking-wider text-text-muted">
                        {booking.bookingNumber}
                      </p>
                      <h2 className="mt-0.5 font-serif text-2xl text-text-dark">{vehicleTitle}</h2>
                    </div>
                    <BookingStatus status={booking.bookingStatus} />
                  </div>

                  {/* Return Deadline Reminder */}
                  <div
                    role="status"
                    className={`flex items-start gap-2.5 rounded-sm border px-3.5 py-3 text-xs ${
                      isOverdue
                        ? 'border-primary/40 bg-primary-soft text-text-dark'
                        : 'border-secondary/35 bg-secondary-soft text-text-dark'
                    }`}
                  >
                    <AlertCircle
                      className={`mt-0.5 h-4 w-4 shrink-0 ${isOverdue ? 'text-primary' : 'text-secondary'}`}
                      aria-hidden="true"
                    />
                    <div>
                      <p className="font-medium">
                        {isOverdue
                          ? 'Scheduled Return Time Passed'
                          : 'Return Deadline Reminder'}
                      </p>
                      <p className="mt-0.5 text-text-muted">
                        Scheduled return: <strong>{formatShopDateTime(booking.returnDateTime)}</strong>.{' '}
                        {isOverdue
                          ? 'Return the vehicle to the shop desk promptly. Any applicable late return fee is calculated by the backend return workflow.'
                          : 'Please return the two-wheeler on time to our single rental shop or request an extension if the slot is open.'}
                      </p>
                    </div>
                  </div>

                  <div className="grid gap-5 sm:grid-cols-12">
                    <div className="sm:col-span-5">
                      <VehicleImage
                        src={getVehiclePrimaryImage(vehicle)}
                        alt={vehicleTitle}
                        vehicleType={vehicle.vehicleType}
                      />
                    </div>
                    <dl className="space-y-2.5 text-xs sm:col-span-7">
                      <div className="flex justify-between gap-2">
                        <dt className="text-text-muted">Pickup Time</dt>
                        <dd className="font-medium text-text-dark">
                          {formatShopDateTime(booking.actualPickupDateTime || booking.pickupDateTime)}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-text-muted">Scheduled Return</dt>
                        <dd className="font-medium text-text-dark">
                          {formatShopDateTime(booking.returnDateTime)}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-text-muted">Rental Duration</dt>
                        <dd className="font-medium text-text-dark">
                          {booking.durationUnits} {formatRentalUnit(booking.rentalDuration)}
                          {booking.durationUnits === 1 ? '' : 's'}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-text-muted">Base Rental</dt>
                        <dd className="font-medium text-text-dark">
                          {formatCurrencyExact(booking.estimatedRentalAmount)}
                        </dd>
                      </div>
                      {handover?.pickupFuelLevel ? (
                        <div className="flex justify-between gap-2">
                          <dt className="text-text-muted">Recorded Pickup Fuel</dt>
                          <dd className="font-medium text-text-dark">{handover.pickupFuelLevel}</dd>
                        </div>
                      ) : null}
                    </dl>
                  </div>

                  <div className="flex flex-wrap gap-3 border-t border-border pt-4">
                    <Button variant="primary" size="sm" onClick={() => setExtendTarget(booking)}>
                      <Clock3 className="h-4 w-4" aria-hidden="true" />
                      Request Extension
                    </Button>
                    <Link to={`/customer/bookings/${booking.id}`}>
                      <Button variant="outline" size="sm">
                        Full Booking Details
                      </Button>
                    </Link>
                  </div>

                  <div className="flex items-start gap-2 text-[11px] text-text-muted">
                    <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-olive" aria-hidden="true" />
                    <p>
                      Privacy note: No GPS vehicle tracking is used. Return occurs at our verified
                      rental shop counter.
                    </p>
                  </div>
                </section>

                <div className="lg:col-span-5">
                  <ShopLocation compact />
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ExtensionRequest
        isOpen={Boolean(extendTarget)}
        onClose={() => setExtendTarget(null)}
        booking={extendTarget}
        onExtended={loadActiveRentals}
      />
    </DashboardLayout>
  );
}
