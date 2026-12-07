export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const PHONE_REGEX = /^\+?[0-9]{10,15}$/;
export const OTP_REGEX = /^\d{6}$/;

export const PASSWORD_REQUIREMENTS = [
  {
    id: 'minLength',
    label: 'At least 8 characters (max 72)',
    test: (value) => typeof value === 'string' && value.length >= 8 && value.length <= 72,
  },
  {
    id: 'uppercase',
    label: 'At least one uppercase letter (A-Z)',
    test: (value) => /[A-Z]/.test(value || ''),
  },
  {
    id: 'lowercase',
    label: 'At least one lowercase letter (a-z)',
    test: (value) => /[a-z]/.test(value || ''),
  },
  {
    id: 'number',
    label: 'At least one number (0-9)',
    test: (value) => /[0-9]/.test(value || ''),
  },
  {
    id: 'special',
    label: 'At least one special character (!@#$...)',
    test: (value) => /[^A-Za-z0-9]/.test(value || ''),
  },
];

export function validatePasswordStrength(value) {
  if (!value) return 'Password is required';
  if (value.length < 8) return 'Password must be at least 8 characters long';
  if (value.length > 72) return 'Password must not exceed 72 characters';
  if (!/[A-Z]/.test(value)) return 'Password must contain at least one uppercase letter';
  if (!/[a-z]/.test(value)) return 'Password must contain at least one lowercase letter';
  if (!/[0-9]/.test(value)) return 'Password must contain at least one number';
  if (!/[^A-Za-z0-9]/.test(value)) return 'Password must contain at least one special character';
  return true;
}

export function extractApiErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  const fieldErrors = error?.data?.errors;
  if (Array.isArray(fieldErrors) && fieldErrors.length > 0) {
    return fieldErrors.map((item) => item.message).filter(Boolean).join(' ');
  }
  return error?.message || fallback;
}

export function maskAadhaarNumber(digits = '') {
  const cleaned = String(digits).replace(/\D/g, '').slice(0, 12);
  if (!cleaned) return 'XXXX-XXXX-XXXX';
  const lastFour = cleaned.length >= 4 ? cleaned.slice(-4) : cleaned.padStart(4, 'X');
  return `XXXX-XXXX-${lastFour}`;
}

export function maskDrivingLicence(licence = '') {
  const trimmed = String(licence).trim().toUpperCase();
  if (!trimmed) return 'XX00-XXXXXXXXXXX';
  if (trimmed.length <= 4) return trimmed;
  const visiblePrefix = trimmed.slice(0, 2);
  const visibleSuffix = trimmed.slice(-4);
  return `${visiblePrefix}${'*'.repeat(Math.max(4, trimmed.length - 6))}${visibleSuffix}`;
}
