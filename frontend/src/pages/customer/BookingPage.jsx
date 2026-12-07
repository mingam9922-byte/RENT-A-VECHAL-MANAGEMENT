import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Wrench } from 'lucide-react';
import PublicLayout from '../../layouts/PublicLayout';
import PageHeader from '../../components/layout/PageHeader';
import {
  Button,
  ErrorMessage,
  LoadingSpinner,
  ShopLocation,
} from '../../components/common';
import { AvailabilityBadge, VehicleImage } from '../../components/vehicles';
import { BookingForm } from '../../components/bookings';
import vehicleService from '../../services/vehicle.service';
import {
  formatCurrencyExact,
  formatEnumLabel,
  formatRentalUnit,
  getVehiclePrimaryImage,
} from '../../utils/formatters';
import { extractApiErrorMessage } from '../../utils/validators';
import { VEHICLE_STATUSES } from '../../utils/constants';

export default function BookingPage() {
  const { vehicleId } = useParams();
  const navigate = useNavigate();

  const [vehicle, setVehicle] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    let isMounted = true;

    async function loadVehicle() {
      setIsLoading(true);
      setErrorMessage('');
      try {
        const response = await vehicleService.getVehicleById(vehicleId);
        if (isMounted) {
          setVehicle(response?.data?.vehicle ?? null);
        }
      } catch (error) {
        if (isMounted) {
          setErrorMessage(
            extractApiErrorMessage(error, 'Unable to load vehicle details for booking.')
          );
          setVehicle(null);
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    loadVehicle();
    return () => {
      isMounted = false;
    };
  }, [vehicleId]);

  const handleBookingCreated = (booking) => {
    navigate(`/checkout/${booking.id}`, {
      replace: true,
      state: { booking },
    });
  };

  return (
    <PublicLayout>
      <div className="editorial-container py-10">
        <div className="mb-4">
          <Link
            to={vehicleId ? `/vehicles/${vehicleId}` : '/vehicles'}
            className="inline-flex items-center gap-1.5 text-sm text-text-muted hover:text-text-dark"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Vehicle Details
          </Link>
        </div>

        <PageHeader
          eyebrow="Customer Booking"
          title="Reserve Your Two-Wheeler"
          subtitle="Select pickup and return times, verify slot availability, and review rental charges before combined checkout."
        />

        {isLoading ? (
          <LoadingSpinner fullPage label="Loading booking setup..." />
        ) : errorMessage || !vehicle ? (
          <div className="space-y-4">
            <ErrorMessage
              title="Cannot Start Booking"
              message={errorMessage || 'Vehicle not found.'}
            />
            <Link to="/vehicles">
              <Button variant="outline">Browse Available Vehicles</Button>
            </Link>
          </div>
        ) : (
          <div className="grid gap-8 lg:grid-cols-12">
            {/* Left Sidebar: Selected Vehicle + Shop Location */}
            <aside className="space-y-6 lg:col-span-4">
              <section className="editorial-card space-y-4 p-5">
                <VehicleImage
                  src={getVehiclePrimaryImage(vehicle)}
                  alt={vehicle.vehicleName || `${vehicle.brand} ${vehicle.model}`}
                  vehicleType={vehicle.vehicleType}
                />

                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wider text-text-muted">
                      {formatEnumLabel(vehicle.vehicleType)} &middot; {vehicle.brand}
                    </p>
                    <h2 className="mt-0.5 text-lg font-medium text-text-dark">
                      {vehicle.vehicleName || `${vehicle.brand} ${vehicle.model}`}
                    </h2>
                    <p className="text-xs text-text-muted">Model: {vehicle.model}</p>
                  </div>
                  <AvailabilityBadge status={vehicle.status} />
                </div>

                <div className="border-t border-border pt-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-text-muted">Rental Price</span>
                    <strong className="text-text-dark">
                      {formatCurrencyExact(vehicle.rentalPrice)} /{' '}
                      {formatRentalUnit(vehicle.rentalDuration)}
                    </strong>
                  </div>
                  <div className="mt-1.5 flex justify-between">
                    <span className="text-text-muted">Security Deposit</span>
                    <strong className="text-olive">
                      {formatCurrencyExact(vehicle.securityDeposit)}
                    </strong>
                  </div>
                </div>
              </section>

              <ShopLocation compact />
            </aside>

            {/* Main Booking Form */}
            <div className="space-y-6 lg:col-span-8">
              {vehicle.status !== VEHICLE_STATUSES.AVAILABLE ? (
                <div
                  role="alert"
                  className="flex items-start gap-3 rounded-sm border border-primary/40 bg-primary-soft px-4 py-3.5 text-sm text-text-dark"
                >
                  <Wrench className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  <div>
                    <p className="font-medium">
                      This vehicle is currently {formatEnumLabel(vehicle.status)}
                    </p>
                    <p className="text-xs text-text-muted">
                      {vehicle.maintenanceDescription ||
                        'Only AVAILABLE vehicles can be reserved. Please choose another available two-wheeler.'}
                    </p>
                  </div>
                </div>
              ) : null}

              <BookingForm vehicle={vehicle} onBookingCreated={handleBookingCreated} />
            </div>
          </div>
        )}
      </div>
    </PublicLayout>
  );
}
