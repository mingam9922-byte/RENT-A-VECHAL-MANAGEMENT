import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { CalendarCheck } from 'lucide-react';
import RolePlaceholderPage from '../../components/layout/RolePlaceholderPage';
import { Button } from '../../components/common';
import { ROLES } from '../../utils/constants';
import { formatCurrency, formatRentalUnit } from '../../utils/formatters';

export default function CustomerBookingsPage() {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const selectedVehicleId = searchParams.get('vehicleId');
  const selectedVehicle = location.state?.selectedVehicle || null;

  return (
    <div>
      {selectedVehicleId ? (
        <div className="border-b border-primary/30 bg-primary-soft px-4 py-3 text-sm text-text-dark">
          <div className="editorial-container flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <CalendarCheck className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <p>
                <strong>Selected for Booking (Step 4 Ready):</strong>{' '}
                {selectedVehicle
                  ? `${selectedVehicle.vehicleName || `${selectedVehicle.brand} ${selectedVehicle.model}`} (${formatCurrency(selectedVehicle.rentalPrice)} / ${formatRentalUnit(selectedVehicle.rentalDuration)})`
                  : `Vehicle ID #${selectedVehicleId}`}
                . Interactive booking &amp; GST payment checkout will be wired in Frontend Step 4.
              </p>
            </div>
            <Link to={`/vehicles/${selectedVehicleId}`}>
              <Button variant="outline" size="sm">
                Return to Vehicle Details
              </Button>
            </Link>
          </div>
        </div>
      ) : null}

      <RolePlaceholderPage
        role={ROLES.CUSTOMER}
        title="My Bookings"
        subtitle="Manage upcoming reservations, payment checkout, and QR pickup codes."
        moduleStepLabel="Booking & Payment Steps"
        plannedCapabilities={[
          'View confirmed and pending payment bookings',
          'Complete GST + refundable deposit checkout',
          'Display pickup QR code at shop desk',
          'Cancel eligible upcoming reservations',
        ]}
      />
    </div>
  );
}
