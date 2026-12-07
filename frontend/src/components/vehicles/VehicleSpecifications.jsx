import { Calendar, Cog, Fuel, Palette, Shield, Tag } from 'lucide-react';
import { formatEnumLabel } from '../../utils/formatters';

export default function VehicleSpecifications({ vehicle }) {
  if (!vehicle) return null;

  const specRows = [
    {
      label: 'Vehicle Type',
      value: vehicle.vehicleType ? formatEnumLabel(vehicle.vehicleType) : null,
      icon: Tag,
    },
    {
      label: 'Brand',
      value: vehicle.brand || null,
      icon: Tag,
    },
    {
      label: 'Model',
      value: vehicle.model || null,
      icon: Tag,
    },
    {
      label: 'Fuel Type',
      value: vehicle.fuelType ? formatEnumLabel(vehicle.fuelType) : null,
      icon: Fuel,
    },
    {
      label: 'Engine Capacity',
      value: vehicle.engineCapacity || null,
      icon: Cog,
    },
    {
      label: 'Manufacturing Year',
      value: vehicle.manufacturingYear ? String(vehicle.manufacturingYear) : null,
      icon: Calendar,
    },
    {
      label: 'Vehicle Colour',
      value: vehicle.color || null,
      icon: Palette,
    },
    {
      label: 'Registration No.',
      value: vehicle.registrationNumber || null,
      icon: Shield,
    },
  ].filter((item) => item.value !== null && item.value !== undefined && item.value !== '');

  if (specRows.length === 0) return null;

  return (
    <section className="editorial-card p-6">
      <div className="border-b border-border pb-3">
        <h2 className="font-serif text-xl text-text-dark">Vehicle Specifications</h2>
        <p className="mt-1 text-xs text-text-muted">
          Verified details recorded by the rental shop for this specific two-wheeler.
        </p>
      </div>

      <dl className="mt-4 grid gap-4 sm:grid-cols-2">
        {specRows.map((spec) => {
          const Icon = spec.icon;
          return (
            <div
              key={spec.label}
              className="flex items-start gap-3 rounded-sm border border-border bg-background px-3.5 py-3"
            >
              <Icon className="mt-0.5 h-4 w-4 shrink-0 text-secondary" aria-hidden="true" />
              <div>
                <dt className="text-[11px] uppercase tracking-wider text-text-muted">
                  {spec.label}
                </dt>
                <dd className="mt-0.5 text-sm font-medium text-text-dark">{spec.value}</dd>
              </div>
            </div>
          );
        })}
      </dl>
    </section>
  );
}
