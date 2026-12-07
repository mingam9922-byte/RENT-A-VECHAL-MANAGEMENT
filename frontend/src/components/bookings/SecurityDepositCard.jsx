import { ShieldCheck } from 'lucide-react';
import { formatCurrencyExact } from '../../utils/formatters';

export default function SecurityDepositCard({ depositAmount = 1000, depositStatus }) {
  return (
    <section className="editorial-card space-y-3 p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-sm border border-olive/30 bg-olive-soft text-olive">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h3 className="text-sm font-medium text-text-dark">Refundable Security Deposit</h3>
            <p className="text-xs text-text-muted">
              Collected together in one checkout &middot; Kept separate from rental fees
            </p>
          </div>
        </div>

        <span className="font-serif text-lg text-olive">
          {formatCurrencyExact(depositAmount)}
        </span>
      </div>

      <ul className="space-y-1.5 border-t border-border pt-3 text-xs leading-relaxed text-text-muted">
        <li>
          &bull; <strong>Pre-pickup cancellation:</strong> 100% of the{' '}
          {formatCurrencyExact(depositAmount)} deposit is refundable.
        </li>
        <li>
          &bull; <strong>After completed return:</strong> 100% refunded upon clearance unless
          verified damage deductions or approved penalties apply.
        </li>
        {depositStatus ? (
          <li>
            &bull; <strong>Current deposit status:</strong> {depositStatus}
          </li>
        ) : null}
      </ul>
    </section>
  );
}
