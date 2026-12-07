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
import adminService from '../../services/admin.service';
import { ROLES, VEHICLE_TYPES } from '../../utils/constants';
import { formatShopDateTime } from '../../utils/formatters';
import { extractApiErrorMessage } from '../../utils/validators';

const TABS = [
  { key: 'ALL', label: 'All Vehicles' },
  { key: 'AVAILABLE', label: 'Available' },
  { key: 'RESERVED', label: 'Reserved' },
  { key: 'RENTED', label: 'Rented' },
  { key: 'MAINTENANCE', label: 'Maintenance' },
  { key: 'INACTIVE', label: 'Unavailable' },
];

export default function AdminAvailabilityPage() {
  const [tab, setTab] = useState('ALL');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [vehicles, setVehicles] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const [vRes, bRes] = await Promise.all([
        adminService.getAdminVehicles({ page: 1, limit: 100 }),
        adminService.getAdminBookings({ page: 1, limit: 100, sortOrder: 'asc' }),
      ]);
      setVehicles(vRes?.data?.vehicles || []);
      setBookings(bRes?.data?.bookings || []);
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Unable to load availability status.'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const enriched = useMemo(() => {
    return vehicles.map((v) => {
      const activeOrReserved = bookings.filter(
        (b) =>
          b.vehicleId === v.id &&
          ['PENDING_PAYMENT', 'CONFIRMED', 'ACTIVE'].includes(b.bookingStatus)
      );
      const isReserved =
        v.status === 'AVAILABLE' &&
        activeOrReserved.some((b) => ['PENDING_PAYMENT', 'CONFIRMED'].includes(b.bookingStatus));
      return {
        ...v,
        displayStatus: isReserved ? 'RESERVED' : v.status,
        activeOrReserved,
      };
    });
  }, [vehicles, bookings]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enriched.filter((item) => {
      if (tab !== 'ALL' && item.displayStatus !== tab) return false;
      if (categoryFilter && item.vehicleType !== categoryFilter) return false;
      if (q) {
        const hay = `${item.vehicleName} ${item.brand} ${item.model} ${item.registrationNumber}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [enriched, tab, categoryFilter, search]);

  return (
    <DashboardLayout role={ROLES.ADMIN}>
      <PageHeader
        eyebrow="Fleet Scheduling"
        title="Vehicle Availability"
        subtitle="Audit live vehicle availability backed by active reservations, rentals, and maintenance status."
        actions={
          <Button variant="outline" size="sm" onClick={loadData}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </Button>
        }
      />

      {errorMessage ? <ErrorMessage title="Error" message={errorMessage} className="mb-6" /> : null}

      <div className="mb-6 space-y-4">
        <div className="flex flex-wrap gap-2">
          {TABS.map((t) => (
            <Button
              key={t.key}
              variant={tab === t.key ? 'primary' : 'outline'}
              size="sm"
              onClick={() => setTab(t.key)}
            >
              {t.label}
            </Button>
          ))}
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Input
            type="search"
            placeholder="Search brand, model, or registration..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Select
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
        <LoadingSpinner fullPage label="Checking availability..." />
      ) : filtered.length === 0 ? (
        <EmptyState title="No vehicles match this status" description="Try another availability filter." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((v) => (
            <article key={v.id} className="editorial-card space-y-2.5 p-5 text-xs">
              <div className="flex items-start justify-between gap-2 border-b border-border pb-2.5">
                <div>
                  <p className="uppercase tracking-wider text-text-muted">{v.registrationNumber}</p>
                  <h2 className="mt-0.5 text-base font-medium text-text-dark">{v.vehicleName}</h2>
                </div>
                <AvailabilityBadge status={v.displayStatus} />
              </div>
              {v.activeOrReserved.length > 0 ? (
                <div className="space-y-1 text-text-muted">
                  {v.activeOrReserved.map((b) => (
                    <p key={b.id}>
                      <strong>{b.bookingNumber}</strong> ({b.bookingStatus}):{' '}
                      {formatShopDateTime(b.pickupDateTime)} &rarr;{' '}
                      {formatShopDateTime(b.returnDateTime)}
                    </p>
                  ))}
                </div>
              ) : (
                <p className="text-text-muted">No overlapping reservations currently scheduled.</p>
              )}
            </article>
          ))}
        </div>
      )}
    </DashboardLayout>
  );
}
