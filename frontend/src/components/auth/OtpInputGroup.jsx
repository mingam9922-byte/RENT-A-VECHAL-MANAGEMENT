import { useRef } from 'react';
import { OTP_CONFIG } from '../../utils/constants';

export default function OtpInputGroup({
  value = '',
  onChange,
  disabled = false,
  hasError = false,
}) {
  const inputsRef = useRef([]);
  const length = OTP_CONFIG.LENGTH;
  const digits = Array.from({ length }, (_, index) => value[index] || '');

  const focusIndex = (index) => {
    const target = inputsRef.current[index];
    if (target) {
      target.focus();
      target.select();
    }
  };

  const updateDigit = (index, nextChar) => {
    const updated = [...digits];
    updated[index] = nextChar;
    onChange(updated.join(''));
  };

  const handleChange = (index, event) => {
    const raw = event.target.value.replace(/\D/g, '');
    if (!raw) {
      updateDigit(index, '');
      return;
    }

    if (raw.length > 1) {
      const sliced = raw.slice(0, length).split('');
      const merged = Array.from({ length }, (_, i) => sliced[i] || digits[i] || '');
      onChange(merged.join(''));
      focusIndex(Math.min(sliced.length, length - 1));
      return;
    }

    updateDigit(index, raw);
    if (index < length - 1) {
      focusIndex(index + 1);
    }
  };

  const handleKeyDown = (index, event) => {
    if (event.key === 'Backspace') {
      if (!digits[index] && index > 0) {
        event.preventDefault();
        updateDigit(index - 1, '');
        focusIndex(index - 1);
      }
      return;
    }

    if (event.key === 'ArrowLeft' && index > 0) {
      event.preventDefault();
      focusIndex(index - 1);
    } else if (event.key === 'ArrowRight' && index < length - 1) {
      event.preventDefault();
      focusIndex(index + 1);
    }
  };

  const handlePaste = (event) => {
    event.preventDefault();
    const pastedDigits = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, length);
    if (!pastedDigits) return;

    onChange(pastedDigits);
    const nextFocus = Math.min(pastedDigits.length, length - 1);
    focusIndex(nextFocus);
  };

  return (
    <div className="flex items-center justify-between gap-2 sm:gap-3" role="group" aria-label="6-digit OTP">
      {digits.map((digit, index) => (
        <input
          key={index}
          ref={(el) => {
            inputsRef.current[index] = el;
          }}
          type="text"
          inputMode="numeric"
          autoComplete={index === 0 ? 'one-time-code' : 'off'}
          maxLength={1}
          value={digit}
          disabled={disabled}
          aria-label={`OTP digit ${index + 1}`}
          onChange={(event) => handleChange(index, event)}
          onKeyDown={(event) => handleKeyDown(index, event)}
          onPaste={handlePaste}
          className={[
            'h-12 w-11 rounded-sm border bg-surface text-center font-sans text-lg font-medium text-text-dark sm:h-14 sm:w-12',
            'transition-colors duration-150 focus:border-primary focus:outline-none',
            'disabled:cursor-not-allowed disabled:bg-background disabled:text-text-muted',
            hasError ? 'border-primary bg-primary-soft/30' : 'border-border',
          ].join(' ')}
        />
      ))}
    </div>
  );
}
