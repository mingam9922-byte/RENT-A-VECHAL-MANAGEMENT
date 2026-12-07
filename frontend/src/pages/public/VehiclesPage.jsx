import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import PublicLayout from '../../layouts/PublicLayout';
import PageHeader from '../../components/layout/PageHeader';
import Select from '../../components/common/Select';
import EmptyState from '../../components/common/EmptyState';
import Pagination from '../../components/common/Pagination';
import VehicleCard from '../../components/vehicles/VehicleCard';
import { SAMPLE_PREVIEW_VEHICLES, VEHICLE_TYPES } from '../../utils/constants';

export default function VehiclesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialType = searchParams.get('type') || '';
  const [selectedType, setSelectedType] = useState(initialType);
  const [page, setPage] = useState(1);

  const filteredVehicles = useMemo(() => {
    if (!selectedType) return SAMPLE_PREVIEW_VEHICLES;
    return SAMPLE_PREVIEW_VEHICLES.filter((item) => item.vehicleType === selectedType);
  }, [selectedType]);

  const handleTypeChange = (event) => {
    const nextType = event.target.value;
    setSelectedType(nextType);
    setPage(1);
    if (nextType) {
      setSearchParams({ type: nextType });
    } else {
      setSearchParams({});
    }
  };

  return (
    <PublicLayout>
      <div className="editorial-container py-10">
        <PageHeader
          eyebrow="Public Fleet"
          title="Browse Vehicles"
          subtitle="Placeholder catalog page for Step 1. Live availability filtering against /api/vehicles will be integrated in upcoming frontend steps."
          actions={
            <div className="w-full sm:w-52">
              <Select
                aria-label="Filter by vehicle type"
                placeholder="All Two-Wheelers"
                value={selectedType}
                onChange={handleTypeChange}
                options={[
                  { value: VEHICLE_TYPES.BIKE, label: 'Bikes Only' },
                  { value: VEHICLE_TYPES.SCOOTER, label: 'Scooters Only' },
                ]}
              />
            </div>
          }
        />

        {filteredVehicles.length > 0 ? (
          <div className="space-y-8">
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filteredVehicles.map((vehicle) => (
                <VehicleCard key={vehicle.id} vehicle={vehicle} />
              ))}
            </div>

            <Pagination currentPage={page} totalPages={1} onPageChange={setPage} />
          </div>
        ) : (
          <EmptyState
            title="No sample vehicles match this filter"
            description="Adjust the category filter above to preview the design system vehicle cards."
          />
        )}
      </div>
    </PublicLayout>
  );
}
