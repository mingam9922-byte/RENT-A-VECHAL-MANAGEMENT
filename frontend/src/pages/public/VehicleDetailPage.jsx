import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CalendarCheck,
  CheckCircle2,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import PublicLayout from '../../layouts/PublicLayout';
import PageHeader from '../../components/layout/PageHeader';
import {
  Button,
  ErrorMessage,
  LoadingSpinner,
  ShopLocation,
} from '../../components/common';
import {
  AvailabilityBadge,
  VehicleGallery,
  VehicleSpecifications,
} from '../../components/vehicles';
import { useAuth } from '../../context/AuthContext';
import vehicleService from '../../services/vehicle.service';
import { ROLES, VEHICLE_STATUSES } from '../../utils/constants';
import { formatCurrency, formatEnumLabel, formatRentalUnit } from '../../utils/formatters';
import { extractApiErrorMessage } from '../../utils/validators';

export default function VehicleDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated, role } = useAuth();

  const [vehicle, setVehicle] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    let isMounted = true;

    async function loadVehicle() {
      setIsLoading(true);
      setErrorMessage('');
      try {
        const response = await vehicleService.getVehicleById(id);
        if (isMounted) {
          setVehicle(response?.data?.vehicle ?? null);
        }
      } catch (error) {
        if (isMounted) {
          setErrorMessage(
            extractApiErrorMessage(error, 'We could not find details for this vehicle.')
          );
          setVehicle(null);
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    if (id) {
      loadVehicle();
    } else {
      setIsLoading(false);
      setErrorMessage('Invalid vehicle ID.');
    }

    return () => {
      isMounted = false;
    };
  }, [id]);

  const handleBookVehicle = () => {
    if (!vehicle || vehicle.status !== VEHICLE_STATUSES.AVAILABLE) return;

    const bookingTarget = {
      pathname: '/customer/bookings',
      search: `?vehicleId=${vehicle.id}`,
    };

    if (!isAuthenticated) {
      navigate('/login', {
        state: {
          from: bookingTarget,
          selectedVehicle: vehicle,
        },
      });
      return;
    }

    if (role === ROLES.CUSTOMER) {
      navigate(`${bookingTarget.pathname}${bookingTarget.search}`, {
        state: { selectedVehicle: vehicle },
      });
    }
  };

  const isAvailable = vehicle?.status === VEHICLE_STATUSES.AVAILABLE;
  const isMaintenance = vehicle?.status === VEHICLE_STATUSES.MAINTENANCE;
  const isCustomerOrGuest = !isAuthenticated || role === ROLES.CUSTOMER;

  return (
    <PublicLayout>
      <div className="editorial-container py-10">
        <div className="mb-4">
          <Link
            to="/vehicles"
            className="inline-flex items-center gap-1.5 text-sm text-text-muted hover:text-text-dark"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Vehicles
          </Link>
        </div>

        {isLoading ? (
          <LoadingSpinner fullPage label="Loading vehicle details..." />
        ) : errorMessage || !vehicle ? (
          <div className="space-y-6">
            <ErrorMessage
              title="Vehicle Not Found"
              message={errorMessage || 'This vehicle does not exist or is no longer active.'}
            />
            <Link to="/vehicles">
              <Button variant="outline">Back to Vehicles</Button>
            </Link>
          </div>
        ) : (
          <div className="space-y-8">
            <PageHeader
              eyebrow={`${formatEnumLabel(vehicle.vehicleType)} · ${vehicle.brand}`}
              title={vehicle.vehicleName || `${vehicle.brand} ${vehicle.model}`}
              subtitle={
                vehicle.description ||
                `${vehicle.brand} ${vehicle.model} (${vehicle.manufacturingYear}) available from our single rental shop.`
              }
              actions={<AvailabilityBadge status={vehicle.status} />}
            />

            {isMaintenance ? (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-sm border border-primary/40 bg-primary-soft px-4 py-3.5 text-sm text-text-dark"
              >
                <Wrench className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <div>
                  <p className="font-medium">Currently Under Maintenance</p>
                  <p className="text-xs text-text-muted">
                    {vehicle.maintenanceDescription ||
                      'This vehicle is currently undergoing servicing and cannot be booked until restored to AVAILABLE status.'}
                  </p>
                </div>
              </div>
            ) : !isAvailable ? (
              <div
                role="status"
                className="flex items-start gap-3 rounded-sm border border-secondary/40 bg-secondary-soft px-4 py-3.5 text-sm text-text-dark"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-secondary" aria-hidden="true" />
                <div>
                  <p className="font-medium">Currently Not Bookable</p>
                  <p className="text-xs text-text-muted">
                    Current vehicle status is {formatEnumLabel(vehicle.status)}. Only vehicles marked
                    AVAILABLE can proceed to booking.
                  </p>
                </div>
              </div>
            ) : null}

            <div className="grid gap-8 lg:grid-cols-12">
              {/* Left Column: Gallery & Specifications */}
              <div className="space-y-6 lg:col-span-7">
                <VehicleGallery vehicle={vehicle} />
                <VehicleSpecifications vehicle={vehicle} />
              </div>

              {/* Right Column: Rental Pricing, Deposit, Booking CTA & Shop Location */}
              <div className="space-y-6 lg:col-span-5">
                <section className="editorial-card space-y-5 p-6">
                  <div className="flex items-start justify-between gap-3 border-b border-border pb-4">
                    <div>
                      <p className="text-xs uppercase tracking-wider text-text-muted">
                        Rental Pricing &amp; Terms
                      </p>
                      <h2 className="mt-1 font-serif text-2xl text-text-dark">
                        {formatCurrency(vehicle.rentalPrice)}
                        <span className="text-sm font-normal text-text-muted">
                          {' '}
                          / {formatRentalUnit(vehicle.rentalDuration)}
                        </span>
                      </h2>
                    </div>

                    <AvailabilityBadge status={vehicle.status} />
                  </div>

                  <dl className="space-y-3 text-sm">
                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-text-muted">Base Rental Charge</dt>
                      <dd className="font-medium text-text-dark">
                        {formatCurrency(vehicle.rentalPrice)} per{' '}
                        {formatRentalUnit(vehicle.rentalDuration)}
                      </dd>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-text-muted">Refundable Security Deposit</dt>
                      <dd className="font-medium text-olive">
                        {formatCurrency(vehicle.securityDeposit)}
                      </dd>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-text-muted">Applicable GST</dt>
                      <dd className="text-xs font-medium text-text-dark">
                        Calculated at booking checkout
                      </dd>
                    </div>
                  </dl>

                  <div className="space-y-2 rounded-sm border border-border bg-background p-3.5 text-xs text-text-muted">
                    <div className="flex items-start gap-2">
                      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-olive" aria-hidden="true" />
                      <p>
                        <strong>Deposit Distinction:</strong> The security deposit (
                        {formatCurrency(vehicle.securityDeposit)}) is separate from rental fees and
                        is refundable after return inspection clearance.
                      </p>
                    </div>
                    <div className="flex items-start gap-2">
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-secondary"
                        aria-hidden="true"
                      />
                      <p>
                        <strong>Booking Conditions:</strong> Valid driving licence and verified
                        customer account required; pickup and return occur via shop QR check.
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2.5 pt-1">
                    {isCustomerOrGuest ? (
                      <Button
                        variant="primary"
                        fullWidth
                        disabled={!isAvailable}
                        onClick={handleBookVehicle}
                      >
                        <CalendarCheck className="h-4 w-4" aria-hidden="true" />
                        {isAvailable
                          ? isAuthenticated
                            ? 'Book This Vehicle'
                            : 'Login to Book This Vehicle'
                          : isMaintenance
                            ? 'Unavailable (Maintenance)'
                            : 'Currently Unavailable'}
                      </Button>
                    ) : (
                      <Button variant="outline" fullWidth disabled>
                        Bookings require a Customer account
                      </Button>
                    )}

                    <Link to="/vehicles" className="block">
                      <Button variant="outline" fullWidth>
                        Back to Vehicles
                      </Button>
                    </Link>
                  </div>
                </section>

                <ShopLocation compact />
              </div>
            </div>
          </div>
        )}
      </div>
    </PublicLayout>
  );
}
