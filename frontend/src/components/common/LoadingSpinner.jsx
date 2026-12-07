import { Loader2 } from 'lucide-react';

const SIZE_MAP = {
  sm: 'h-4 w-4',
  md: 'h-6 w-6',
  lg: 'h-9 w-9',
};

export default function LoadingSpinner({
  size = 'md',
  label = 'Loading...',
  fullPage = false,
  className = '',
}) {
  const spinner = (
    <div className={`inline-flex flex-col items-center justify-center gap-2.5 ${className}`} role="status">
      <Loader2 className={`${SIZE_MAP[size] || SIZE_MAP.md} animate-spin text-primary`} aria-hidden="true" />
      {label ? <span className="text-sm text-text-muted">{label}</span> : null}
    </div>
  );

  if (fullPage) {
    return (
      <div className="flex min-h-[50vh] w-full items-center justify-center bg-background p-6">
        {spinner}
      </div>
    );
  }

  return spinner;
}
