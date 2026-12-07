import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { Bike, Edit3, History, Plus, RefreshCw, Wrench } from 'lucide-react';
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
  SuccessMessage,
} from '../../components/common';
import { AvailabilityBadge, VehicleImage } from '../../components/vehicles';
import adminService from '../../services/admin.service';
import vehicleService from '../../services/vehicle.service';
import { ROLES, VEHICLE_STATUSES, VEHICLE_TYPES } from '../../utils/constants';
import {
  formatCurrencyExact,
  formatEnumLabel,
  formatRentalUnit,
  getVehiclePrimaryImage,
} from '../../utils/formatters';
import { extractApiErrorMessage } from '../../utils/validators';

export default function AdminVehiclesPage() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const [vehicles, setVehicles] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 9, total: 0, totalPages: 1 });
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [actionMessage, setActionMessage] = useState('');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState(null);
  const [formError, setFormError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const { register, handleSubmit, reset } = useForm();

  const loadVehicles = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const res = await adminService.getAdminVehicles({
        page,
        limit: 9,
        search: search.trim() || undefined,
        status: statusFilter || undefined,
      });
      const data = res?.data || {};
      setVehicles(data.vehicles || []);
      setPagination(data.pagination || { page, limit: 9, total: 0, totalPages: 1 });
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Unable to load vehicles inventory.'));
    } finally {
      setIsLoading(false);
    }
  }, [page, search, statusFilter]);

  useEffect(() => {
    loadVehicles();
  }, [loadVehicles]);

  const openAdd = () => {
    setEditingVehicle(null);
    setFormError('');
    reset({
      vehicleName: '',
      brand: '',
      model: '',
      vehicleType: VEHICLE_TYPES.SCOOTER,
      registrationNumber: '',
      rentalPrice: '',
      rentalDuration: 'DAILY',
      securityDeposit: '1000',
      engineCapacity: '',
      fuelType: 'PETROL',
      manufacturingYear: String(new Date().getFullYear()),
      color: '',
      description: '',
    });
    setIsModalOpen(true);
  };

  const openEdit = (v) => {
    setEditingVehicle(v);
    setFormError('');
    reset({
      vehicleName: v.vehicleName || '',
      brand: v.brand || '',
      model: v.model || '',
      vehicleType: v.vehicleType || VEHICLE_TYPES.SCOOTER,
      registrationNumber: v.registrationNumber || '',
      rentalPrice: String(v.rentalPrice ?? ''),
      rentalDuration: v.rentalDuration || 'DAILY',
      securityDeposit: String(v.securityDeposit ?? '1000'),
      engineCapacity: v.engineCapacity || '',
      fuelType: v.fuelType || 'PETROL',
      manufacturingYear: String(v.manufacturingYear || new Date().getFullYear()),
      color: v.color || '',
      description: v.description || '',
    });
    setIsModalOpen(true);
  };

  const onSave = async (data) => {
    setFormError('');
    setActionMessage('');
    setIsSaving(true);
    const payload = {
      ...data,
      registrationNumber: data.registrationNumber?.trim().toUpperCase(),
      rentalPrice: Number(data.rentalPrice),
      securityDeposit: Number(data.securityDeposit),
      manufacturingYear: Number(data.manufacturingYear),
    };

    try {
      if (editingVehicle) {
        await vehicleService.updateVehicle(editingVehicle.id, payload, []);
        setActionMessage(`Updated ${payload.brand} ${payload.model}.`);
      } else {
        await vehicleService.createVehicle(payload, []);
        setActionMessage(`Created ${payload.brand} ${payload.model}.`);
      }
      setIsModalOpen(false);
      loadVehicles();
    } catch (error) {
      setFormError(extractApiErrorMessage(error, 'Failed to save vehicle.'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleStatusChange = async (id, nextStatus) => {
    setErrorMessage('');
    setActionMessage('');
    try {
      await vehicleService.updateVehicleStatus(id, nextStatus);
      setActionMessage(`Vehicle status changed to ${nextStatus}.`);
      loadVehicles();
    } catch (error) {
      setErrorMessage(
        extractApiErrorMessage(error, 'Status change blocked due to active rental or backend rule.')
      );
    }
  };

  return (
    <DashboardLayout role={ROLES.ADMIN}>
      <PageHeader
        eyebrow="Fleet Governance"
        title="Vehicle Management"
        subtitle="Audit complete two-wheeler inventory, configure rental rates, update permitted statuses, and review maintenance/history trails."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={loadVehicles}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Refresh
            </Button>
            <Button variant="primary" size="sm" onClick={openAdd}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Vehicle
            </Button>
          </div>
        }
      />

      {errorMessage ? <ErrorMessage title="Error" message={errorMessage} className="mb-4" /> : null}
      {actionMessage ? <SuccessMessage title="Success" message={actionMessage} className="mb-4" /> : null}

      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Input
          type="search"
          aria-label="Search fleet"
          placeholder="Search brand, model, or registration..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />
        <Select
          aria-label="Filter status"
          placeholder="All Statuses"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          options={[
            { value: VEHICLE_STATUSES.AVAILABLE, label: 'Available' },
            { value: VEHICLE_STATUSES.RENTED, label: 'Rented' },
            { value: VEHICLE_STATUSES.MAINTENANCE, label: 'Maintenance' },
            { value: VEHICLE_STATUSES.INACTIVE, label: 'Unavailable' },
          ]}
        />
      </div>

      {isLoading ? (
        <LoadingSpinner fullPage label="Loading fleet..." />
      ) : vehicles.length === 0 ? (
        <EmptyState icon={Bike} title="No vehicles found" description="No vehicles match your search." />
      ) : (
        <div className="space-y-6">
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {vehicles.map((v) => (
              <article key={v.id} className="editorial-card flex flex-col justify-between p-4">
                <div className="space-y-3">
                  <VehicleImage
                    src={getVehiclePrimaryImage(v)}
                    alt={v.vehicleName}
                    vehicleType={v.vehicleType}
                  />
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[11px] uppercase tracking-wider text-text-muted">
                        {formatEnumLabel(v.vehicleType)} &middot; {v.registrationNumber}
                      </p>
                      <h2 className="mt-0.5 text-base font-medium text-text-dark">{v.vehicleName}</h2>
                      <p className="text-xs text-text-muted">
                        {v.brand} {v.model}
                      </p>
                    </div>
                    <AvailabilityBadge status={v.status} />
                  </div>
                  <p className="text-xs text-text-dark">
                    <strong>
                      {formatCurrencyExact(v.rentalPrice)} / {formatRentalUnit(v.rentalDuration)}
                    </strong>{' '}
                    &middot; Deposit {formatCurrencyExact(v.securityDeposit)}
                  </p>
                </div>

                <div className="mt-4 space-y-2 border-t border-border pt-3">
                  <Select
                    placeholder=""
                    value={v.status}
                    onChange={(e) => handleStatusChange(v.id, e.target.value)}
                    options={[
                      { value: 'AVAILABLE', label: 'Available' },
                      { value: 'RENTED', label: 'Rented' },
                      { value: 'MAINTENANCE', label: 'Maintenance' },
                      { value: 'INACTIVE', label: 'Unavailable' },
                    ]}
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" size="sm" onClick={() => openEdit(v)}>
                      <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                      Edit
                    </Button>
                    <Link to={`/admin/maintenance?vehicleId=${v.id}`}>
                      <Button variant="outline" size="sm">
                        <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
                        Maintenance
                      </Button>
                    </Link>
                    <Link to={`/admin/vehicle-history?vehicleId=${v.id}`}>
                      <Button variant="ghost" size="sm">
                        <History className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>

          <Pagination
            currentPage={pagination.page || page}
            totalPages={pagination.totalPages || 1}
            onPageChange={setPage}
          />
        </div>
      )}

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingVehicle ? `Edit ${editingVehicle.vehicleName}` : 'Add New Vehicle'}
        size="lg"
      >
        <form className="space-y-4" onSubmit={handleSubmit(onSave)}>
          {formError ? <ErrorMessage title="Error" message={formError} /> : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Vehicle Name" required {...register('vehicleName', { required: true })} />
            <Input
              label="Registration No."
              required
              {...register('registrationNumber', { required: true })}
            />
            <Input label="Brand" required {...register('brand', { required: true })} />
            <Input label="Model" required {...register('model', { required: true })} />
            <Select
              label="Category"
              placeholder=""
              options={[
                { value: 'BIKE', label: 'Bike' },
                { value: 'SCOOTER', label: 'Scooter' },
              ]}
              {...register('vehicleType')}
            />
            <Select
              label="Fuel Type"
              placeholder=""
              options={[
                { value: 'PETROL', label: 'Petrol' },
                { value: 'ELECTRIC', label: 'Electric' },
              ]}
              {...register('fuelType')}
            />
            <Input label="Rental Price (₹)" type="number" required {...register('rentalPrice')} />
            <Select
              label="Pricing Unit"
              placeholder=""
              options={[
                { value: 'DAILY', label: 'Per Day' },
                { value: 'HOURLY', label: 'Per Hour' },
              ]}
              {...register('rentalDuration')}
            />
            <Input label="Security Deposit (₹)" type="number" required {...register('securityDeposit')} />
            <Input label="Engine Capacity" {...register('engineCapacity')} />
            <Input label="Year" type="number" required {...register('manufacturingYear')} />
            <Input label="Colour" required {...register('color')} />
          </div>
          <div className="flex justify-end gap-2 border-t border-border pt-3">
            <Button variant="outline" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={isSaving}>
              Save Vehicle
            </Button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
}
