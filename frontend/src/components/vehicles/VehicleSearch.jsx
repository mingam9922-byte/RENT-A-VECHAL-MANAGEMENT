import { Search, X } from 'lucide-react';

export default function VehicleSearch({
  value = '',
  onChange,
  placeholder = 'Search by brand, model, or vehicle name...',
  className = '',
}) {
  return (
    <div className={`relative w-full ${className}`}>
      <Search
        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted"
        aria-hidden="true"
      />

      <input
        type="search"
        value={value}
        onChange={(event) => onChange?.(event.target.value)}
        placeholder={placeholder}
        aria-label="Search vehicles"
        className="h-11 w-full rounded-sm border border-border bg-surface pl-10 pr-10 text-sm text-text-dark placeholder:text-text-muted focus:border-primary focus:outline-none"
      />

      {value ? (
        <button
          type="button"
          onClick={() => onChange?.('')}
          aria-label="Clear search query"
          className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-sm text-text-muted hover:bg-background hover:text-text-dark"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}
