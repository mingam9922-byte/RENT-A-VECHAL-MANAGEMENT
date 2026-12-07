import { forwardRef } from 'react';
import { Loader2 } from 'lucide-react';

const VARIANT_CLASSES = {
  primary: 'bg-primary text-surface hover:bg-primary-hover border border-transparent',
  secondary: 'bg-secondary text-surface hover:bg-secondary-hover border border-transparent',
  olive: 'bg-olive text-surface hover:opacity-95 border border-transparent',
  outline: 'bg-surface text-text-dark border border-border hover:bg-background',
  ghost: 'bg-transparent text-text-dark border border-transparent hover:bg-warm-grey/40',
  danger: 'bg-primary text-surface hover:bg-primary-hover border border-transparent',
};

const SIZE_CLASSES = {
  sm: 'h-9 px-3.5 text-sm rounded-sm',
  md: 'h-11 px-5 text-sm rounded-sm',
  lg: 'h-12 px-6 text-base rounded-sm',
};

const Button = forwardRef(function Button(
  {
    children,
    variant = 'primary',
    size = 'md',
    type = 'button',
    loading = false,
    disabled = false,
    fullWidth = false,
    className = '',
    ...props
  },
  ref
) {
  const isDisabled = disabled || loading;

  return (
    <button
      ref={ref}
      type={type}
      disabled={isDisabled}
      aria-busy={loading}
      className={[
        'inline-flex items-center justify-center gap-2 font-medium transition-colors duration-150',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2',
        'disabled:cursor-not-allowed disabled:opacity-55',
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary,
        SIZE_CLASSES[size] || SIZE_CLASSES.md,
        fullWidth ? 'w-full' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...props}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
      <span>{children}</span>
    </button>
  );
});

export default Button;
