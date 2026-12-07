import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, QrCode, ShieldCheck, Wrench } from 'lucide-react';
import PublicLayout from '../../layouts/PublicLayout';
import { Button, HowItWorks, ShopLocation, StatusBadge } from '../../components/common';
import { FeaturedVehicles } from '../../components/vehicles';
import { VEHICLE_TYPES } from '../../utils/constants';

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

function CategoryIllustration({ type }) {
  const isScooter = type === VEHICLE_TYPES.SCOOTER;
  return (
    <div className="flex h-36 w-full items-center justify-center rounded-sm border border-border bg-surface p-4">
      {isScooter ? (
        <svg viewBox="0 0 180 90" className="h-24 w-44" fill="none" aria-hidden="true">
          <circle cx="44" cy="66" r="15" stroke="#242424" strokeWidth="3.5" fill="#F7F5F1" />
          <circle cx="136" cy="66" r="15" stroke="#242424" strokeWidth="3.5" fill="#F7F5F1" />
          <path
            d="M44 66 C44 46, 66 44, 84 44 L100 44 C103 60, 110 66, 126 66 M128 24 L118 60 M118 24 L135 24"
            stroke="#6E99B0"
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M54 39 L86 39" stroke="#55521F" strokeWidth="5" strokeLinecap="round" />
        </svg>
      ) : (
        <svg viewBox="0 0 180 90" className="h-24 w-44" fill="none" aria-hidden="true">
          <circle cx="40" cy="64" r="17" stroke="#242424" strokeWidth="3.5" fill="#F7F5F1" />
          <circle cx="140" cy="64" r="17" stroke="#242424" strokeWidth="3.5" fill="#F7F5F1" />
          <path
            d="M40 64 L72 34 L112 34 L140 64 M72 34 L90 64 L112 34 M112 34 L122 20 L134 20"
            stroke="#C96A4D"
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M62 31 L88 31" stroke="#55521F" strokeWidth="5" strokeLinecap="round" />
        </svg>
      )}
    </div>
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

            {/* Indian Two-Wheeler Editorial Visual */}
            <div className="lg:col-span-5">
              <div className="editorial-card space-y-5 p-6">
                <div className="rounded-sm border border-border bg-background p-5">
                  <svg
                    viewBox="0 0 280 128"
                    className="mx-auto h-32 w-full max-w-xs"
                    fill="none"
                    aria-label="Illustration of Indian two-wheeler scooter and commuter bike"
                  >
                    <line x1="12" y1="108" x2="268" y2="108" stroke="#D8D5CF" strokeWidth="2.5" strokeLinecap="round" />
                    {/* Motorcycle Silhouette */}
                    <circle cx="62" cy="90" r="16" stroke="#242424" strokeWidth="3.5" fill="#FFFFFF" />
                    <circle cx="136" cy="90" r="16" stroke="#242424" strokeWidth="3.5" fill="#FFFFFF" />
                    <path
                      d="M62 90 L86 64 L118 64 L136 90 M86 64 L100 88 L118 64 M118 64 L125 50 L135 50"
                      stroke="#C96A4D"
                      strokeWidth="4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <path d="M76 60 L96 60" stroke="#55521F" strokeWidth="4.5" strokeLinecap="round" />

                    {/* Scooter Silhouette */}
                    <circle cx="182" cy="92" r="13" stroke="#242424" strokeWidth="3.5" fill="#FFFFFF" />
                    <circle cx="242" cy="92" r="13" stroke="#242424" strokeWidth="3.5" fill="#FFFFFF" />
                    <path
                      d="M182 92 C182 76, 198 74, 210 74 L222 74 C224 86, 228 92, 236 92 M238 56 L230 88 M231 56 L242 56"
                      stroke="#6E99B0"
                      strokeWidth="4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <path d="M188 70 L212 70" stroke="#55521F" strokeWidth="4.5" strokeLinecap="round" />
                  </svg>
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
                  <CategoryIllustration type={category.type} />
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
