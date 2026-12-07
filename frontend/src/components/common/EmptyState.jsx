import { Inbox } from 'lucide-react';

export default function EmptyState({
  icon: Icon = Inbox,
  title = 'Nothing here yet',
  description = 'Records will appear once data becomes available.',
  action,
  className = '',
}) {
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-md border border-dashed border-border bg-surface px-6 py-12 text-center ${className}`}
    >
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-sm bg-warm-grey/50 text-text-muted">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </div>
      <h3 className="text-base font-medium text-text-dark">{title}</h3>
      {description ? <p className="mt-1 max-w-md text-sm text-text-muted">{description}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
