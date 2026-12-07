import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import PublicLayout from '../../layouts/PublicLayout';
import PageHeader from '../../components/layout/PageHeader';
import Button from '../../components/common/Button';
import VehicleImage from '../../components/vehicles/VehicleImage';
import VehicleStatus from '../../components/vehicles/VehicleStatus';
import { SAMPLE_PREVIEW_VEHICLES } from '../../utils/constants';
import { formatCurrency, formatEnumLabel } from '../../utils/formatters';

export default function VehicleDetailPage() {
  const { id } = useParams();
  const sampleVehicle =
    SAMPLE_PREVIEW_VEHICLES.find((item) => item.id === id) || SAMPLE_PREVIEW_VEHICLES[0];

  return (
    <PublicLayout>
      <div className="editorial-container py-10">
        <div className="mb-4">
          <Link to="/vehicles" className="inline-flex items-center gap-1.5 text-sm text-text-muted hover:text-text-dark">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Browse Vehicles
          </Link>
        </div>

        <PageHeader
          eyebrow={`Vehicle Detail Route (/vehicles/${id || 'preview'})`}
          title={sampleVehicle.name}
          subtitle="Step 1 layout placeholder. Live pricing, date-range availability checking, and booking submission connect in later steps."
          actions={<VehicleStatus status={sampleVehicle.status} />}
        />

        <div className="grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <VehicleImage
              alt={sampleVehicle.name}
              vehicleType={sampleVehicle.vehicleType}
              className="h-72"
            />
          </div>

          <div className="editorial-card space-y-5 p-6 lg:col-span-5">
            <div className="border-b border-border pb-4">
              <p className="text-xs uppercase tracking-wider text-text-muted">Static UI Sample</p>
              <h2 className="mt-1 font-serif text-xl text-text-dark">Rate Summary</h2>
            </div>

            <dl className="space-y-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-text-muted">Category</dt>
                <dd className="font-medium text-text-dark">{formatEnumLabel(sampleVehicle.vehicleType)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-text-muted">Fuel Type</dt>
                <dd className="font-medium text-text-dark">{formatEnumLabel(sampleVehicle.fuelType)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-text-muted">Hourly Rate (Preview)</dt>
                <dd className="font-medium text-text-dark">{formatCurrency(sampleVehicle.hourlyRate)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-text-muted">Daily Rate (Preview)</dt>
                <dd className="font-medium text-text-dark">{formatCurrency(sampleVehicle.dailyRate)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-text-muted">Security Deposit (Preview)</dt>
                <dd className="font-medium text-text-dark">{formatCurrency(sampleVehicle.securityDeposit)}</dd>
              </div>
            </dl>

            <div className="pt-2">
              <Button variant="primary" fullWidth disabled>
                Booking Opens in Next Step
              </Button>
            </div>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}
