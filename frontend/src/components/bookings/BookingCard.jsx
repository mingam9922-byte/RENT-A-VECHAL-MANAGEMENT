import { Calendar, Clock } from 'lucide-react';
import { formatCurrency } from '../../utils/formatters';
import BookingStatus from './BookingStatus';

export default function BookingCard({ booking, actions }) {
  const {
    bookingCode,
    vehicleName = 'Vehicle Preview',
    pickupDateTime,
    returnDateTime,
    totalAmount,
    securityDeposit,
    status,
  } = booking || {};

  return (
    <article className="editorial-card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-text-muted">
            {bookingCode || 'BOOKING-PREVIEW'}
          </p>
          <h3 className="mt-0.5 text-base font-medium text-text-dark">{vehicleName}</h3>
        </div>
        <BookingStatus status={status} />
      </div>

      <div className="mt-4 grid gap-3 text-sm text-text-muted sm:grid-cols-2">
        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4 text-primary" aria-hidden="true" />
          <span>Pickup: {pickupDateTime || 'Scheduled date'}</span>
        </div>
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-secondary" aria-hidden="true" />
          <span>Return: {returnDateTime || 'Scheduled return'}</span>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
        <div className="flex flex-wrap gap-4 text-sm">
          <span className="text-text-muted">
            Total:{' '}
            <strong className="font-medium text-text-dark">{formatCurrency(totalAmount || 0)}</strong>
          </span>
          {securityDeposit !== undefined ? (
            <span className="text-text-muted">
              Deposit:{' '}
              <strong className="font-medium text-text-dark">{formatCurrency(securityDeposit)}</strong>
            </span>
          ) : null}
        </div>
        {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
      </div>
    </article>
  );
}
