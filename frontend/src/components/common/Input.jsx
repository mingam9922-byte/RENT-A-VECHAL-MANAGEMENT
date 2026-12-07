import { forwardRef, useId } from 'react';

const Input = forwardRef(function Input(
  {
    label,
    id,
    error,
    helperText,
    required = false,
    className = '',
    inputClassName = '',
    ...props
  },
  ref
) {
  const generatedId = useId();
  const inputId = id || generatedId;

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      {label ? (
        <label htmlFor={inputId} className="text-sm font-medium text-text-dark">
          {label}
          {required ? <span className="ml-1 text-primary">*</span> : null}
        </label>
      ) : null}

      <input
        ref={ref}
        id={inputId}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${inputId}-error` : helperText ? `${inputId}-helper` : undefined}
        className={[
          'h-11 w-full rounded-sm border bg-surface px-3.5 text-sm text-text-dark placeholder:text-text-muted',
          'transition-colors duration-150 focus:border-primary focus:outline-none',
          'disabled:cursor-not-allowed disabled:bg-background disabled:text-text-muted',
          error ? 'border-primary bg-primary-soft/30' : 'border-border',
          inputClassName,
        ]
          .filter(Boolean)
          .join(' ')}
        {...props}
      />

      {error ? (
        <p id={`${inputId}-error`} className="text-xs text-primary">
          {error}
        </p>
      ) : helperText ? (
        <p id={`${inputId}-helper`} className="text-xs text-text-muted">
          {helperText}
        </p>
      ) : null}
    </div>
  );
});

export default Input;
