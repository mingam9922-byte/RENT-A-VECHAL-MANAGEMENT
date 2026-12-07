import { Bike, CheckCircle2, CreditCard, MapPin } from 'lucide-react';

const STEPS = [
  {
    number: '01',
    icon: Bike,
    title: 'Browse Vehicles',
    description:
      'Explore available Indian bikes and scooters with transparent hourly or daily rental pricing.',
  },
  {
    number: '02',
    icon: CheckCircle2,
    title: 'Select Your Vehicle',
    description:
      'Review engine specs, fuel type, refundable security deposit, and real-time availability.',
  },
  {
    number: '03',
    icon: CreditCard,
    title: 'Book and Pay Online',
    description:
      'Reserve your time slot with clear GST billing and refundable security deposit protection.',
  },
  {
    number: '04',
    icon: MapPin,
    title: 'Visit the Shop and Collect Your Vehicle',
    description:
      'Present your booking QR at our single rental hub for a guided inspection and quick pickup.',
  },
];

export default function HowItWorks({ className = '' }) {
  return (
    <section id="how-it-works" className={`border-b border-border bg-surface py-12 sm:py-16 ${className}`}>
      <div className="editorial-container">
        <div className="mb-8 max-w-2xl">
          <p className="text-xs font-medium uppercase tracking-wider text-primary">How It Works</p>
          <h2 className="mt-1 font-serif text-2xl text-text-dark sm:text-3xl">
            Four Simple Steps to Hit the Road
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-text-muted">
            One neighborhood shop, clear pickup verification, and zero guesswork from booking to
            return.
          </p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step) => {
            const Icon = step.icon;
            return (
              <div
                key={step.number}
                className="flex flex-col justify-between rounded-md border border-border bg-background p-5"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="flex h-10 w-10 items-center justify-center rounded-sm border border-border bg-surface text-primary">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="font-serif text-xl text-warm-grey">{step.number}</span>
                  </div>

                  <h3 className="mt-4 text-base font-medium text-text-dark">{step.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-text-muted">
                    {step.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
