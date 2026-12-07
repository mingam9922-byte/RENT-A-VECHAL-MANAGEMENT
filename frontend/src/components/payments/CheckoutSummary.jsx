import { Calendar, Clock, Fuel, ShieldCheck, Timer } from 'lucide-react';
import {
  formatCurrencyExact,
  formatEnumLabel,
  formatRentalUnit,
  formatShopDateTime,
  getVehiclePrimaryImage,
} from '../../utils/formatters';
import VehicleImage from '../vehicles/VehicleImage';

export default function CheckoutSummary({ booking, payment, secondsRemaining }) {
  if (!booking) return null;

  const vehicle = booking.vehicle || {};
  const primaryImage = getVehiclePrimaryImage(vehicle);
  const displayName =
    vehicle.vehicleName || `${vehicle.brand || ''} ${vehicle.model || ''}`.trim() || 'Two-Wheeler';

  const rentalAmount = payment ? payment.rentalAmount : booking.estimatedRentalAmount;
  const gstAmount = payment ? payment.gstAmount : null;
  const gstRatePercent = payment ? payment.gstRatePercent : null;
  const depositAmount = payment ? payment.depositAmount : vehicle.securityDeposit;
  const totalAmount = payment ? payment.totalAmount : null;

  const minutesLeft =
    typeof secondsRemaining === 'number' && secondsRemaining > 0
      ? Math.floor(secondsRemaining / 60)
      : 0;
  const secsLeft =
    typeof secondsRemaining === 'number' && secondsRemaining > 0 ? secondsRemaining % 60 : 0;

  return (
    <section className="editorial-card space-y-5 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-primary">
            Combined Checkout Summary
          </p>
          <h2 className="mt-0.5 font-serif text-xl text-text-dark">{booking.bookingNumber}</h2>
        </div>

        {typeof secondsRemaining === 'number' && booking.bookingStatus === 'PENDING_PAYMENT' ? (
          <div
            className={`inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-1 text-xs font-medium ${
              secondsRemaining > 0
                ? 'border-secondary/35 bg-secondary-soft text-text-dark'
                : 'border-primary/40 bg-primary-soft text-primary'
            }`}
          >
            <Timer className="h-3.5 w-3.5" aria-hidden="true" />
            {secondsRemaining > 0
              ? `Reservation hold: ${String(minutesLeft).padStart(2, '0')}:${String(secsLeft).padStart(2, '0')}`
              : 'Reservation Hold Expired'}
          </div>
        ) : null}
      </div>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="w-full sm:w-40 shrink-0">
          <VehicleImage
            src={primaryImage}
            alt={displayName}
            vehicleType={vehicle.vehicleType}
            aspectClass="aspect-[16/10]"
          />
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-wider text-text-muted">
            {formatEnumLabel(vehicle.vehicleType)}
          </p>
          <h3 className="text-lg font-medium text-text-dark">{displayName}</h3>
          <p className="text-xs text-text-muted">
            Rate snapshot: {formatCurrencyExact(booking.rentalPriceSnapshot)} /{' '}
            {formatRentalUnit(booking.rentalDuration)} ({booking.durationUnits} unit
            {booking.durationUnits === 1 ? '' : 's'})
          </p>
        </div>
      </div>

      <div className="grid gap-3 rounded-sm border border-border bg-background p-3.5 text-xs sm:grid-cols-2">
        <div className="flex items-start gap-2">
          <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <div>
            <p className="font-medium text-text-dark">Pickup Time</p>
            <p className="text-text-muted">{formatShopDateTime(booking.pickupDateTime)}</p>
          </div>
        </div>
        <div className="flex items-start gap-2">
          <Clock className="mt-0.5 h-4 w-4 shrink-0 text-secondary" aria-hidden="true" />
          <div>
            <p className="font-medium text-text-dark">Return Time</p>
            <p className="text-text-muted">{formatShopDateTime(booking.returnDateTime)}</p>
          </div>
        </div>
      </div>

      <dl className="space-y-2.5 border-t border-border pt-4 text-sm">
        <div className="flex justify-between gap-3">
          <dt className="text-text-muted">Rental Charges</dt>
          <dd className="font-medium text-text-dark">{formatCurrencyExact(rentalAmount || 0)}</dd>
        </div>

        <div className="flex justify-between gap-3">
          <dt className="text-text-muted">
            Applicable GST
            {gstRatePercent !== null && gstRatePercent !== undefined
              ? ` (${Number(gstRatePercent)}%)`
              : ''}
          </dt>
          <dd className="font-medium text-text-dark">
            {gstAmount !== null && gstAmount !== undefined
              ? formatCurrencyExact(gstAmount)
              : 'Loaded from order'}
          </dd>
        </div>

        <div className="flex justify-between gap-3">
          <dt className="inline-flex items-center gap-1.5 text-text-muted">
            <ShieldCheck className="h-4 w-4 text-olive" aria-hidden="true" />
            Refundable Security Deposit
          </dt>
          <dd className="font-medium text-olive">{formatCurrencyExact(depositAmount || 0)}</dd>
        </div>

        <div className="flex justify-between gap-3 border-t border-border pt-3 text-base">
          <dt className="font-medium text-text-dark">Combined Grand Total</dt>
          <dd className="font-serif text-2xl text-primary">
            {totalAmount !== null && totalAmount !== undefined
              ? formatCurrencyExact(totalAmount)
              : 'Pending Order'}
          </dd>
        </div>
      </dl>

      <div className="flex items-start gap-2 rounded-sm border border-border bg-background px-3.5 py-2.5 text-xs text-text-muted">
        <Fuel className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        <p>
          Fuel is not included in checkout. Manage fuel independently and verify fuel level during
          shop desk pickup.
        </p>
      </div>
    </section>
  );
}
