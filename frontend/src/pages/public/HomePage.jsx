import { Link } from 'react-router-dom';
import { ArrowRight, Bike, CalendarCheck, QrCode, ShieldCheck } from 'lucide-react';
import PublicLayout from '../../layouts/PublicLayout';
import Button from '../../components/common/Button';
import StatusBadge from '../../components/common/StatusBadge';
import VehicleCard from '../../components/vehicles/VehicleCard';
import { SAMPLE_PREVIEW_VEHICLES } from '../../utils/constants';

const CATEGORIES = [
  {
    type: 'BIKE',
    title: 'Commuter & Touring Bikes',
    description:
      'Geared motorcycles suited for daily city commutes, highway runs, and comfortable two-up rides.',
    badge: 'Bikes',
    tone: 'olive',
  },
  {
    type: 'SCOOTER',
    title: 'City & Electric Scooters',
    description:
      'Easy step-through automatic scooters ideal for quick errands, campus travel, and narrow city lanes.',
    badge: 'Scooters',
    tone: 'secondary',
  },
];

const WORKFLOW_STEPS = [
  {
    icon: Bike,
    title: '1. Select Your Two-Wheeler',
    description: 'Compare hourly and daily rates along with refundable security deposit terms.',
  },
  {
    icon: CalendarCheck,
    title: '2. Reserve & Pay Transparently',
    description: 'Single-checkout GST rental calculation and deposit hold without hidden surcharges.',
  },
  {
    icon: QrCode,
    title: '3. QR Pickup & Guided Return',
    description: 'Fast shop-desk QR verification with clear pre-ride and post-ride inspection.',
  },
];

export default function HomePage() {
  return (
    <PublicLayout>
      {/* Hero Section */}
      <section className="border-b border-border bg-background">
        <div className="editorial-container py-14 sm:py-20">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-sm border border-border bg-surface px-3 py-1 text-xs font-medium text-text-muted">
                <span className="h-2 w-2 rounded-full bg-primary" />
                Single-Shop Two-Wheeler Fleet
              </div>

              <h1 className="font-serif text-3xl leading-tight text-text-dark sm:text-5xl sm:leading-[1.12]">
                Find Your Ride, Start Your Journey.
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-text-muted sm:text-lg">
                Rent reliable bikes and scooters from one trusted neighborhood hub. Transparent
                hourly and daily pricing, refundable deposits, and quick QR-verified pickup.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link to="/vehicles">
                  <Button variant="primary" size="lg">
                    Browse Vehicles
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </Link>
                <Link to="/login">
                  <Button variant="outline" size="lg">
                    Customer Login
                  </Button>
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="editorial-card space-y-5 p-6">
                <div className="flex items-center justify-between border-b border-border pb-4">
                  <div>
                    <p className="text-xs uppercase tracking-wider text-text-muted">
                      How Rentals Work
                    </p>
                    <h2 className="mt-0.5 font-serif text-xl text-text-dark">
                      Simple Desk Handover
                    </h2>
                  </div>
                  <ShieldCheck className="h-6 w-6 text-olive" aria-hidden="true" />
                </div>

                <div className="space-y-4">
                  {WORKFLOW_STEPS.map((step) => {
                    const Icon = step.icon;
                    return (
                      <div key={step.title} className="flex items-start gap-3">
                        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-sm border border-border bg-background text-primary">
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </div>
                        <div>
                          <h3 className="text-sm font-medium text-text-dark">{step.title}</h3>
                          <p className="mt-0.5 text-xs leading-relaxed text-text-muted">
                            {step.description}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Category Preview */}
      <section className="border-b border-border bg-surface py-12 sm:py-16">
        <div className="editorial-container">
          <div className="mb-8 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-primary">Categories</p>
              <h2 className="mt-1 font-serif text-2xl text-text-dark sm:text-3xl">
                Bikes &amp; Scooters for Every Route
              </h2>
            </div>
            <Link to="/vehicles" className="text-sm font-medium text-primary hover:underline">
              Explore all categories
            </Link>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            {CATEGORIES.map((category) => (
              <div
                key={category.type}
                className="flex flex-col justify-between rounded-md border border-border bg-background p-6"
              >
                <div>
                  <StatusBadge label={category.badge} tone={category.tone} />
                  <h3 className="mt-4 font-serif text-xl text-text-dark">{category.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-text-muted">
                    {category.description}
                  </p>
                </div>

                <div className="mt-6">
                  <Link to={`/vehicles?type=${category.type}`}>
                    <Button variant="outline" size="sm">
                      View {category.badge}
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Sample Vehicle Cards Preview */}
      <section className="bg-background py-12 sm:py-16">
        <div className="editorial-container">
          <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-secondary">
                UI Component Preview
              </p>
              <h2 className="mt-1 font-serif text-2xl text-text-dark sm:text-3xl">
                Sample Fleet Cards
              </h2>
              <p className="mt-1 text-sm text-text-muted">
                Static design preview cards showing typography, status badges, and pricing layout.
                Live backend inventory is not yet connected in Step 1.
              </p>
            </div>

            <Link to="/vehicles">
              <Button variant="secondary" size="sm">
                Open Fleet Page
              </Button>
            </Link>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {SAMPLE_PREVIEW_VEHICLES.map((vehicle) => (
              <VehicleCard key={vehicle.id} vehicle={vehicle} />
            ))}
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
