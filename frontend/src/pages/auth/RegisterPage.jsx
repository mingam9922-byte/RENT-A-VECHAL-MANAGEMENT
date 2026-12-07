import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Check, Circle } from 'lucide-react';
import PublicLayout from '../../layouts/PublicLayout';
import {
  Button,
  ErrorMessage,
  Input,
  PasswordInput,
} from '../../components/common';
import { useAuth } from '../../context/AuthContext';
import { ROLE_HOME_ROUTES } from '../../utils/constants';
import {
  EMAIL_REGEX,
  PASSWORD_REQUIREMENTS,
  PHONE_REGEX,
  extractApiErrorMessage,
  validatePasswordStrength,
} from '../../utils/validators';

export default function RegisterPage() {
  const navigate = useNavigate();
  const { isAuthenticated, isLoading: authLoading, role, register: registerCustomer } = useAuth();

  const [apiError, setApiError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm({
    defaultValues: {
      fullName: '',
      email: '',
      phone: '',
      password: '',
      confirmPassword: '',
      acceptTerms: false,
    },
  });

  const passwordValue = watch('password');

  if (!authLoading && isAuthenticated && role) {
    return <Navigate to={ROLE_HOME_ROUTES[role] || '/'} replace />;
  }

  const onSubmit = async (formData) => {
    setApiError('');
    setIsSubmitting(true);

    try {
      const normalizedEmail = formData.email.trim().toLowerCase();
      const response = await registerCustomer({
        fullName: formData.fullName.trim(),
        email: normalizedEmail,
        phone: formData.phone.trim(),
        password: formData.password,
      });

      navigate('/verify-email', {
        replace: true,
        state: {
          email: response?.data?.user?.email || normalizedEmail,
          fromRegistration: true,
          registrationMessage:
            response?.message ||
            'Registration successful. Please verify your email using the 6-digit OTP sent to your inbox.',
        },
      });
    } catch (error) {
      setApiError(extractApiErrorMessage(error, 'Registration failed. Please check your details.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <PublicLayout>
      <div className="editorial-container flex justify-center py-10 sm:py-14">
        <div className="editorial-card w-full max-w-lg space-y-6 p-6 sm:p-8">
          <div className="space-y-1.5 border-b border-border pb-4">
            <p className="text-xs font-medium uppercase tracking-wider text-primary">
              Customer Registration
            </p>
            <h1 className="font-serif text-2xl text-text-dark sm:text-3xl">
              Create Your Customer Account
            </h1>
            <p className="text-sm text-text-muted">
              Register to reserve bikes or scooters. Public sign-up creates customer accounts only.
            </p>
          </div>

          {apiError ? <ErrorMessage title="Registration Error" message={apiError} /> : null}

          <form className="space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
            <Input
              label="Full Name"
              type="text"
              autoComplete="name"
              placeholder="Aarav Sharma"
              required
              error={errors.fullName?.message}
              disabled={isSubmitting}
              {...register('fullName', {
                required: 'Full name is required',
                minLength: { value: 2, message: 'Full name must be at least 2 characters long' },
                maxLength: { value: 120, message: 'Full name must not exceed 120 characters' },
              })}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Email Address"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                required
                error={errors.email?.message}
                disabled={isSubmitting}
                {...register('email', {
                  required: 'Email address is required',
                  pattern: {
                    value: EMAIL_REGEX,
                    message: 'Please provide a valid email address',
                  },
                })}
              />

              <Input
                label="Mobile Number"
                type="tel"
                autoComplete="tel"
                placeholder="9876543210"
                required
                helperText="10 to 15 digits (optional leading +)"
                error={errors.phone?.message}
                disabled={isSubmitting}
                {...register('phone', {
                  required: 'Mobile number is required',
                  pattern: {
                    value: PHONE_REGEX,
                    message: 'Mobile number must be 10 to 15 digits with an optional +',
                  },
                })}
              />
            </div>

            <PasswordInput
              label="Password"
              autoComplete="new-password"
              placeholder="Create a strong password"
              required
              error={errors.password?.message}
              disabled={isSubmitting}
              {...register('password', {
                validate: validatePasswordStrength,
              })}
            />

            <div className="rounded-sm border border-border bg-background p-3.5">
              <p className="mb-2 text-xs font-medium text-text-dark">Password requirements</p>
              <ul className="grid gap-1.5 sm:grid-cols-2">
                {PASSWORD_REQUIREMENTS.map((rule) => {
                  const passed = rule.test(passwordValue);
                  return (
                    <li
                      key={rule.id}
                      className={`flex items-center gap-1.5 text-xs ${
                        passed ? 'text-olive' : 'text-text-muted'
                      }`}
                    >
                      {passed ? (
                        <Check className="h-3.5 w-3.5 shrink-0 text-olive" aria-hidden="true" />
                      ) : (
                        <Circle className="h-3 w-3 shrink-0 text-warm-grey" aria-hidden="true" />
                      )}
                      <span>{rule.label}</span>
                    </li>
                  );
                })}
              </ul>
            </div>

            <PasswordInput
              label="Confirm Password"
              autoComplete="new-password"
              placeholder="Re-enter your password"
              required
              error={errors.confirmPassword?.message}
              disabled={isSubmitting}
              {...register('confirmPassword', {
                required: 'Please confirm your password',
                validate: (value) => value === passwordValue || 'Passwords do not match',
              })}
            />

            <div className="space-y-1 pt-1">
              <label className="flex cursor-pointer items-start gap-2.5 text-xs text-text-muted">
                <input
                  type="checkbox"
                  className="mt-0.5 h-4 w-4 rounded-sm border-border accent-primary"
                  disabled={isSubmitting}
                  {...register('acceptTerms', {
                    required: 'You must accept the Terms and Conditions to register',
                  })}
                />
                <span>
                  I accept the rental Terms &amp; Conditions, refundable deposit rules, and safety
                  guidelines.
                </span>
              </label>
              {errors.acceptTerms ? (
                <p className="text-xs text-primary">{errors.acceptTerms.message}</p>
              ) : null}
            </div>

            <Button type="submit" variant="primary" fullWidth loading={isSubmitting}>
              {isSubmitting ? 'Creating account & sending OTP...' : 'Register & Send OTP'}
            </Button>
          </form>

          <p className="border-t border-border pt-4 text-center text-xs text-text-muted">
            Already have a verified account?{' '}
            <Link to="/login" className="font-medium text-primary hover:underline">
              Sign in here
            </Link>
          </p>
        </div>
      </div>
    </PublicLayout>
  );
}
