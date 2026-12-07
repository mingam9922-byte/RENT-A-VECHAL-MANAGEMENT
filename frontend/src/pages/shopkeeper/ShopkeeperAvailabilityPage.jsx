import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import PageHeader from '../../components/layout/PageHeader';
import {
  Button,
  EmptyState,
  ErrorMessage,
  Input,
  LoadingSpinner,
  Select,
} from '../../components/common';
import { AvailabilityBadge } from '../../components/vehicles';
import vehicleService from '../../services/vehicle.service';
import bookingService from '../../services/booking.service';
import { ROLES, VEHICLE_TYPES } from '../../utils/constants';
import { formatShopDateTime } from '../../utils/formatters';
import { extractApiErrorMessage } from '../../utils/validators';

const AVAILABILITY_TABS = [
  { key: 'ALL', label: 'All Vehicles' },
  { key: 'AVAILABLE', label: 'Available' },
  { key: 'RESERVED', label: 'Reserved (Upcoming)' },
  { key: 'RENTED', label: 'Rented' },
  { key: 'MAINTENANCE', label: 'Maintenance' },
  { key: 'INACTIVE', label: 'Unavailable' },
];

export default function ShopkeeperAvailabilityPage() {
  const [activeTab, setActiveTab] = useState('ALL');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');

  const [vehicles, setVehicles] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const loadAvailabilityData = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const [vehiclesRes, bookingsRes] = await Promise.all([
        vehicleService.getShopkeeperVehicles({ page: 1, limit: 100 }),
        bookingService.getShopkeeperBookings({ page: 1, limit: 100, sortOrder: 'asc' }),
      ]);
      setVehicles(vehiclesRes?.data?.vehicles || []);
      setBookings(bookingsRes?.data?.bookings || []);
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Unable to load availability status.'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAvailabilityData();
  }, [loadAvailabilityData]);

  const enrichedVehicles = useMemo(() => {
    return vehicles.map((vehicle) => {
      const blockingBookings = bookings.filter(
        (b) =>
          b.vehicleId === vehicle.id &&
          ['PENDING_PAYMENT', 'CONFIRMED', 'ACTIVE'].includes(b.bookingStatus)
      );
      const isCurrentlyReserved =
        vehicle.status === 'AVAILABLE' &&
        blockingBookings.some((b) => ['PENDING_PAYMENT', 'CONFIRMED'].includes(b.bookingStatus));

      const derivedDisplayStatus = isCurrentlyReserved ? 'RESERVED' : vehicle.status;

      return {
        ...vehicle,
        derivedDisplayStatus,
        blockingBookings,
      };
    });
  }, [vehicles, bookings]);

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedVehicles.filter((item) => {
      if (activeTab !== 'ALL' && item.derivedDisplayStatus !== activeTab) {
        return false;
      }
      if (categoryFilter && item.vehicleType !== categoryFilter) {
        return false;
      }
      if (q) {
        const hay = `${item.vehicleName} ${item.brand} ${item.model} ${item.registrationNumber}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [enrichedVehicles, activeTab, categoryFilter, search]);

  return (
    <DashboardLayout role={ROLES.SHOPKEEPER}>
      <PageHeader
        eyebrow="Fleet Scheduling"
        title="Vehicle Availability"
        subtitle="Inspect available, reserved (confirmed bookings), rented, maintenance, and unavailable physical two-wheelers."
        actions={
          <Button variant="outline" size="sm" onClick={loadAvailabilityData}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </Button>
        }
      />

      {errorMessage ? <ErrorMessage title="Load Error" message={errorMessage} className="mb-6" /> : null}

      <div className="mb-6 space-y-4">
        <div className="flex flex-wrap gap-2">
          {AVAILABILITY_TABS.map((tab) => (
            <Button
              key={tab.key}
              variant={activeTab === tab.key ? 'primary' : 'outline'}
              size="sm"
              onClick={() => setActiveTab(tab.key)}
            >
              {tab.label}
            </Button>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Input
            type="search"
            aria-label="Search vehicle availability"
            placeholder="Search brand, model, or registration..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Select
            aria-label="Category filter"
            placeholder="All Categories"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            options={[
              { value: VEHICLE_TYPES.BIKE, label: 'Bikes' },
              { value: VEHICLE_TYPES.SCOOTER, label: 'Scooters' },
            ]}
          />
        </div>
      </div>

      {isLoading ? (
        <LoadingSpinner fullPage label="Loading availability grid..." />
      ) : filteredList.length === 0 ? (
        <EmptyState
          title="No vehicles match this availability status"
          description="Try selecting a different status tab or clearing filters."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredList.map((vehicle) => (
            <article key={vehicle.id} className="editorial-card space-y-3 p-5">
              <div className="flex items-start justify-between gap-2 border-b border-border pb-3">
                <div>
                  <p className="text-xs uppercase tracking-wider text-text-muted">
                    {vehicle.registrationNumber} &middot; {vehicle.vehicleType}
                  </p>
                  <h2 className="mt-0.5 text-base font-medium text-text-dark">
                    {vehicle.vehicleName || `${vehicle.brand} ${vehicle.model}`}
                  </h2>
                </div>
                <AvailabilityBadge status={vehicle.derivedDisplayStatus} />
              </div>

              {vehicle.blockingBookings.length > 0 ? (
                <div className="space-y-1.5 rounded-sm border border-border bg-background p-3 text-xs">
                  <p className="font-medium text-text-dark">Active / Upcoming Bookings:</p>
                  {vehicle.blockingBookings.map((b) => (
                    <p key={b.id} className="text-text-muted">
                      <strong>{b.bookingNumber}</strong> ({b.bookingStatus}):{' '}
                      {formatShopDateTime(b.pickupDateTime)} &rarr;{' '}
                      {formatShopDateTime(b.returnDateTime)}
                    </p>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-text-muted">
                  {vehicle.status === 'MAINTENANCE'
                    ? vehicle.maintenanceDescription || 'Undergoing shop maintenance.'
                    : 'No blocking bookings scheduled right now.'}
                </p>
              )}
            </article>
          ))}
        </div>
      )}
    </DashboardLayout>
  );
}
