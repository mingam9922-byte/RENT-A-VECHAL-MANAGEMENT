import { CreditCard, ShieldCheck } from 'lucide-react';

export default function PaymentMethodSelector({ gatewayName = 'RAZORPAY', isTestKey = false }) {
  return (
    <section className="editorial-card space-y-4 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <div>
          <h3 className="text-base font-medium text-text-dark">Payment Gateway</h3>
          <p className="text-xs text-text-muted">
            Single combined payment for rental charges, GST, and refundable security deposit.
          </p>
        </div>

        {gatewayName === 'DEMO_SIMULATED' ? (
          <span className="rounded-sm border border-primary/35 bg-primary-soft px-2.5 py-0.5 text-[11px] font-medium text-primary">
            Simulated Demo Mode
          </span>
        ) : isTestKey ? (
          <span className="rounded-sm border border-secondary/35 bg-secondary-soft px-2.5 py-0.5 text-[11px] font-medium text-text-dark">
            Sandbox / Test Mode
          </span>
        ) : null}
      </div>

      <div className="flex items-start gap-3 rounded-sm border border-primary/35 bg-primary-soft/50 p-4">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm border border-primary/25 bg-surface text-primary">
          <CreditCard className="h-4 w-4" aria-hidden="true" />
        </div>
        <div className="space-y-1 text-xs">
          <p className="text-sm font-medium text-text-dark">
            {gatewayName === 'DEMO_SIMULATED'
              ? 'Demo Simulated Checkout (No Real Charge)'
              : gatewayName === 'RAZORPAY'
                ? 'Razorpay Online Checkout'
                : gatewayName}
          </p>
          <p className="leading-relaxed text-text-muted">
            {gatewayName === 'DEMO_SIMULATED'
              ? 'Evaluators use a simulated local order inside isolated demo records. No external Razorpay transaction or bank/UPI charge occurs.'
              : 'Supports UPI, Debit/Credit Cards, and NetBanking inside Razorpay\u2019s hosted checkout modal. Card numbers and CVVs are never entered or stored on this website.'}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 text-[11px] text-text-muted">
        <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-olive" aria-hidden="true" />
        <span>
          Booking confirmation occurs strictly after backend HMAC signature &amp; gateway payment
          verification.
        </span>
      </div>
    </section>
  );
}
