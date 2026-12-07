import { Bike } from 'lucide-react';
import EmptyState from '../common/EmptyState';
import Button from '../common/Button';
import VehicleCard from './VehicleCard';

function VehicleCardSkeleton() {
  return (
    <div className="editorial-card animate-pulse space-y-4 p-4" aria-hidden="true">
      <div className="aspect-[16/10] w-full rounded-sm bg-warm-grey/50" />
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 space-y-2">
          <div className="h-3 w-24 rounded bg-warm-grey/60" />
          <div className="h-5 w-40 rounded bg-warm-grey/70" />
        </div>
        <div className="h-5 w-20 rounded bg-warm-grey/50" />
      </div>
      <div className="flex gap-3">
        <div className="h-3 w-16 rounded bg-warm-grey/50" />
        <div className="h-3 w-28 rounded bg-warm-grey/50" />
      </div>
      <div className="flex items-center justify-between border-t border-border pt-4">
        <div className="h-6 w-20 rounded bg-warm-grey/60" />
        <div className="h-9 w-24 rounded-sm bg-warm-grey/60" />
      </div>
    </div>
  );
}

export default function VehicleGrid({
  vehicles = [],
  isLoading = false,
  skeletonCount = 6,
  emptyTitle = 'No vehicles found',
  emptyDescription = 'Try adjusting your search or filter criteria, or check back later.',
  onClearFilters,
}) {
  if (isLoading) {
    return (
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: skeletonCount }).map((_, index) => (
          <VehicleCardSkeleton key={index} />
        ))}
      </div>
    );
  }

  if (!vehicles || vehicles.length === 0) {
    return (
      <EmptyState
        icon={Bike}
        title={emptyTitle}
        description={emptyDescription}
        action={
          onClearFilters ? (
            <Button variant="outline" size="sm" onClick={onClearFilters}>
              Clear All Filters
            </Button>
          ) : null
        }
      />
    );
  }

  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {vehicles.map((vehicle) => (
        <VehicleCard key={vehicle.id} vehicle={vehicle} />
      ))}
    </div>
  );
}
