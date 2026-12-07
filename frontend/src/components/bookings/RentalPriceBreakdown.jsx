import { Fuel, Info } from 'lucide-react';
import {
  formatCurrencyExact,
  formatRentalUnit,
} from '../../utils/formatters';

export default function RentalPriceBreakdown({
  durationUnits = 0,
  totalHours = 0,
  rentalDuration = 'DAILY',
  unitPrice = 0,
  baseRentalAmount = 0,
  gstAmount = null,
  gstRatePercent = null,
  securityDeposit = 0,
  totalPayable = null,
  isAuthoritative = false,
}) {
  const unitLabel = formatRentalUnit(rentalDuration);
  const hasServerGst = gstAmount !== null && gstAmount !== undefined;
  const computedRentalWithGst = hasServerGst
    ? Number(baseRentalAmount) + Number(gstAmount)
    : null;
  const computedGrandTotal =
    totalPayable !== null && totalPayable !== undefined
      ? Number(totalPayable)
      : hasServerGst
        ? computedRentalWithGst + Number(securityDeposit)
        : null;

  return (
    <section className="editorial-card space-y-4 p-5 sm:p-6">
      <div className="flex items-start justify-between gap-2 border-b border-border pb-3">
        <div>
          <h3 className="font-serif text-lg text-text-dark">Rental Price Breakdown</h3>
          <p className="text-xs text-text-muted">
            {isAuthoritative
              ? 'Server-calculated checkout amounts in INR.'
              : 'Estimated base rate preview. Exact GST and final payable total are confirmed by the backend at checkout.'}
          </p>
        </div>
        <span
          className={`shrink-0 rounded-sm border px-2 py-0.5 text-[11px] font-medium ${
            isAuthoritative
              ? 'border-olive/35 bg-olive-soft text-olive'
              : 'border-secondary/35 bg-secondary-soft text-text-dark'
          }`}
        >
          {isAuthoritative ? 'Backend Verified' : 'Pre-Checkout Estimate'}
        </span>
      </div>

      <dl className="space-y-2.5 text-sm">
        <div className="flex justify-between gap-3">
          <dt className="text-text-muted">
            Rental Duration ({durationUnits} {unitLabel}
            {durationUnits === 1 ? '' : 's'}
            {totalHours ? `, ~${totalHours} hrs` : ''})
          </dt>
          <dd className="font-medium text-text-dark">
            {formatCurrencyExact(unitPrice)} &times; {durationUnits}
          </dd>
        </div>

        <div className="flex justify-between gap-3">
          <dt className="text-text-muted">Base Rental Amount</dt>
          <dd className="font-medium text-text-dark">{formatCurrencyExact(baseRentalAmount)}</dd>
        </div>

        <div className="flex justify-between gap-3">
          <dt className="text-text-muted">
            Applicable GST{gstRatePercent !== null && gstRatePercent !== undefined ? ` (${Number(gstRatePercent)}%)` : ''}
          </dt>
          <dd className="font-medium text-text-dark">
            {hasServerGst ? formatCurrencyExact(gstAmount) : 'Calculated at Checkout'}
          </dd>
        </div>

        {computedRentalWithGst !== null ? (
          <div className="flex justify-between gap-3 border-t border-border pt-2">
            <dt className="text-text-muted">Total Rental (incl. GST)</dt>
            <dd className="font-medium text-text-dark">
              {formatCurrencyExact(computedRentalWithGst)}
            </dd>
          </div>
        ) : null}

        <div className="flex justify-between gap-3">
          <dt className="text-text-muted">Refundable Security Deposit</dt>
          <dd className="font-medium text-olive">{formatCurrencyExact(securityDeposit)}</dd>
        </div>

        <div className="flex justify-between gap-3 border-t border-border pt-3 text-base">
          <dt className="font-medium text-text-dark">
            {computedGrandTotal !== null ? 'Grand Total Payable' : 'Estimated Base + Deposit'}
          </dt>
          <dd className="font-serif text-xl text-primary">
            {computedGrandTotal !== null
              ? formatCurrencyExact(computedGrandTotal)
              : `${formatCurrencyExact(Number(baseRentalAmount) + Number(securityDeposit))} + GST`}
          </dd>
        </div>
      </dl>

      <div className="space-y-2 rounded-sm border border-border bg-background p-3.5 text-xs text-text-muted">
        <div className="flex items-start gap-2">
          <Fuel className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <div>
            <p className="font-medium text-text-dark">Fuel Policy (Not Included)</p>
            <p className="mt-0.5">
              Fuel charges are not included in rental pricing. Customer manages fuel independently,
              checks the fuel gauge during counter pickup, and any excess fuel adjustment at return
              is handled manually by the shopkeeper.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-2 border-t border-border pt-2">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-secondary" aria-hidden="true" />
          <p>
            Final rental charges and configured GST rates are independently calculated and
            validated on the backend during order creation.
          </p>
        </div>
      </div>
    </section>
  );
}
