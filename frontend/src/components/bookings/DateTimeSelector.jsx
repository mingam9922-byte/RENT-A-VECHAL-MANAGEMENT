import { Calendar, Clock } from 'lucide-react';
import { Input } from '../common';
import { getTodayShopDateString } from '../../utils/formatters';

export default function DateTimeSelector({
  pickupDate,
  pickupTime,
  returnDate,
  returnTime,
  onChange,
  errors = {},
  disabled = false,
}) {
  const minDate = getTodayShopDateString();

  const handleField = (field) => (event) => {
    onChange?.({
      pickupDate,
      pickupTime,
      returnDate,
      returnTime,
      [field]: event.target.value,
    });
  };

  return (
    <section className="editorial-card space-y-5 p-5 sm:p-6">
      <div className="border-b border-border pb-3">
        <h2 className="font-serif text-xl text-text-dark">Select Pickup &amp; Return Schedule</h2>
        <p className="mt-1 text-xs text-text-muted">
          All times are interpreted in rental shop local time (Asia/Kolkata, IST).
        </p>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-4 rounded-sm border border-border bg-background p-4">
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-primary">
            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Pickup Details</span>
          </div>

          <Input
            label="Pickup Date"
            type="date"
            min={minDate}
            value={pickupDate}
            onChange={handleField('pickupDate')}
            required
            disabled={disabled}
            error={errors.pickupDate}
          />

          <Input
            label="Pickup Time"
            type="time"
            value={pickupTime}
            onChange={handleField('pickupTime')}
            required
            disabled={disabled}
            error={errors.pickupTime}
          />
        </div>

        <div className="space-y-4 rounded-sm border border-border bg-background p-4">
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-secondary">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Return Details</span>
          </div>

          <Input
            label="Return Date"
            type="date"
            min={pickupDate || minDate}
            value={returnDate}
            onChange={handleField('returnDate')}
            required
            disabled={disabled}
            error={errors.returnDate}
          />

          <Input
            label="Return Time"
            type="time"
            value={returnTime}
            onChange={handleField('returnTime')}
            required
            disabled={disabled}
            error={errors.returnTime}
          />
        </div>
      </div>

      {errors.range ? (
        <p role="alert" className="text-xs font-medium text-primary">
          {errors.range}
        </p>
      ) : null}
    </section>
  );
}
