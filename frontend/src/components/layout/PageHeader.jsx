export default function PageHeader({ title, subtitle, eyebrow, actions, className = '' }) {
  return (
    <div
      className={`mb-6 flex flex-col justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-end ${className}`}
    >
      <div className="space-y-1.5">
        {eyebrow ? (
          <p className="text-xs font-medium uppercase tracking-wider text-primary">{eyebrow}</p>
        ) : null}
        <h1 className="font-serif text-2xl font-normal text-text-dark sm:text-3xl">{title}</h1>
        {subtitle ? <p className="max-w-2xl text-sm text-text-muted">{subtitle}</p> : null}
      </div>

      {actions ? <div className="flex flex-wrap items-center gap-3">{actions}</div> : null}
    </div>
  );
}
