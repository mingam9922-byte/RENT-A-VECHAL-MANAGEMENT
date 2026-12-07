import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import vehicleService from '../../services/vehicle.service';
import Button from '../common/Button';
import ErrorMessage from '../common/ErrorMessage';
import VehicleGrid from './VehicleGrid';

export default function FeaturedVehicles() {
  const [vehicles, setVehicles] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    let isMounted = true;

    async function loadFeaturedVehicles() {
      setIsLoading(true);
      setErrorMessage('');
      try {
        const response = await vehicleService.getVehicles({
          page: 1,
          limit: 6,
          sortBy: 'createdAt',
          sortOrder: 'desc',
        });
        if (isMounted) {
          setVehicles(response?.data?.vehicles || []);
        }
      } catch (error) {
        if (isMounted) {
          setErrorMessage(
            error?.message || 'Unable to fetch featured vehicles from the backend API.'
          );
          setVehicles([]);
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    loadFeaturedVehicles();
    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <section className="border-b border-border bg-background py-12 sm:py-16">
      <div className="editorial-container">
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-secondary">
              Live Fleet Inventory
            </p>
            <h2 className="mt-1 font-serif text-2xl text-text-dark sm:text-3xl">
              Featured Bikes &amp; Scooters
            </h2>
            <p className="mt-1 max-w-xl text-sm text-text-muted">
              Real-time vehicles loaded directly from our rental shop inventory with actual hourly
              or daily pricing.
            </p>
          </div>

          <Link to="/vehicles">
            <Button variant="secondary" size="sm">
              Explore All Vehicles
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </Link>
        </div>

        {errorMessage ? (
          <ErrorMessage title="Fleet Unavailable" message={errorMessage} className="mb-6" />
        ) : null}

        <VehicleGrid
          vehicles={vehicles}
          isLoading={isLoading}
          skeletonCount={3}
          emptyTitle="No available vehicles right now"
          emptyDescription="Once the shopkeeper adds available bikes or scooters to the backend fleet, they will appear here automatically."
        />
      </div>
    </section>
  );
}
