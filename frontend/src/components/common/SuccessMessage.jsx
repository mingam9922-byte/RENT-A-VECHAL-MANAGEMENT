import { CheckCircle2 } from 'lucide-react';

export default function SuccessMessage({ title = 'Success', message, className = '' }) {
  if (!message) return null;

  return (
    <div
      role="status"
      className={`flex items-start gap-3 rounded-sm border border-olive/35 bg-olive-soft px-4 py-3 text-sm text-text-dark ${className}`}
    >
      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-olive" aria-hidden="true" />
      <div>
        {title ? <p className="font-medium text-text-dark">{title}</p> : null}
        <p className="text-text-muted">{message}</p>
      </div>
    </div>
  );
}
