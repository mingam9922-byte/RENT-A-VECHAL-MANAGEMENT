import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, RefreshCw, Wrench } from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import PageHeader from '../../components/layout/PageHeader';
import {
  Button,
  EmptyState,
  ErrorMessage,
  Input,
  LoadingSpinner,
  Modal,
  Pagination,
  Select,
  StatusBadge,
  SuccessMessage,
} from '../../components/common';
import maintenanceService from '../../services/maintenance.service';
import adminService from '../../services/admin.service';
import { ROLES } from '../../utils/constants';
import { formatCurrencyExact, formatEnumLabel, formatShopDateTime } from '../../utils/formatters';
import { extractApiErrorMessage } from '../../utils/validators';

export default function AdminMaintenancePage() {
  const [searchParams] = useSearchParams();
  const initialVehicleId = searchParams.get('vehicleId') || '';

  const [statusFilter, setStatusFilter] = useState('');
  const [vehicleFilter, setVehicleFilter] = useState(initialVehicleId);
  const [page, setPage] = useState(1);

  const [records, setRecords] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [actionMessage, setActionMessage] = useState('');

  // Create Maintenance Modal
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [formVehicleId, setFormVehicleId] = useState(initialVehicleId);
  const [maintenanceType, setMaintenanceType] = useState('ROUTINE');
  const [description, setDescription] = useState('');
  const [maintenanceCost, setMaintenanceCost] = useState('0');
  const [maintenanceStatus, setMaintenanceStatus] = useState('IN_PROGRESS');
  const [notes, setNotes] = useState('');
  const [modalError, setModalError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const [mRes, vRes] = await Promise.all([
        maintenanceService.listAdminMaintenance({
          status: statusFilter || undefined,
          vehicleId: vehicleFilter || undefined,
          page,
          limit: 12,
        }),
        adminService.getAdminVehicles({ page: 1, limit: 100 }).catch(() => null),
      ]);
      const data = mRes?.data || {};
      setRecords(data.maintenances || data.records || []);
      setPagination(data.pagination || { page, limit: 12, total: 0, totalPages: 1 });
      const vList = vRes?.data?.vehicles || [];
      setVehicles(vList);
      if (!formVehicleId && vList.length > 0) setFormVehicleId(String(vList[0].id));
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Unable to load maintenance logs.'));
    } finally {
      setIsLoading(false);
    }
  }, [statusFilter, vehicleFilter, page, formVehicleId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!formVehicleId || description.trim().length < 3) {
      setModalError('Select a vehicle and enter description (min 3 chars).');
      return;
    }
    setModalError('');
    setIsSaving(true);
    try {
      await maintenanceService.createMaintenance({
        vehicleId: Number(formVehicleId),
        maintenanceType: maintenanceType.trim() || 'ROUTINE',
        description: description.trim(),
        maintenanceCost: Number(maintenanceCost || 0),
        maintenanceStatus,
        notes: notes.trim() || undefined,
      });
      setActionMessage('Maintenance record added.');
      setIsAddOpen(false);
      setDescription('');
      setNotes('');
      loadData();
    } catch (error) {
      setModalError(extractApiErrorMessage(error, 'Unable to create maintenance record.'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleComplete = async (record) => {
    setErrorMessage('');
    setActionMessage('');
    try {
      await maintenanceService.updateMaintenance(record.id, {
        maintenanceStatus: 'COMPLETED',
        restoreVehicleAvailability: true,
      });
      setActionMessage(`Marked maintenance #${record.id} completed.`);
      loadData();
    } catch (error) {
      setErrorMessage(
        extractApiErrorMessage(error, 'Unable to complete maintenance or restore availability.')
      );
    }
  };

  return (
    <DashboardLayout role={ROLES.ADMIN}>
      <PageHeader
        eyebrow="Service & Repair"
        title="Vehicle Maintenance"
        subtitle="Schedule and track vehicle servicing, repair expenses, and availability restoration."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={loadData}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Refresh
            </Button>
            <Button variant="primary" size="sm" onClick={() => setIsAddOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Maintenance
            </Button>
          </div>
        }
      />

      {errorMessage ? <ErrorMessage title="Error" message={errorMessage} className="mb-4" /> : null}
      {actionMessage ? <SuccessMessage title="Updated" message={actionMessage} className="mb-4" /> : null}

      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Select
          placeholder="All Maintenance Statuses"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          options={[
            { value: 'SCHEDULED', label: 'Scheduled' },
            { value: 'IN_PROGRESS', label: 'In Progress' },
            { value: 'COMPLETED', label: 'Completed' },
          ]}
        />
        <Select
          placeholder="All Vehicles"
          value={vehicleFilter}
          onChange={(e) => {
            setVehicleFilter(e.target.value);
            setPage(1);
          }}
          options={vehicles.map((v) => ({
            value: String(v.id),
            label: `${v.vehicleName} (${v.registrationNumber})`,
          }))}
        />
      </div>

      {isLoading ? (
        <LoadingSpinner fullPage label="Loading maintenance records..." />
      ) : records.length === 0 ? (
        <EmptyState icon={Wrench} title="No maintenance logs found" description="No maintenance records match." />
      ) : (
        <div className="space-y-3">
          {records.map((m) => (
            <article key={m.id} className="editorial-card flex flex-wrap items-center justify-between gap-3 p-5 text-xs">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-text-dark">
                    #{m.id} &middot; {m.vehicle?.vehicleName || `Vehicle #${m.vehicleId}`} (
                    {m.vehicle?.registrationNumber})
                  </span>
                  <StatusBadge
                    label={formatEnumLabel(m.status || m.maintenanceStatus)}
                    tone={(m.status || m.maintenanceStatus) === 'COMPLETED' ? 'olive' : 'primary'}
                  />
                </div>
                <p className="text-text-dark">{m.description}</p>
                <p className="text-text-muted">
                  Type: {m.maintenanceType || 'ROUTINE'} &middot; Cost:{' '}
                  <strong>{formatCurrencyExact(m.maintenanceCost || 0)}</strong> &middot; Date:{' '}
                  {formatShopDateTime(m.startDate || m.createdAt)}
                </p>
              </div>

              {(m.status || m.maintenanceStatus) !== 'COMPLETED' ? (
                <Button variant="primary" size="sm" onClick={() => handleComplete(m)}>
                  Complete &amp; Restore Available
                </Button>
              ) : null}
            </article>
          ))}

          <Pagination
            currentPage={pagination.page || page}
            totalPages={pagination.totalPages || 1}
            onPageChange={setPage}
          />
        </div>
      )}

      <Modal isOpen={isAddOpen} onClose={() => setIsAddOpen(false)} title="Log Maintenance Record">
        <form className="space-y-4" onSubmit={handleCreate}>
          {modalError ? <ErrorMessage title="Error" message={modalError} /> : null}
          <Select
            label="Vehicle"
            placeholder="Select vehicle"
            required
            value={formVehicleId}
            onChange={(e) => setFormVehicleId(e.target.value)}
            options={vehicles.map((v) => ({
              value: String(v.id),
              label: `${v.vehicleName} (${v.registrationNumber})`,
            }))}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Maintenance Type"
              value={maintenanceType}
              onChange={(e) => setMaintenanceType(e.target.value)}
            />
            <Input
              label="Estimated / Actual Cost (₹)"
              type="number"
              min="0"
              value={maintenanceCost}
              onChange={(e) => setMaintenanceCost(e.target.value)}
            />
          </div>
          <Select
            label="Initial Status"
            placeholder=""
            value={maintenanceStatus}
            onChange={(e) => setMaintenanceStatus(e.target.value)}
            options={[
              { value: 'IN_PROGRESS', label: 'In Progress' },
              { value: 'SCHEDULED', label: 'Scheduled' },
              { value: 'COMPLETED', label: 'Completed' },
            ]}
          />
          <Input
            label="Description"
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <Input label="Additional Notes" value={notes} onChange={(e) => setNotes(e.target.value)} />

          <div className="flex justify-end gap-2 border-t border-border pt-3">
            <Button variant="outline" onClick={() => setIsAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={isSaving}>
              Save Maintenance
            </Button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
}
