import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import PublicLayout from '../../layouts/PublicLayout';
import PageHeader from '../../components/layout/PageHeader';
import { Button, ErrorMessage, Pagination } from '../../components/common';
import {
  VehicleFilters,
  VehicleGrid,
  VehicleSearch,
  VehicleSort,
} from '../../components/vehicles';
import { useAuth } from '../../context/AuthContext';
import vehicleService from '../../services/vehicle.service';
import { ROLES, VEHICLE_TYPES } from '../../utils/constants';
import { extractApiErrorMessage } from '../../utils/validators';

const PAGE_LIMIT = 9;

const INITIAL_FILTERS = {
  vehicleType: '',
  brand: '',
  model: '',
  minPrice: '',
  maxPrice: '',
  status: '',
};

const CATEGORY_TABS = [
  { value: '', label: 'All Vehicles' },
  { value: VEHICLE_TYPES.BIKE, label: 'Bikes' },
  { value: VEHICLE_TYPES.SCOOTER, label: 'Scooters' },
];

export default function VehiclesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { role } = useAuth();
  const isStaffViewer = role === ROLES.SHOPKEEPER || role === ROLES.ADMIN;

  const [searchInput, setSearchInput] = useState(() => searchParams.get('search') || '');
  const [debouncedSearch, setDebouncedSearch] = useState(() => searchParams.get('search') || '');
  const [filters, setFilters] = useState(() => ({
    ...INITIAL_FILTERS,
    vehicleType: searchParams.get('vehicleType') || searchParams.get('type') || '',
  }));
  const [sortOption, setSortOption] = useState('recent');
  const [page, setPage] = useState(1);

  const [vehicles, setVehicles] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: PAGE_LIMIT, total: 0, totalPages: 1 });
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const paramVehicleType = searchParams.get('vehicleType') || searchParams.get('type') || '';
    if (paramVehicleType !== filters.vehicleType) {
      setFilters((prev) => ({ ...prev, vehicleType: paramVehicleType }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const fetchVehicles = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');

    let sortBy = 'createdAt';
    let sortOrder = 'desc';
    if (sortOption === 'price_asc') {
      sortBy = 'rentalPrice';
      sortOrder = 'asc';
    } else if (sortOption === 'price_desc') {
      sortBy = 'rentalPrice';
      sortOrder = 'desc';
    }

    const minPriceNum = filters.minPrice !== '' ? Number(filters.minPrice) : undefined;
    const maxPriceNum = filters.maxPrice !== '' ? Number(filters.maxPrice) : undefined;

    if (
      minPriceNum !== undefined &&
      maxPriceNum !== undefined &&
      !Number.isNaN(minPriceNum) &&
      !Number.isNaN(maxPriceNum) &&
      minPriceNum > maxPriceNum
    ) {
      setIsLoading(false);
      setErrorMessage('Minimum price cannot be greater than maximum price.');
      return;
    }

    try {
      const response = await vehicleService.getVehicles({
        page,
        limit: PAGE_LIMIT,
        search: debouncedSearch || undefined,
        vehicleType: filters.vehicleType || undefined,
        status: isStaffViewer ? filters.status || undefined : filters.status || undefined,
        minPrice: !Number.isNaN(minPriceNum) ? minPriceNum : undefined,
        maxPrice: !Number.isNaN(maxPriceNum) ? maxPriceNum : undefined,
        sortBy,
        sortOrder,
      });

      const payload = response?.data || {};
      setVehicles(payload.vehicles || []);
      setPagination(
        payload.pagination || { page, limit: PAGE_LIMIT, total: 0, totalPages: 1 }
      );
    } catch (error) {
      setErrorMessage(
        extractApiErrorMessage(error, 'Unable to load vehicles from the server right now.')
      );
      setVehicles([]);
    } finally {
      setIsLoading(false);
    }
  }, [page, debouncedSearch, filters, sortOption, isStaffViewer]);

  useEffect(() => {
    fetchVehicles();
  }, [fetchVehicles]);

  const brandOptions = useMemo(() => {
    const unique = new Set(vehicles.map((item) => item.brand).filter(Boolean));
    return Array.from(unique).sort((a, b) => a.localeCompare(b));
  }, [vehicles]);

  const modelOptions = useMemo(() => {
    const source = filters.brand
      ? vehicles.filter((item) => item.brand === filters.brand)
      : vehicles;
    const unique = new Set(source.map((item) => item.model).filter(Boolean));
    return Array.from(unique).sort((a, b) => a.localeCompare(b));
  }, [vehicles, filters.brand]);

  const visibleVehicles = useMemo(() => {
    let result = [...vehicles];

    if (filters.brand) {
      result = result.filter((item) => item.brand === filters.brand);
    }
    if (filters.model) {
      result = result.filter((item) => item.model === filters.model);
    }
    if (sortOption === 'brand_asc') {
      result.sort((a, b) => (a.brand || '').localeCompare(b.brand || ''));
    }

    return result;
  }, [vehicles, filters.brand, filters.model, sortOption]);

  const syncUrlCategory = (nextType) => {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('type');
    if (nextType) {
      nextParams.set('vehicleType', nextType);
    } else {
      nextParams.delete('vehicleType');
    }
    setSearchParams(nextParams, { replace: true });
  };

  const handleCategoryTabClick = (nextType) => {
    setFilters((prev) => ({ ...prev, vehicleType: nextType }));
    setPage(1);
    syncUrlCategory(nextType);
  };

  const handleFiltersChange = (nextFilters) => {
    if (nextFilters.vehicleType !== filters.vehicleType) {
      syncUrlCategory(nextFilters.vehicleType);
    }
    setFilters(nextFilters);
    setPage(1);
  };

  const handleClearFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setFilters(INITIAL_FILTERS);
    setSortOption('recent');
    setPage(1);
    setSearchParams({}, { replace: true });
  };

  return (
    <PublicLayout>
      <div className="editorial-container py-10">
        <PageHeader
          eyebrow="Single Rental Shop Fleet"
          title="Explore Our Vehicles"
          subtitle="Search available Indian bikes and scooters, filter by category, brand, model, or price range, and inspect full specifications."
          actions={
            <VehicleSort
              value={sortOption}
              onChange={(nextSort) => {
                setSortOption(nextSort);
                setPage(1);
              }}
            />
          }
        />

        <div className="space-y-6">
          {/* Category Tabs + Search */}
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div className="flex flex-wrap gap-2" role="tablist" aria-label="Vehicle categories">
              {CATEGORY_TABS.map((tab) => {
                const isActive = filters.vehicleType === tab.value;
                return (
                  <Button
                    key={tab.label}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    variant={isActive ? 'primary' : 'outline'}
                    size="sm"
                    onClick={() => handleCategoryTabClick(tab.value)}
                  >
                    {tab.label}
                  </Button>
                );
              })}
            </div>

            <div className="w-full lg:max-w-md">
              <VehicleSearch value={searchInput} onChange={setSearchInput} />
            </div>
          </div>

          {/* Filter Panel */}
          <VehicleFilters
            filters={filters}
            brandOptions={brandOptions}
            modelOptions={modelOptions}
            isStaffViewer={isStaffViewer}
            onChange={handleFiltersChange}
            onClear={handleClearFilters}
          />

          {errorMessage ? (
            <ErrorMessage title="Unable to Load Fleet" message={errorMessage} />
          ) : null}

          <div className="flex items-center justify-between text-xs text-text-muted">
            <p>
              Showing <strong className="text-text-dark">{visibleVehicles.length}</strong>{' '}
              {pagination.total ? `of ${pagination.total} ` : ''}vehicle
              {visibleVehicles.length === 1 ? '' : 's'}
            </p>
            {sortOption === 'brand_asc' ? (
              <span>Sorted alphabetically by brand on the current page</span>
            ) : null}
          </div>

          <VehicleGrid
            vehicles={visibleVehicles}
            isLoading={isLoading}
            skeletonCount={6}
            emptyTitle="No matching vehicles found"
            emptyDescription="No vehicles matched your search or filter criteria. Clear filters to view available inventory."
            onClearFilters={handleClearFilters}
          />

          <Pagination
            currentPage={pagination.page || page}
            totalPages={pagination.totalPages || 1}
            onPageChange={(nextPage) => {
              setPage(nextPage);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        </div>
      </div>
    </PublicLayout>
  );
}
