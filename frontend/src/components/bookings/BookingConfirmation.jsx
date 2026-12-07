import { CheckCircle2, Fuel } from 'lucide-react';
import { BookingStatus } from './index';
import PaymentStatus from '../payments/PaymentStatus';
import BookingQRCode from './BookingQRCode';
import { ShopLocation } from '../common';
import {
  formatCurrencyExact,
  formatRentalUnit,
  formatShopDateTime,
} from '../../utils/formatters';

export default function BookingConfirmation({ booking, payment }) {
  if (!booking) return null;

  const vehicle = booking.vehicle || {};
  const displayName =
    vehicle.vehicleName || `${vehicle.brand || ''} ${vehicle.model || ''}`.trim() || 'Two-Wheeler';

  const rentalAmount = payment ? payment.rentalAmount : booking.estimatedRentalAmount;
  const gstAmount = payment ? payment.gstAmount : null;
  const gstRatePercent = payment ? payment.gstRatePercent : null;
  const depositAmount = payment ? payment.depositAmount : vehicle.securityDeposit;
  const totalPaid = payment ? payment.totalAmount : null;

  return (
    <div className="space-y-6">
      <section className="editorial-card space-y-5 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-sm border border-olive/30 bg-olive-soft text-olive">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-olive">
                Booking Reference #{booking.id}
              </p>
              <h2 className="mt-0.5 font-serif text-2xl text-text-dark">
                {booking.bookingNumber}
              </h2>
              <p className="text-sm text-text-muted">{displayName}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <BookingStatus status={booking.bookingStatus} />
            <PaymentStatus status={payment?.paymentStatus || booking.paymentStatus} />
          </div>
        </div>

        <dl className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-sm border border-border bg-background p-3.5">
            <dt className="text-[11px] uppercase tracking-wider text-text-muted">Pickup</dt>
            <dd className="mt-1 font-medium text-text-dark">
              {formatShopDateTime(booking.pickupDateTime)}
            </dd>
          </div>
          <div className="rounded-sm border border-border bg-background p-3.5">
            <dt className="text-[11px] uppercase tracking-wider text-text-muted">Return</dt>
            <dd className="mt-1 font-medium text-text-dark">
              {formatShopDateTime(booking.returnDateTime)}
            </dd>
          </div>
          <div className="rounded-sm border border-border bg-background p-3.5">
            <dt className="text-[11px] uppercase tracking-wider text-text-muted">Duration</dt>
            <dd className="mt-1 font-medium text-text-dark">
              {booking.durationUnits} {formatRentalUnit(booking.rentalDuration)}
              {booking.durationUnits === 1 ? '' : 's'}
            </dd>
          </div>
          <div className="rounded-sm border border-border bg-background p-3.5">
            <dt className="text-[11px] uppercase tracking-wider text-text-muted">Total Paid</dt>
            <dd className="mt-1 font-serif text-lg text-primary">
              {totalPaid !== null && totalPaid !== undefined
                ? formatCurrencyExact(totalPaid)
                : 'Awaiting Payment'}
            </dd>
          </div>
        </dl>

        <div className="grid gap-3 border-t border-border pt-4 text-sm sm:grid-cols-3">
          <div>
            <span className="text-text-muted">Rental Price: </span>
            <strong className="text-text-dark">{formatCurrencyExact(rentalAmount || 0)}</strong>
          </div>
          <div>
            <span className="text-text-muted">
              GST{gstRatePercent !== null && gstRatePercent !== undefined ? ` (${gstRatePercent}%)` : ''}:{' '}
            </span>
            <strong className="text-text-dark">
              {gstAmount !== null && gstAmount !== undefined ? formatCurrencyExact(gstAmount) : '—'}
            </strong>
          </div>
          <div>
            <span className="text-text-muted">Security Deposit: </span>
            <strong className="text-olive">{formatCurrencyExact(depositAmount || 0)}</strong>
          </div>
        </div>

        <div className="flex items-start gap-2 rounded-sm border border-border bg-background px-3.5 py-2.5 text-xs text-text-muted">
          <Fuel className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <p>
            Reminder: Fuel is not included. Inspect the fuel gauge with the shopkeeper at pickup.
          </p>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <BookingQRCode
            bookingId={booking.id}
            bookingStatus={booking.bookingStatus}
            paymentStatus={booking.paymentStatus}
            autoGenerateIfMissing
          />
        </div>
        <div className="lg:col-span-6">
          <ShopLocation compact />
        </div>
      </div>
    </div>
  );
}
