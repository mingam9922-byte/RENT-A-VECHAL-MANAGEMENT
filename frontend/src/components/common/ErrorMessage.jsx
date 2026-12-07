import { AlertCircle } from 'lucide-react';

export default function ErrorMessage({ title = 'Something went wrong', message, className = '' }) {
  if (!message) return null;

  return (
    <div
      role="alert"
      className={`flex items-start gap-3 rounded-sm border border-primary/40 bg-primary-soft px-4 py-3 text-sm text-text-dark ${className}`}
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
      <div>
        {title ? <p className="font-medium text-text-dark">{title}</p> : null}
        <p className="text-text-muted">{message}</p>
      </div>
    </div>
  );
}
