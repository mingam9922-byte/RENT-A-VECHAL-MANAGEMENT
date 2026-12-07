import { useCallback, useEffect, useState } from 'react';
import { History, RefreshCw } from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import PageHeader from '../../components/layout/PageHeader';
import {
  Button,
  EmptyState,
  ErrorMessage,
  Input,
  LoadingSpinner,
  Select,
  StatusBadge,
} from '../../components/common';
import { BookingStatus } from '../../components/bookings';
import vehicleService from '../../services/vehicle.service';
import bookingService from '../../services/booking.service';
import inspectionService from '../../services/inspection.service';
import { ROLES } from '../../utils/constants';
import {
  formatCurrencyExact,
  formatEnumLabel,
  formatShopDateTime,
} from '../../utils/formatters';
import { extractApiErrorMessage } from '../../utils/validators';

export default function ShopkeeperVehicleHistoryPage() {
  const [vehicles, setVehicles] = useState([]);
  const [selectedVehicleId, setSelectedVehicleId] = useState('');
  const [dateFilter, setDateFilter] = useState('');

  const [vehicleDetail, setVehicleDetail] = useState(null);
  const [vehicleBookings, setVehicleBookings] = useState([]);
  const [maintenanceHistory, setMaintenanceHistory] = useState([]);
  const [damageReports, setDamageReports] = useState([]);

  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    async function loadVehicles() {
      setIsLoading(true);
      try {
        const res = await vehicleService.getShopkeeperVehicles({ page: 1, limit: 100 });
        const list = res?.data?.vehicles || [];
        setVehicles(list);
        if (list.length > 0) {
          setSelectedVehicleId(String(list[0].id));
        }
      } catch (error) {
        setErrorMessage(extractApiErrorMessage(error, 'Unable to load vehicles.'));
      } finally {
        setIsLoading(false);
      }
    }
    loadVehicles();
  }, []);

  const loadVehicleAuditHistory = useCallback(async () => {
    if (!selectedVehicleId) return;
    setIsLoadingDetail(true);
    setErrorMessage('');

    try {
      const [vRes, bRes, mRes, rRes] = await Promise.all([
        vehicleService.getShopkeeperVehicleById(selectedVehicleId),
        bookingService.getShopkeeperBookings({
          vehicleId: Number(selectedVehicleId),
          date: dateFilter || undefined,
          limit: 50,
        }),
        vehicleService.getVehicleMaintenanceHistory(selectedVehicleId).catch(() => null),
        inspectionService.listDamageReports({ limit: 50 }).catch(() => null),
      ]);

      const vData = vRes?.data?.vehicle || null;
      setVehicleDetail(vData);
      setVehicleBookings(bRes?.data?.bookings || []);
      setMaintenanceHistory(
        mRes?.data?.maintenances || vData?.maintenances || []
      );

      const allReports = rRes?.data?.reports || [];
      setDamageReports(allReports.filter((r) => r.vehicleId === Number(selectedVehicleId)));
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Unable to load vehicle history.'));
    } finally {
      setIsLoadingDetail(false);
    }
  }, [selectedVehicleId, dateFilter]);

  useEffect(() => {
    loadVehicleAuditHistory();
  }, [loadVehicleAuditHistory]);

  return (
    <DashboardLayout role={ROLES.SHOPKEEPER}>
      <PageHeader
        eyebrow="Auditable Fleet Log"
        title="Vehicle History"
        subtitle="Inspect bookings, pickup/return timestamps, maintenance interventions, and damage reports per physical two-wheeler."
        actions={
          <Button variant="outline" size="sm" onClick={loadVehicleAuditHistory}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </Button>
        }
      />

      {errorMessage ? <ErrorMessage title="Load Error" message={errorMessage} className="mb-6" /> : null}

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Select
          label="Select Vehicle"
          placeholder={vehicles.length > 0 ? 'Choose a two-wheeler' : 'No vehicles'}
          value={selectedVehicleId}
          onChange={(e) => setSelectedVehicleId(e.target.value)}
          options={vehicles.map((v) => ({
            value: String(v.id),
            label: `${v.vehicleName || `${v.brand} ${v.model}`} (${v.registrationNumber})`,
          }))}
        />

        <Input
          label="Filter Bookings by Date"
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
        />
      </div>

      {isLoading || isLoadingDetail ? (
        <LoadingSpinner fullPage label="Loading vehicle history..." />
      ) : !vehicleDetail ? (
        <EmptyState
          icon={History}
          title="No vehicle selected"
          description="Select a two-wheeler above to view its historical audit trail."
        />
      ) : (
        <div className="space-y-6">
          <section className="editorial-card p-5">
            <h2 className="font-serif text-xl text-text-dark">
              {vehicleDetail.vehicleName} ({vehicleDetail.registrationNumber})
            </h2>
            <p className="mt-1 text-xs text-text-muted">
              {vehicleDetail.brand} {vehicleDetail.model} &middot; {vehicleDetail.manufacturingYear}{' '}
              &middot; {vehicleDetail.fuelType} &middot; Current Status:{' '}
              <strong>{vehicleDetail.status}</strong>
            </p>
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Booking & Pickup/Return History */}
            <section className="editorial-card space-y-3 p-5">
              <h3 className="font-serif text-lg text-text-dark">
                Bookings &amp; Handover Records ({vehicleBookings.length})
              </h3>

              {vehicleBookings.length === 0 ? (
                <p className="text-xs text-text-muted">No bookings recorded for this vehicle.</p>
              ) : (
                <div className="space-y-2.5">
                  {vehicleBookings.map((b) => (
                    <div
                      key={b.id}
                      className="rounded-sm border border-border bg-background p-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-text-dark">{b.bookingNumber}</span>
                        <BookingStatus status={b.bookingStatus} />
                      </div>
                      <p className="mt-1 text-text-muted">
                        Scheduled: {formatShopDateTime(b.pickupDateTime)} &rarr;{' '}
                        {formatShopDateTime(b.returnDateTime)}
                      </p>
                      {b.actualPickupDateTime || b.actualReturnDateTime ? (
                        <p className="mt-0.5 text-olive">
                          Actual: {formatShopDateTime(b.actualPickupDateTime)} &rarr;{' '}
                          {formatShopDateTime(b.actualReturnDateTime)}
                        </p>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Maintenance & Damage Reports */}
            <div className="space-y-6">
              <section className="editorial-card space-y-3 p-5">
                <h3 className="font-serif text-lg text-text-dark">
                  Maintenance Records ({maintenanceHistory.length})
                </h3>
                {maintenanceHistory.length === 0 ? (
                  <p className="text-xs text-text-muted">No maintenance records logged.</p>
                ) : (
                  <div className="space-y-2.5">
                    {maintenanceHistory.map((m) => (
                      <div
                        key={m.id}
                        className="rounded-sm border border-border bg-background p-3 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-text-dark">
                            {formatShopDateTime(m.startDate)}
                          </span>
                          <StatusBadge label={formatEnumLabel(m.status)} tone="secondary" />
                        </div>
                        <p className="mt-1 text-text-muted">{m.description}</p>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="editorial-card space-y-3 p-5">
                <h3 className="font-serif text-lg text-text-dark">
                  Damage Reports ({damageReports.length})
                </h3>
                {damageReports.length === 0 ? (
                  <p className="text-xs text-text-muted">No damage reports logged for this vehicle.</p>
                ) : (
                  <div className="space-y-2.5">
                    {damageReports.map((r) => (
                      <div
                        key={r.id}
                        className="rounded-sm border border-border bg-background p-3 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-text-dark">
                            {r.damageCategory} ({r.severity})
                          </span>
                          <StatusBadge label={formatEnumLabel(r.status)} tone="primary" />
                        </div>
                        <p className="mt-1 text-text-muted">{r.description}</p>
                        <p className="mt-1 text-text-dark">
                          Approved Deduction: {formatCurrencyExact(r.approvedDeduction || 0)}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
