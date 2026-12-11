import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, QrCode, ShieldCheck, Wrench } from 'lucide-react';
import PublicLayout from '../../layouts/PublicLayout';
import { Button, HowItWorks, ShopLocation, StatusBadge } from '../../components/common';
import { FeaturedVehicles, VehicleImage } from '../../components/vehicles';
import { VEHICLE_TYPES } from '../../utils/constants';
import { VEHICLE_CATEGORY_IMAGES } from '../../utils/vehicleAssets';

const CATEGORIES = [
  {
    type: VEHICLE_TYPES.BIKE,
    title: 'Indian Commuter & Touring Bikes',
    description:
      'Geared motorcycles suited for daily office commutes, campus rides, and comfortable highway journeys.',
    badge: 'Bikes',
    tone: 'olive',
  },
  {
    type: VEHICLE_TYPES.SCOOTER,
    title: 'City & Electric Scooters',
    description:
      'Easy step-through automatic scooters designed for nimble traffic weaving and quick city errands.',
    badge: 'Scooters',
    tone: 'secondary',
  },
];

function CategoryPhoto({ type }) {
  const asset = VEHICLE_CATEGORY_IMAGES[type] || VEHICLE_CATEGORY_IMAGES[VEHICLE_TYPES.BIKE];
  return (
    <VehicleImage
      src={asset.imageUrl}
      alt={asset.alt}
      vehicleType={type}
      aspectClass="aspect-[16/10]"
    />
  );
}

export default function HomePage() {
  const { hash } = useLocation();

  useEffect(() => {
    if (!hash) return;
    const targetId = hash.replace(/^#/, '');
    const element = document.getElementById(targetId);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    }
  }, [hash]);

  return (
    <PublicLayout>
      {/* Hero Section */}
      <section className="border-b border-border bg-background">
        <div className="editorial-container py-12 sm:py-16 lg:py-20">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-sm border border-border bg-surface px-3 py-1 text-xs font-medium text-text-muted">
                <span className="h-2 w-2 rounded-full bg-primary" />
                Single-Shop Indian Two-Wheeler Rentals
              </div>

              <h1 className="font-serif text-3xl leading-tight text-text-dark sm:text-5xl sm:leading-[1.12]">
                Find Your Ride, Start Your Journey.
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-text-muted sm:text-lg">
                Rent your favourite bike or scooter with ease. Choose your vehicle, book your time
                and enjoy your journey.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link to="/vehicles">
                  <Button variant="primary" size="lg">
                    Explore Vehicles
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </Link>
                <a href="#how-it-works">
                  <Button variant="outline" size="lg">
                    How It Works
                  </Button>
                </a>
              </div>
            </div>

            {/* Indian Two-Wheeler Visual Showcase */}
            <div className="lg:col-span-5">
              <div className="editorial-card space-y-5 p-6">
                <div className="grid grid-cols-2 gap-3">
                  <VehicleImage
                    src={VEHICLE_CATEGORY_IMAGES[VEHICLE_TYPES.BIKE].imageUrl}
                    alt={VEHICLE_CATEGORY_IMAGES[VEHICLE_TYPES.BIKE].alt}
                    vehicleType={VEHICLE_TYPES.BIKE}
                    aspectClass="aspect-[4/3]"
                    loading="eager"
                  />
                  <VehicleImage
                    src={VEHICLE_CATEGORY_IMAGES[VEHICLE_TYPES.SCOOTER].imageUrl}
                    alt={VEHICLE_CATEGORY_IMAGES[VEHICLE_TYPES.SCOOTER].alt}
                    vehicleType={VEHICLE_TYPES.SCOOTER}
                    aspectClass="aspect-[4/3]"
                    loading="eager"
                  />
                </div>

                <div className="grid gap-3 text-xs sm:grid-cols-3">
                  <div className="rounded-sm border border-border bg-background p-3">
                    <ShieldCheck className="h-4 w-4 text-olive" aria-hidden="true" />
                    <p className="mt-1.5 font-medium text-text-dark">Clear Deposits</p>
                    <p className="mt-0.5 text-text-muted">Refundable security deposit terms</p>
                  </div>
                  <div className="rounded-sm border border-border bg-background p-3">
                    <QrCode className="h-4 w-4 text-primary" aria-hidden="true" />
                    <p className="mt-1.5 font-medium text-text-dark">QR Pickup</p>
                    <p className="mt-0.5 text-text-muted">Verified handover at shop desk</p>
                  </div>
                  <div className="rounded-sm border border-border bg-background p-3">
                    <Wrench className="h-4 w-4 text-secondary" aria-hidden="true" />
                    <p className="mt-1.5 font-medium text-text-dark">Maintained Fleet</p>
                    <p className="mt-0.5 text-text-muted">Serviced two-wheelers only</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Vehicle Category Section */}
      <section className="border-b border-border bg-surface py-12 sm:py-16">
        <div className="editorial-container">
          <div className="mb-8 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-primary">
                Vehicle Categories
              </p>
              <h2 className="mt-1 font-serif text-2xl text-text-dark sm:text-3xl">
                Choose Bikes or Scooters
              </h2>
            </div>
            <Link to="/vehicles" className="text-sm font-medium text-primary hover:underline">
              Browse complete fleet
            </Link>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            {CATEGORIES.map((category) => (
              <div
                key={category.type}
                className="flex flex-col justify-between gap-5 rounded-md border border-border bg-background p-6"
              >
                <div className="space-y-4">
                  <CategoryPhoto type={category.type} />
                  <div>
                    <StatusBadge label={category.badge} tone={category.tone} />
                    <h3 className="mt-3 font-serif text-xl text-text-dark">{category.title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-text-muted">
                      {category.description}
                    </p>
                  </div>
                </div>

                <div>
                  <Link to={`/vehicles?vehicleType=${category.type}`}>
                    <Button variant="outline" size="sm">
                      Explore {category.badge}
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Live Featured Vehicles */}
      <FeaturedVehicles />

      {/* Four-Step How It Works */}
      <HowItWorks />

      {/* About Single Rental Shop */}
      <section id="about" className="border-b border-border bg-surface py-12 sm:py-14">
        <div className="editorial-container">
          <div className="editorial-card grid gap-6 bg-background p-6 sm:p-8 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <p className="text-xs font-medium uppercase tracking-wider text-secondary">
                About Our Service
              </p>
              <h2 className="mt-1 font-serif text-2xl text-text-dark sm:text-3xl">
                One Shop, Transparent Rentals
              </h2>
            </div>
            <div className="space-y-3 text-sm leading-relaxed text-text-muted lg:col-span-7">
              <p>
                VeloRent operates from a single local rental shop focused exclusively on dependable
                two-wheelers—petrol commuters, geared motorcycles, and urban scooters.
              </p>
              <p>
                Every reservation separates base rental rates, applicable GST, and refundable
                security deposits, backed by QR-verified counter pickup and return inspection logs.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Single Rental Shop Location */}
      <ShopLocation />
    </PublicLayout>
  );
}
