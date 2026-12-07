import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, CheckCircle2 } from 'lucide-react';
import PublicLayout from '../../layouts/PublicLayout';
import {
  Button,
  ErrorMessage,
  Input,
  PasswordInput,
  SuccessMessage,
} from '../../components/common';
import OtpInputGroup from '../../components/auth/OtpInputGroup';
import authService from '../../services/auth.service';
import {
  EMAIL_REGEX,
  OTP_REGEX,
  extractApiErrorMessage,
  validatePasswordStrength,
} from '../../utils/validators';

export default function ForgotPasswordPage() {
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState('');
  const [resetOtp, setResetOtp] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [apiError, setApiError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm({
    defaultValues: {
      newPassword: '',
      confirmPassword: '',
    },
  });

  const newPasswordValue = watch('newPassword');

  const handleRequestOtp = async (event) => {
    event.preventDefault();
    setApiError('');
    setSuccessMessage('');

    const normalizedEmail = email.trim().toLowerCase();
    if (!EMAIL_REGEX.test(normalizedEmail)) {
      setApiError('Please enter a valid registered email address.');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await authService.requestPasswordResetOtp({ email: normalizedEmail });
      setEmail(normalizedEmail);
      setSuccessMessage(response?.message || 'Password reset OTP sent.');
      setStep(2);
    } catch (error) {
      setApiError(extractApiErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyResetOtp = async (event) => {
    event.preventDefault();
    setApiError('');
    setSuccessMessage('');

    if (!OTP_REGEX.test(resetOtp)) {
      setApiError('Please enter the 6-digit password reset OTP.');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await authService.verifyPasswordResetOtp({
        email: email.trim().toLowerCase(),
        otp: resetOtp,
      });
      setSuccessMessage(response?.message || 'OTP verified. Choose a new password.');
      setStep(3);
    } catch (error) {
      setApiError(extractApiErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetSubmit = async (formData) => {
    setApiError('');
    setSuccessMessage('');
    setIsSubmitting(true);

    try {
      const response = await authService.resetPassword({
        email: email.trim().toLowerCase(),
        otp: resetOtp,
        newPassword: formData.newPassword,
      });
      setSuccessMessage(
        response?.message || 'Password reset complete. You can now sign in with your new password.'
      );
      setStep(4);
    } catch (error) {
      setApiError(extractApiErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <PublicLayout>
      <div className="editorial-container flex justify-center py-12 sm:py-16">
        <div className="editorial-card w-full max-w-md space-y-6 p-6 sm:p-8">
          <div className="space-y-1.5 border-b border-border pb-4">
            <p className="text-xs font-medium uppercase tracking-wider text-secondary">
              Account Recovery
            </p>
            <h1 className="font-serif text-2xl text-text-dark">Reset Password</h1>
            <p className="text-sm text-text-muted">
              Three-step recovery workflow (Email OTP &rarr; Verify OTP &rarr; New Password).
            </p>
          </div>

          <div
            role="note"
            className="flex items-start gap-2.5 rounded-sm border border-secondary/40 bg-secondary-soft px-3.5 py-3 text-xs text-text-dark"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-secondary" aria-hidden="true" />
            <div>
              <p className="font-medium">Backend Dependency Notice</p>
              <p className="mt-0.5 text-text-muted">
                The current backend exposes registration, email-verification OTP, login, Google
                login, and logout, but does not yet implement password-reset endpoints (
                <code>POST /api/auth/forgot-password</code>,{' '}
                <code>POST /api/auth/verify-reset-otp</code>,{' '}
                <code>POST /api/auth/reset-password</code>). Submissions will fail transparently
                rather than faking a password reset.
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 text-xs">
            {[
              { id: 1, label: '1. Email' },
              { id: 2, label: '2. Verify OTP' },
              { id: 3, label: '3. New Password' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setApiError('');
                  setStep(item.id);
                }}
                className={[
                  'flex-1 rounded-sm border px-2 py-1.5 font-medium transition-colors',
                  step === item.id
                    ? 'border-primary bg-primary-soft text-primary'
                    : step > item.id
                      ? 'border-olive/35 bg-olive-soft text-olive'
                      : 'border-border bg-background text-text-muted',
                ].join(' ')}
              >
                {item.label}
              </button>
            ))}
          </div>

          {apiError ? <ErrorMessage title="Request Cannot Complete" message={apiError} /> : null}
          {successMessage ? <SuccessMessage title="Updated" message={successMessage} /> : null}

          {step === 1 ? (
            <form className="space-y-4" onSubmit={handleRequestOtp} noValidate>
              <Input
                label="Registered Email Address"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
                disabled={isSubmitting}
              />
              <Button type="submit" variant="secondary" fullWidth loading={isSubmitting}>
                Request Password Reset OTP
              </Button>
            </form>
          ) : null}

          {step === 2 ? (
            <form className="space-y-4" onSubmit={handleVerifyResetOtp} noValidate>
              <Input
                label="Email Address"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
                disabled={isSubmitting}
              />
              <div className="space-y-2">
                <span className="text-sm font-medium text-text-dark">
                  6-Digit Reset OTP <span className="text-primary">*</span>
                </span>
                <OtpInputGroup value={resetOtp} onChange={setResetOtp} disabled={isSubmitting} />
              </div>
              <Button type="submit" variant="secondary" fullWidth loading={isSubmitting}>
                Verify Reset OTP
              </Button>
            </form>
          ) : null}

          {step === 3 ? (
            <form className="space-y-4" onSubmit={handleSubmit(handleResetSubmit)} noValidate>
              <PasswordInput
                label="New Password"
                placeholder="Enter a strong new password"
                required
                error={errors.newPassword?.message}
                disabled={isSubmitting}
                {...register('newPassword', {
                  validate: validatePasswordStrength,
                })}
              />
              <PasswordInput
                label="Confirm New Password"
                placeholder="Re-enter new password"
                required
                error={errors.confirmPassword?.message}
                disabled={isSubmitting}
                {...register('confirmPassword', {
                  required: 'Please confirm your new password',
                  validate: (value) => value === newPasswordValue || 'Passwords do not match',
                })}
              />
              <Button type="submit" variant="primary" fullWidth loading={isSubmitting}>
                Reset Password
              </Button>
            </form>
          ) : null}

          {step === 4 ? (
            <div className="space-y-4 text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-olive" aria-hidden="true" />
              <Link to="/login">
                <Button variant="primary" fullWidth>
                  Return to Customer Login
                </Button>
              </Link>
            </div>
          ) : null}

          <div className="border-t border-border pt-4 text-center text-xs text-text-muted">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back to Login
            </Link>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}
