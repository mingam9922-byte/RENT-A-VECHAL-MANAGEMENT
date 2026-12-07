export default function FormSection({ title, description, children, className = '' }) {
  return (
    <section className={`editorial-card p-5 sm:p-6 ${className}`}>
      {(title || description) && (
        <div className="mb-4 border-b border-border pb-3">
          {title ? <h3 className="text-base font-medium text-text-dark">{title}</h3> : null}
          {description ? <p className="mt-1 text-sm text-text-muted">{description}</p> : null}
        </div>
      )}
      <div className="space-y-4">{children}</div>
    </section>
  );
}
