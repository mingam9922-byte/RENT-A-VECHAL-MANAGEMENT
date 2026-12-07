import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { History, RefreshCw } from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import PageHeader from '../../components/layout/PageHeader';
import {
  Button,
  EmptyState,
  ErrorMessage,
  LoadingSpinner,
  Select,
  StatusBadge,
} from '../../components/common';
import { BookingStatus } from '../../components/bookings';
import adminService from '../../services/admin.service';
import maintenanceService from '../../services/maintenance.service';
import inspectionService from '../../services/inspection.service';
import { ROLES } from '../../utils/constants';
import { formatCurrencyExact, formatEnumLabel, formatShopDateTime } from '../../utils/formatters';
import { extractApiErrorMessage } from '../../utils/validators';

export default function AdminVehicleHistoryPage() {
  const [searchParams] = useSearchParams();
  const initialId = searchParams.get('vehicleId') || '';

  const [vehicles, setVehicles] = useState([]);
  const [selectedId, setSelectedId] = useState(initialId);
  const [vehicleDetail, setVehicleDetail] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [maintenances, setMaintenances] = useState([]);
  const [reports, setReports] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    async function loadVehicles() {
      try {
        const res = await adminService.getAdminVehicles({ page: 1, limit: 100 });
        const list = res?.data?.vehicles || [];
        setVehicles(list);
        if (!selectedId && list.length > 0) setSelectedId(String(list[0].id));
      } catch (error) {
        setErrorMessage(extractApiErrorMessage(error, 'Unable to load vehicles.'));
      } finally {
        setIsLoading(false);
      }
    }
    loadVehicles();
  }, [selectedId]);

  const loadHistory = useCallback(async () => {
    if (!selectedId) return;
    setIsLoading(true);
    setErrorMessage('');
    try {
      const [vRes, bRes, mRes, rRes] = await Promise.all([
        adminService.getAdminVehicleById(selectedId),
        adminService.getAdminBookings({ vehicleId: Number(selectedId), limit: 50 }),
        maintenanceService.getMaintenanceByVehicle(selectedId).catch(() => null),
        inspectionService.listDamageReports({ limit: 50 }).catch(() => null),
      ]);
      setVehicleDetail(vRes?.data?.vehicle || null);
      setBookings(bRes?.data?.bookings || []);
      setMaintenances(mRes?.data?.maintenances || mRes?.data?.records || []);
      setReports(
        (rRes?.data?.reports || []).filter((r) => r.vehicleId === Number(selectedId))
      );
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Unable to load vehicle history.'));
    } finally {
      setIsLoading(false);
    }
  }, [selectedId]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  return (
    <DashboardLayout role={ROLES.ADMIN}>
      <PageHeader
        eyebrow="Complete Lifecycle Audit"
        title="Vehicle History"
        subtitle="Audit immutable bookings, pickup/return logs, maintenance expenses, and damage history per physical vehicle."
        actions={
          <Button variant="outline" size="sm" onClick={loadHistory}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </Button>
        }
      />

      <div className="mb-6 max-w-md">
        <Select
          label="Select Vehicle"
          placeholder="Choose a vehicle"
          value={selectedId}
          onChange={(e) => setSelectedId(e.target.value)}
          options={vehicles.map((v) => ({
            value: String(v.id),
            label: `${v.vehicleName} (${v.registrationNumber})`,
          }))}
        />
      </div>

      {errorMessage ? <ErrorMessage title="Load Error" message={errorMessage} className="mb-6" /> : null}

      {isLoading ? (
        <LoadingSpinner fullPage label="Loading vehicle lifecycle history..." />
      ) : !vehicleDetail ? (
        <EmptyState icon={History} title="No vehicle selected" description="Choose a vehicle above." />
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="editorial-card space-y-3 p-5">
            <h2 className="font-serif text-lg text-text-dark">Bookings &amp; Handovers ({bookings.length})</h2>
            {bookings.length === 0 ? (
              <p className="text-xs text-text-muted">No bookings logged.</p>
            ) : (
              <div className="space-y-2 text-xs">
                {bookings.map((b) => (
                  <div key={b.id} className="rounded-sm border border-border bg-background p-3">
                    <div className="flex justify-between">
                      <span className="font-medium text-text-dark">{b.bookingNumber}</span>
                      <BookingStatus status={b.bookingStatus} />
                    </div>
                    <p className="mt-1 text-text-muted">
                      {formatShopDateTime(b.pickupDateTime)} &rarr; {formatShopDateTime(b.returnDateTime)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          <div className="space-y-6">
            <section className="editorial-card space-y-3 p-5">
              <h2 className="font-serif text-lg text-text-dark">Maintenance History ({maintenances.length})</h2>
              {maintenances.length === 0 ? (
                <p className="text-xs text-text-muted">No maintenance records.</p>
              ) : (
                <div className="space-y-2 text-xs">
                  {maintenances.map((m) => (
                    <div key={m.id} className="rounded-sm border border-border bg-background p-3">
                      <div className="flex justify-between">
                        <span className="font-medium text-text-dark">{m.maintenanceType || 'ROUTINE'}</span>
                        <StatusBadge label={formatEnumLabel(m.status || m.maintenanceStatus)} tone="secondary" />
                      </div>
                      <p className="mt-1 text-text-muted">{m.description}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="editorial-card space-y-3 p-5">
              <h2 className="font-serif text-lg text-text-dark">Damage Findings ({reports.length})</h2>
              {reports.length === 0 ? (
                <p className="text-xs text-text-muted">No damage reports recorded.</p>
              ) : (
                <div className="space-y-2 text-xs">
                  {reports.map((r) => (
                    <div key={r.id} className="rounded-sm border border-border bg-background p-3">
                      <div className="flex justify-between">
                        <span className="font-medium text-text-dark">{formatEnumLabel(r.damageCategory)}</span>
                        <StatusBadge label={formatEnumLabel(r.status)} tone="primary" />
                      </div>
                      <p className="mt-1 text-text-muted">
                        Deduction: {formatCurrencyExact(r.approvedDeduction || 0)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
