import { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import {
  Bike,
  Edit3,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
  Wrench,
} from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import PageHeader from '../../components/layout/PageHeader';
import {
  Button,
  ConfirmationDialog,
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
import vehicleService from '../../services/vehicle.service';
import { ROLES, VEHICLE_STATUSES, VEHICLE_TYPES } from '../../utils/constants';
import {
  formatCurrencyExact,
  formatEnumLabel,
  formatRentalUnit,
  getVehiclePrimaryImage,
} from '../../utils/formatters';
import { extractApiErrorMessage } from '../../utils/validators';

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const MAX_IMAGES = 5;

const INITIAL_VEHICLE_FORM = {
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
  status: VEHICLE_STATUSES.AVAILABLE,
};

export default function ShopkeeperVehiclesPage() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const [vehicles, setVehicles] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 9, total: 0, totalPages: 1 });
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [actionMessage, setActionMessage] = useState('');

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState(null);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [fileError, setFileError] = useState('');
  const [formError, setFormError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const [maintenanceTarget, setMaintenanceTarget] = useState(null);
  const [maintenanceNotes, setMaintenanceNotes] = useState('');
  const [maintenanceError, setMaintenanceError] = useState('');
  const [isUpdatingMaintenance, setIsUpdatingMaintenance] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({ defaultValues: INITIAL_VEHICLE_FORM });

  const loadVehicles = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const response = await vehicleService.getShopkeeperVehicles({
        page,
        limit: 9,
        search: search.trim() || undefined,
        status: statusFilter || undefined,
      });
      const data = response?.data || {};
      setVehicles(data.vehicles || []);
      setPagination(data.pagination || { page, limit: 9, total: 0, totalPages: 1 });
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Unable to load shop vehicle fleet.'));
      setVehicles([]);
    } finally {
      setIsLoading(false);
    }
  }, [page, search, statusFilter]);

  useEffect(() => {
    loadVehicles();
  }, [loadVehicles]);

  const openAddModal = () => {
    setEditingVehicle(null);
    setSelectedFiles([]);
    setFileError('');
    setFormError('');
    reset(INITIAL_VEHICLE_FORM);
    setIsFormOpen(true);
  };

  const openEditModal = (vehicle) => {
    setEditingVehicle(vehicle);
    setSelectedFiles([]);
    setFileError('');
    setFormError('');
    reset({
      vehicleName: vehicle.vehicleName || '',
      brand: vehicle.brand || '',
      model: vehicle.model || '',
      vehicleType: vehicle.vehicleType || VEHICLE_TYPES.SCOOTER,
      registrationNumber: vehicle.registrationNumber || '',
      rentalPrice: String(vehicle.rentalPrice ?? ''),
      rentalDuration: vehicle.rentalDuration || 'DAILY',
      securityDeposit: String(vehicle.securityDeposit ?? '1000'),
      engineCapacity: vehicle.engineCapacity || '',
      fuelType: vehicle.fuelType || 'PETROL',
      manufacturingYear: String(vehicle.manufacturingYear || new Date().getFullYear()),
      color: vehicle.color || '',
      description: vehicle.description || '',
      status: vehicle.status || VEHICLE_STATUSES.AVAILABLE,
    });
    setIsFormOpen(true);
  };

  const handleImageFileSelect = (event) => {
    setFileError('');
    const files = Array.from(event.target.files || []);
    if (files.length > MAX_IMAGES) {
      setFileError(`You can select up to ${MAX_IMAGES} images per upload.`);
      return;
    }
    for (const file of files) {
      if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
        setFileError('Only JPG, JPEG, PNG, and WEBP image files are supported.');
        return;
      }
      if (file.size > MAX_IMAGE_SIZE) {
        setFileError(`File "${file.name}" exceeds 5 MB.`);
        return;
      }
    }
    setSelectedFiles(files);
  };

  const onSaveVehicle = async (formData) => {
    if (fileError) return;
    setFormError('');
    setActionMessage('');
    setIsSaving(true);

    const payload = {
      vehicleName: formData.vehicleName.trim(),
      brand: formData.brand.trim(),
      model: formData.model.trim(),
      vehicleType: formData.vehicleType,
      registrationNumber: formData.registrationNumber.trim().toUpperCase(),
      rentalPrice: Number(formData.rentalPrice),
      rentalDuration: formData.rentalDuration,
      securityDeposit: Number(formData.securityDeposit),
      engineCapacity: formData.engineCapacity.trim() || undefined,
      fuelType: formData.fuelType,
      manufacturingYear: Number(formData.manufacturingYear),
      color: formData.color.trim(),
      description: formData.description.trim() || undefined,
      ...(editingVehicle ? {} : { status: formData.status }),
    };

    try {
      if (editingVehicle) {
        await vehicleService.updateVehicle(editingVehicle.id, payload, selectedFiles);
        setActionMessage(`Updated ${payload.brand} ${payload.model} successfully.`);
      } else {
        await vehicleService.createVehicle(payload, selectedFiles);
        setActionMessage(`Added ${payload.brand} ${payload.model} to fleet.`);
      }
      setIsFormOpen(false);
      loadVehicles();
    } catch (error) {
      setFormError(extractApiErrorMessage(error, 'Unable to save vehicle details.'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleStatusChange = async (vehicleId, nextStatus) => {
    setErrorMessage('');
    setActionMessage('');
    try {
      await vehicleService.updateVehicleStatus(vehicleId, nextStatus);
      setActionMessage(`Vehicle status updated to ${formatEnumLabel(nextStatus)}.`);
      loadVehicles();
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Backend rejected the status change.'));
    }
  };

  const handleMaintenanceAction = async () => {
    if (!maintenanceTarget) return;
    setMaintenanceError('');
    const isCurrentlyMaintenance = maintenanceTarget.status === 'MAINTENANCE';
    const action = isCurrentlyMaintenance ? 'COMPLETE' : 'START';

    if (action === 'START' && maintenanceNotes.trim().length < 3) {
      setMaintenanceError('Please provide a maintenance note (at least 3 characters).');
      return;
    }

    setIsUpdatingMaintenance(true);
    try {
      await vehicleService.updateVehicleMaintenance(maintenanceTarget.id, {
        action,
        ...(maintenanceNotes.trim() ? { description: maintenanceNotes.trim() } : {}),
      });
      setActionMessage(
        action === 'START'
          ? `Marked ${maintenanceTarget.vehicleName} under maintenance.`
          : `Completed maintenance for ${maintenanceTarget.vehicleName}.`
      );
      setMaintenanceTarget(null);
      setMaintenanceNotes('');
      loadVehicles();
    } catch (error) {
      setMaintenanceError(extractApiErrorMessage(error, 'Unable to update maintenance state.'));
    } finally {
      setIsUpdatingMaintenance(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      const res = await vehicleService.deleteVehicle(deleteTarget.id);
      setActionMessage(res?.message || 'Vehicle removed/archived successfully.');
      setDeleteTarget(null);
      loadVehicles();
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Unable to delete vehicle.'));
      setDeleteTarget(null);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <DashboardLayout role={ROLES.SHOPKEEPER}>
      <PageHeader
        eyebrow="Fleet Administration"
        title="Vehicle Management"
        subtitle="Add, edit, upload images, update statuses, and schedule maintenance for the rental shop's bikes and scooters."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={loadVehicles}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Refresh
            </Button>
            <Button variant="primary" size="sm" onClick={openAddModal}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Vehicle
            </Button>
          </div>
        }
      />

      {errorMessage ? <ErrorMessage title="Fleet Error" message={errorMessage} className="mb-4" /> : null}
      {actionMessage ? <SuccessMessage title="Saved" message={actionMessage} className="mb-4" /> : null}

      {/* Filter Bar */}
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <Input
          type="search"
          aria-label="Search fleet"
          placeholder="Search brand, model, or vehicle name..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />
        <Select
          aria-label="Filter by status"
          placeholder="All Statuses"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          options={[
            { value: 'AVAILABLE', label: 'Available' },
            { value: 'RENTED', label: 'Rented' },
            { value: 'MAINTENANCE', label: 'Under Maintenance' },
            { value: 'INACTIVE', label: 'Unavailable (Inactive)' },
          ]}
        />
      </div>

      {isLoading ? (
        <LoadingSpinner fullPage label="Loading shop fleet..." />
      ) : vehicles.length === 0 ? (
        <EmptyState
          icon={Bike}
          title="No vehicles in fleet"
          description="Add your first Indian bike or scooter to begin accepting customer reservations."
          action={
            <Button variant="primary" size="sm" onClick={openAddModal}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Vehicle
            </Button>
          }
        />
      ) : (
        <div className="space-y-6">
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {vehicles.map((vehicle) => (
              <article key={vehicle.id} className="editorial-card flex flex-col justify-between p-4">
                <div className="space-y-3">
                  <VehicleImage
                    src={getVehiclePrimaryImage(vehicle)}
                    alt={vehicle.vehicleName || `${vehicle.brand} ${vehicle.model}`}
                    vehicleType={vehicle.vehicleType}
                  />

                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[11px] uppercase tracking-wider text-text-muted">
                        {formatEnumLabel(vehicle.vehicleType)} &middot; {vehicle.registrationNumber}
                      </p>
                      <h2 className="mt-0.5 text-base font-medium text-text-dark">
                        {vehicle.vehicleName || `${vehicle.brand} ${vehicle.model}`}
                      </h2>
                      <p className="text-xs text-text-muted">
                        {vehicle.brand} {vehicle.model} &middot; {vehicle.fuelType}
                      </p>
                    </div>
                    <AvailabilityBadge status={vehicle.status} />
                  </div>

                  <div className="flex justify-between rounded-sm border border-border bg-background px-3 py-2 text-xs">
                    <span>
                      Rate:{' '}
                      <strong>
                        {formatCurrencyExact(vehicle.rentalPrice)} /{' '}
                        {formatRentalUnit(vehicle.rentalDuration)}
                      </strong>
                    </span>
                    <span className="text-olive">
                      Deposit: {formatCurrencyExact(vehicle.securityDeposit)}
                    </span>
                  </div>
                </div>

                <div className="mt-4 space-y-2.5 border-t border-border pt-3">
                  <Select
                    aria-label={`Change status for ${vehicle.vehicleName}`}
                    placeholder=""
                    value={vehicle.status}
                    onChange={(e) => handleStatusChange(vehicle.id, e.target.value)}
                    options={[
                      { value: 'AVAILABLE', label: 'Status: Available' },
                      { value: 'RENTED', label: 'Status: Rented' },
                      { value: 'MAINTENANCE', label: 'Status: Maintenance' },
                      { value: 'INACTIVE', label: 'Status: Unavailable' },
                    ]}
                  />

                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" size="sm" onClick={() => openEditModal(vehicle)}>
                      <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                      Edit
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setMaintenanceTarget(vehicle);
                        setMaintenanceNotes('');
                        setMaintenanceError('');
                      }}
                    >
                      <Wrench className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                      {vehicle.status === 'MAINTENANCE' ? 'Complete Service' : 'Maintenance'}
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(vehicle)}>
                      <Trash2 className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    </Button>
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

      {/* Add / Edit Vehicle Modal */}
      <Modal
        isOpen={isFormOpen}
        onClose={isSaving ? undefined : () => setIsFormOpen(false)}
        title={editingVehicle ? `Edit ${editingVehicle.vehicleName}` : 'Add New Two-Wheeler'}
        description="Note: Backend schema does not define a separate transmission field."
        size="lg"
      >
        <form className="space-y-4" onSubmit={handleSubmit(onSaveVehicle)} noValidate>
          {formError ? <ErrorMessage title="Save Failed" message={formError} /> : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Vehicle Display Name"
              placeholder="Honda Activa 6G"
              required
              error={errors.vehicleName?.message}
              {...register('vehicleName', { required: 'Vehicle name is required' })}
            />
            <Input
              label="Registration Number"
              placeholder="MH12AB1234"
              required
              error={errors.registrationNumber?.message}
              {...register('registrationNumber', {
                required: 'Registration number is required',
              })}
            />
            <Input
              label="Brand"
              placeholder="Honda"
              required
              error={errors.brand?.message}
              {...register('brand', { required: 'Brand is required' })}
            />
            <Input
              label="Model"
              placeholder="Activa 6G"
              required
              error={errors.model?.message}
              {...register('model', { required: 'Model is required' })}
            />
            <Select
              label="Category"
              placeholder=""
              required
              options={[
                { value: 'BIKE', label: 'Bike' },
                { value: 'SCOOTER', label: 'Scooter' },
              ]}
              {...register('vehicleType')}
            />
            <Select
              label="Fuel Type"
              placeholder=""
              required
              options={[
                { value: 'PETROL', label: 'Petrol' },
                { value: 'ELECTRIC', label: 'Electric' },
              ]}
              {...register('fuelType')}
            />
            <Input
              label="Rental Price (₹)"
              type="number"
              required
              error={errors.rentalPrice?.message}
              {...register('rentalPrice', { required: 'Rental price is required', min: 1 })}
            />
            <Select
              label="Pricing Unit"
              placeholder=""
              options={[
                { value: 'DAILY', label: 'Per Day (DAILY)' },
                { value: 'HOURLY', label: 'Per Hour (HOURLY)' },
              ]}
              {...register('rentalDuration')}
            />
            <Input
              label="Security Deposit (₹)"
              type="number"
              required
              error={errors.securityDeposit?.message}
              {...register('securityDeposit', { required: 'Security deposit is required', min: 0 })}
            />
            <Input
              label="Engine Capacity"
              placeholder="109.5 cc"
              {...register('engineCapacity')}
            />
            <Input
              label="Manufacturing Year"
              type="number"
              required
              error={errors.manufacturingYear?.message}
              {...register('manufacturingYear', { required: 'Year is required' })}
            />
            <Input
              label="Colour"
              placeholder="Matte Grey"
              required
              error={errors.color?.message}
              {...register('color', { required: 'Colour is required' })}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-text-dark">Description</label>
            <textarea
              rows={2}
              className="w-full rounded-sm border border-border bg-surface p-2.5 text-sm text-text-dark focus:border-primary focus:outline-none"
              placeholder="Well-maintained commuter scooter..."
              {...register('description')}
            />
          </div>

          <div className="space-y-1.5">
            <label className="flex items-center gap-1.5 text-sm font-medium text-text-dark">
              <Upload className="h-4 w-4 text-primary" aria-hidden="true" />
              Vehicle Images (JPG, PNG, WEBP &le; 5 MB, up to 5)
            </label>
            <input
              type="file"
              multiple
              accept=".jpg,.jpeg,.png,.webp"
              onChange={handleImageFileSelect}
              className="block w-full text-xs text-text-muted file:mr-3 file:rounded-sm file:border file:border-border file:bg-background file:px-3 file:py-1.5"
            />
            {fileError ? <p className="text-xs text-primary">{fileError}</p> : null}
          </div>

          <div className="flex justify-end gap-3 border-t border-border pt-4">
            <Button variant="outline" onClick={() => setIsFormOpen(false)} disabled={isSaving}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={isSaving}>
              {editingVehicle ? 'Update Vehicle' : 'Add Vehicle'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Maintenance Toggle Modal */}
      <Modal
        isOpen={Boolean(maintenanceTarget)}
        onClose={() => setMaintenanceTarget(null)}
        title={
          maintenanceTarget?.status === 'MAINTENANCE'
            ? `Complete Maintenance — ${maintenanceTarget?.vehicleName}`
            : `Move to Maintenance — ${maintenanceTarget?.vehicleName}`
        }
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setMaintenanceTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              loading={isUpdatingMaintenance}
              onClick={handleMaintenanceAction}
            >
              {maintenanceTarget?.status === 'MAINTENANCE'
                ? 'Complete Maintenance'
                : 'Start Maintenance'}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          {maintenanceError ? <ErrorMessage title="Error" message={maintenanceError} /> : null}
          <Input
            label="Service / Inspection Notes"
            placeholder="Brake pad replacement & oil service"
            required={maintenanceTarget?.status !== 'MAINTENANCE'}
            value={maintenanceNotes}
            onChange={(e) => setMaintenanceNotes(e.target.value)}
          />
        </div>
      </Modal>

      <ConfirmationDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={isDeleting}
        title="Remove / Archive Vehicle"
        message={`Are you sure you want to remove ${deleteTarget?.vehicleName || 'this vehicle'}? Vehicles with existing booking history are archived cleanly without losing records.`}
        confirmLabel="Remove Vehicle"
      />
    </DashboardLayout>
  );
}
