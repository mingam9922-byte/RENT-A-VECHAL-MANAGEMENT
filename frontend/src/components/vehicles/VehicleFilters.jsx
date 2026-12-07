import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import Button from '../common/Button';
import Input from '../common/Input';
import Select from '../common/Select';
import { VEHICLE_STATUSES, VEHICLE_TYPES } from '../../utils/constants';

export default function VehicleFilters({
  filters,
  brandOptions = [],
  modelOptions = [],
  isStaffViewer = false,
  onChange,
  onClear,
  className = '',
}) {
  const handleFieldChange = (field) => (event) => {
    onChange?.({
      ...filters,
      [field]: event.target.value,
      ...(field === 'brand' ? { model: '' } : {}),
    });
  };

  const availabilityOptions = isStaffViewer
    ? [
        { value: VEHICLE_STATUSES.AVAILABLE, label: 'Available' },
        { value: VEHICLE_STATUSES.RENTED, label: 'Rented' },
        { value: VEHICLE_STATUSES.MAINTENANCE, label: 'Under Maintenance' },
        { value: VEHICLE_STATUSES.INACTIVE, label: 'Unavailable (Inactive)' },
      ]
    : [{ value: VEHICLE_STATUSES.AVAILABLE, label: 'Available Now' }];

  return (
    <section
      aria-label="Vehicle filters"
      className={`editorial-card space-y-4 p-4 sm:p-5 ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <div className="flex items-center gap-2 text-sm font-medium text-text-dark">
          <SlidersHorizontal className="h-4 w-4 text-primary" aria-hidden="true" />
          <span>Filter Fleet</span>
        </div>

        <Button type="button" variant="ghost" size="sm" onClick={onClear}>
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Clear Filters
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <Select
          label="Category"
          placeholder="All Vehicles"
          value={filters.vehicleType}
          onChange={handleFieldChange('vehicleType')}
          options={[
            { value: VEHICLE_TYPES.BIKE, label: 'Bikes' },
            { value: VEHICLE_TYPES.SCOOTER, label: 'Scooters' },
          ]}
        />

        <Select
          label="Brand"
          placeholder="All Brands"
          value={filters.brand}
          onChange={handleFieldChange('brand')}
          options={brandOptions.map((brand) => ({ value: brand, label: brand }))}
        />

        <Select
          label="Model"
          placeholder="All Models"
          value={filters.model}
          onChange={handleFieldChange('model')}
          options={modelOptions.map((model) => ({ value: model, label: model }))}
        />

        <Input
          label="Min Price (₹)"
          type="number"
          min="0"
          placeholder="0"
          value={filters.minPrice}
          onChange={handleFieldChange('minPrice')}
        />

        <Input
          label="Max Price (₹)"
          type="number"
          min="0"
          placeholder="Any"
          value={filters.maxPrice}
          onChange={handleFieldChange('maxPrice')}
        />

        <Select
          label="Availability"
          placeholder={isStaffViewer ? 'All Statuses' : 'Available Vehicles'}
          value={filters.status}
          onChange={handleFieldChange('status')}
          options={availabilityOptions}
        />
      </div>

      {!isStaffViewer ? (
        <p className="text-[11px] text-text-muted">
          Public catalog displays currently <strong>AVAILABLE</strong> bikes and scooters enforced
          by the backend API. Vehicles in maintenance or active rentals cannot be booked.
        </p>
      ) : null}
    </section>
  );
}
