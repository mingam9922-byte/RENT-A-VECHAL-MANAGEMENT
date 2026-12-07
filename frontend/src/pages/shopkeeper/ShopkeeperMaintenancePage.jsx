import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, History, RefreshCw, Wrench } from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import PageHeader from '../../components/layout/PageHeader';
import {
  Button,
  EmptyState,
  ErrorMessage,
  Input,
  LoadingSpinner,
  Modal,
  Select,
  StatusBadge,
  SuccessMessage,
} from '../../components/common';
import vehicleService from '../../services/vehicle.service';
import { ROLES, VEHICLE_STATUSES } from '../../utils/constants';
import {
  formatCurrencyExact,
  formatEnumLabel,
  formatShopDateTime,
} from '../../utils/formatters';
import { extractApiErrorMessage } from '../../utils/validators';

export default function ShopkeeperMaintenancePage() {
  const [vehicles, setVehicles] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedVehicle, setSelectedVehicle] = useState(null);
  const [history, setHistory] = useState([]);

  const [isLoadingFleet, setIsLoadingFleet] = useState(true);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [actionMessage, setActionMessage] = useState('');

  // Maintenance modal state
  const [modalVehicle, setModalVehicle] = useState(null);
  const [maintenanceNotes, setMaintenanceNotes] = useState('');
  const [modalError, setModalError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadHistory = useCallback(async (vehicle) => {
    if (!vehicle) {
      setHistory([]);
      return;
    }
    setIsLoadingHistory(true);
    try {
      const response = await vehicleService.getVehicleMaintenanceHistory(vehicle.id);
      setHistory(response?.data?.history || []);
    } catch (error) {
      setErrorMessage(
        extractApiErrorMessage(error, `Unable to load maintenance history for ${vehicle.vehicleName}.`)
      );
      setHistory([]);
    } finally {
      setIsLoadingHistory(false);
    }
  }, []);

  const loadFleet = useCallback(
    async (keepSelectedId = null) => {
      setIsLoadingFleet(true);
      setErrorMessage('');
      try {
        const response = await vehicleService.getShopkeeperVehicles({
          page: 1,
          limit: 100,
          status: statusFilter || undefined,
        });
        const list = response?.data?.vehicles || [];
        setVehicles(list);

        const nextSelected =
          (keepSelectedId ? list.find((v) => v.id === keepSelectedId) : null) ||
          list.find((v) => v.status === VEHICLE_STATUSES.MAINTENANCE) ||
          list[0] ||
          null;
        setSelectedVehicle(nextSelected);
        if (nextSelected) {
          await loadHistory(nextSelected);
        } else {
          setHistory([]);
        }
      } catch (error) {
        setErrorMessage(extractApiErrorMessage(error, 'Unable to load fleet maintenance list.'));
      } finally {
        setIsLoadingFleet(false);
      }
    },
    [statusFilter, loadHistory]
  );

  useEffect(() => {
    loadFleet();
  }, [loadFleet]);

  const handleSelectVehicle = (vehicle) => {
    setSelectedVehicle(vehicle);
    loadHistory(vehicle);
  };

  const openMaintenanceModal = (vehicle) => {
    setModalVehicle(vehicle);
    setMaintenanceNotes('');
    setModalError('');
  };

  const handleMaintenanceSubmit = async (e) => {
    e.preventDefault();
    if (!modalVehicle) return;

    const action = modalVehicle.status === VEHICLE_STATUSES.MAINTENANCE ? 'COMPLETE' : 'START';
    if (action === 'START' && maintenanceNotes.trim().length < 3) {
      setModalError('Enter a maintenance description (at least 3 characters).');
      return;
    }

    setModalError('');
    setIsSubmitting(true);
    try {
      await vehicleService.updateVehicleMaintenance(modalVehicle.id, {
        action,
        ...(maintenanceNotes.trim() ? { description: maintenanceNotes.trim() } : {}),
      });
      setActionMessage(
        action === 'START'
          ? `${modalVehicle.vehicleName} moved to MAINTENANCE.`
          : `Maintenance completed for ${modalVehicle.vehicleName}; vehicle returned to AVAILABLE.`
      );
      const targetId = modalVehicle.id;
      setModalVehicle(null);
      setMaintenanceNotes('');
      await loadFleet(targetId);
    } catch (error) {
      setModalError(extractApiErrorMessage(error, 'Failed to update vehicle maintenance state.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const activeMaintenanceCount = vehicles.filter(
    (v) => v.status === VEHICLE_STATUSES.MAINTENANCE
  ).length;

  return (
    <DashboardLayout role={ROLES.SHOPKEEPER}>
      <PageHeader
        eyebrow="Fleet Service & Safety"
        title="Vehicle Maintenance"
        subtitle="Start or complete vehicle maintenance logs and inspect service history across the single rental shop."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Select
              aria-label="Filter by vehicle status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              options={[
                { value: '', label: 'All Fleet Statuses' },
                { value: VEHICLE_STATUSES.MAINTENANCE, label: 'In Maintenance' },
                { value: VEHICLE_STATUSES.AVAILABLE, label: 'Available' },
                { value: VEHICLE_STATUSES.RENTED, label: 'Rented' },
                { value: VEHICLE_STATUSES.INACTIVE, label: 'Inactive' },
              ]}
            />
            <Button
              variant="outline"
              onClick={() => loadFleet(selectedVehicle?.id)}
              className="gap-1.5"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Refresh
            </Button>
          </div>
        }
      />

      {errorMessage ? (
        <ErrorMessage message={errorMessage} className="mb-4" onDismiss={() => setErrorMessage('')} />
      ) : null}
      {actionMessage ? (
        <SuccessMessage
          message={actionMessage}
          className="mb-4"
          onDismiss={() => setActionMessage('')}
        />
      ) : null}

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-border bg-white p-4 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-text-muted">Loaded Vehicles</p>
          <p className="mt-1 text-2xl font-bold text-text-dark">{vehicles.length}</p>
        </div>
        <div className="rounded-xl border border-border bg-white p-4 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-text-muted">
            Currently Under Maintenance
          </p>
          <p className="mt-1 text-2xl font-bold text-primary">{activeMaintenanceCount}</p>
        </div>
        <div className="rounded-xl border border-border bg-white p-4 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-text-muted">Selected Vehicle</p>
          <p className="mt-1 truncate text-base font-semibold text-text-dark">
            {selectedVehicle ? selectedVehicle.vehicleName : 'None selected'}
          </p>
        </div>
      </div>

      {isLoadingFleet ? (
        <LoadingSpinner fullPage label="Loading fleet maintenance status..." />
      ) : vehicles.length === 0 ? (
        <EmptyState
          icon={Wrench}
          title="No vehicles found"
          description="No vehicles match the selected status filter."
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left column: Fleet Maintenance List */}
          <div className="space-y-3 lg:col-span-5">
            <h2 className="text-base font-semibold text-text-dark">Shop Fleet</h2>
            {vehicles.map((vehicle) => {
              const isSelected = selectedVehicle?.id === vehicle.id;
              const isMaint = vehicle.status === VEHICLE_STATUSES.MAINTENANCE;
              const isRented = vehicle.status === VEHICLE_STATUSES.RENTED;
              return (
                <div
                  key={vehicle.id}
                  onClick={() => handleSelectVehicle(vehicle)}
                  className={`cursor-pointer rounded-xl border bg-white p-4 transition-colors ${
                    isSelected ? 'border-primary ring-1 ring-primary' : 'border-border hover:border-secondary'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-text-dark">{vehicle.vehicleName}</p>
                      <p className="text-xs text-text-muted">
                        {vehicle.registrationNumber} · {formatEnumLabel(vehicle.vehicleType)}
                      </p>
                    </div>
                    <StatusBadge status={vehicle.status} />
                  </div>
                  {vehicle.maintenanceDescription && isMaint ? (
                    <p className="mt-2 rounded-lg bg-background p-2 text-xs text-text-muted">
                      Active issue: {vehicle.maintenanceDescription}
                    </p>
                  ) : null}
                  <div className="mt-3 flex items-center justify-end gap-2">
                    <Button
                      size="sm"
                      variant={isMaint ? 'olive' : 'outline'}
                      disabled={isRented}
                      onClick={(e) => {
                        e.stopPropagation();
                        openMaintenanceModal(vehicle);
                      }}
                      title={
                        isRented
                          ? 'Cannot start maintenance while vehicle is currently rented'
                          : undefined
                      }
                    >
                      {isMaint ? (
                        <>
                          <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                          Complete Maintenance
                        </>
                      ) : (
                        <>
                          <Wrench className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                          Start Maintenance
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right column: Selected Vehicle Maintenance History */}
          <div className="lg:col-span-7">
            <div className="rounded-xl border border-border bg-white p-5 shadow-sm">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                <div className="flex items-center gap-2">
                  <History className="h-5 w-5 text-secondary" aria-hidden="true" />
                  <div>
                    <h2 className="text-base font-semibold text-text-dark">
                      Maintenance History
                      {selectedVehicle ? ` — ${selectedVehicle.vehicleName}` : ''}
                    </h2>
                    {selectedVehicle ? (
                      <p className="text-xs text-text-muted">
                        Reg: {selectedVehicle.registrationNumber}
                      </p>
                    ) : null}
                  </div>
                </div>
                {selectedVehicle && selectedVehicle.status !== VEHICLE_STATUSES.RENTED ? (
                  <Button
                    size="sm"
                    variant={
                      selectedVehicle.status === VEHICLE_STATUSES.MAINTENANCE
                        ? 'olive'
                        : 'primary'
                    }
                    onClick={() => openMaintenanceModal(selectedVehicle)}
                  >
                    {selectedVehicle.status === VEHICLE_STATUSES.MAINTENANCE
                      ? 'Mark Maintenance Completed'
                      : 'Log New Maintenance'}
                  </Button>
                ) : null}
              </div>

              {isLoadingHistory ? (
                <LoadingSpinner label="Loading maintenance logs..." />
              ) : history.length === 0 ? (
                <EmptyState
                  icon={Wrench}
                  title="No maintenance logs yet"
                  description="Service records started from Vehicle Management or this page will appear here."
                />
              ) : (
                <div className="space-y-3">
                  {history.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-xl border border-border bg-background/60 p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-text-dark">
                            {formatEnumLabel(item.maintenanceType || 'ROUTINE')}
                          </span>
                          <StatusBadge status={item.status} />
                        </div>
                        <span className="text-sm font-semibold text-text-dark">
                          {formatCurrencyExact(item.maintenanceCost || 0)}
                        </span>
                      </div>
                      <p className="mt-2 text-sm text-text-dark">{item.description}</p>
                      {item.notes ? (
                        <p className="mt-1 text-xs text-text-muted">Notes: {item.notes}</p>
                      ) : null}
                      <div className="mt-2 flex flex-wrap gap-4 text-xs text-text-muted">
                        <span>Started: {formatShopDateTime(item.startDate)}</span>
                        {item.completionDate ? (
                          <span>Completed: {formatShopDateTime(item.completionDate)}</span>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <Modal
        isOpen={Boolean(modalVehicle)}
        onClose={() => !isSubmitting && setModalVehicle(null)}
        title={
          modalVehicle?.status === VEHICLE_STATUSES.MAINTENANCE
            ? `Complete Maintenance — ${modalVehicle?.vehicleName}`
            : `Start Maintenance — ${modalVehicle?.vehicleName}`
        }
        size="md"
      >
        <form onSubmit={handleMaintenanceSubmit} className="space-y-4">
          {modalError ? <ErrorMessage message={modalError} /> : null}
          <p className="text-sm text-text-muted">
            {modalVehicle?.status === VEHICLE_STATUSES.MAINTENANCE
              ? 'Completing maintenance closes the active IN_PROGRESS log and sets the vehicle status back to AVAILABLE.'
              : 'Starting maintenance marks the vehicle unavailable for customer bookings until completed.'}
          </p>
          <Input
            label={
              modalVehicle?.status === VEHICLE_STATUSES.MAINTENANCE
                ? 'Completion Note (optional)'
                : 'Maintenance Issue / Service Description'
            }
            placeholder={
              modalVehicle?.status === VEHICLE_STATUSES.MAINTENANCE
                ? 'e.g. Brake pads replaced and road-tested'
                : 'e.g. Engine oil service and rear brake inspection'
            }
            value={maintenanceNotes}
            onChange={(e) => setMaintenanceNotes(e.target.value)}
            required={modalVehicle?.status !== VEHICLE_STATUSES.MAINTENANCE}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={() => setModalVehicle(null)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={isSubmitting}>
              {modalVehicle?.status === VEHICLE_STATUSES.MAINTENANCE
                ? 'Complete Maintenance'
                : 'Start Maintenance'}
            </Button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
}
