import { formatEnumLabel } from '../../utils/formatters';

const TONE_CLASSES = {
  olive: 'border-olive/25 bg-olive-soft text-olive',
  secondary: 'border-secondary/35 bg-secondary-soft text-text-dark',
  primary: 'border-primary/35 bg-primary-soft text-primary',
  neutral: 'border-border bg-warm-grey/45 text-text-muted',
};

const DEFAULT_STATUS_TONES = {
  AVAILABLE: 'olive',
  COMPLETED: 'olive',
  CONFIRMED: 'olive',
  ACTIVE: 'secondary',
  RENTED: 'secondary',
  PENDING_PAYMENT: 'primary',
  MAINTENANCE: 'primary',
  CANCELLED: 'neutral',
  EXPIRED: 'neutral',
  INACTIVE: 'neutral',
};

export default function StatusBadge({ status, label, tone, className = '' }) {
  const resolvedTone = tone || DEFAULT_STATUS_TONES[status] || 'neutral';
  const displayLabel = label || formatEnumLabel(status) || 'Unknown';

  return (
    <span
      className={[
        'inline-flex items-center rounded-sm border px-2.5 py-0.5 text-xs font-medium tracking-wide',
        TONE_CLASSES[resolvedTone] || TONE_CLASSES.neutral,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {displayLabel}
    </span>
  );
}
