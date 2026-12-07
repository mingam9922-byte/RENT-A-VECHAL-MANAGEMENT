import { useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { ArrowRight, MailCheck, RefreshCw } from 'lucide-react';
import PublicLayout from '../../layouts/PublicLayout';
import {
  Button,
  ErrorMessage,
  Input,
  SuccessMessage,
} from '../../components/common';
import OtpInputGroup from '../../components/auth/OtpInputGroup';
import { useAuth } from '../../context/AuthContext';
import { OTP_CONFIG } from '../../utils/constants';
import { EMAIL_REGEX, OTP_REGEX, extractApiErrorMessage } from '../../utils/validators';

export default function VerifyEmailPage() {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { verifyEmail, resendOtp } = useAuth();

  const initialEmail = location.state?.email || searchParams.get('email') || '';
  const initialNotice = location.state?.fromRegistration ? location.state?.registrationMessage : '';

  const [email, setEmail] = useState(initialEmail);
  const [otp, setOtp] = useState('');
  const [cooldown, setCooldown] = useState(() =>
    location.state?.fromRegistration ? OTP_CONFIG.RESEND_COOLDOWN_SECONDS : 0
  );
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [isVerified, setIsVerified] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState(initialNotice);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const handleVerifySubmit = async (event) => {
    event.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    const normalizedEmail = email.trim().toLowerCase();
    if (!EMAIL_REGEX.test(normalizedEmail)) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }

    if (!OTP_REGEX.test(otp)) {
      setErrorMessage('Please enter the complete 6-digit numeric OTP sent to your email.');
      return;
    }

    setIsVerifying(true);
    try {
      const response = await verifyEmail({ email: normalizedEmail, otp });
      setIsVerified(true);
      setOtp('');
      setSuccessMessage(
        response?.message || 'Email verified successfully. You can now sign in to your account.'
      );
    } catch (error) {
      const apiMsg = extractApiErrorMessage(
        error,
        'OTP verification failed. Please double-check the code or request a new OTP.'
      );
      setErrorMessage(
        apiMsg.toLowerCase().includes('invalid or expired')
          ? `${apiMsg}. The OTP may be incorrect or past its ${OTP_CONFIG.EXPIRY_MINUTES}-minute expiry window.`
          : apiMsg
      );
    } finally {
      setIsVerifying(false);
    }
  };

  const handleResendOtp = async () => {
    setErrorMessage('');
    setSuccessMessage('');

    const normalizedEmail = email.trim().toLowerCase();
    if (!EMAIL_REGEX.test(normalizedEmail)) {
      setErrorMessage('Enter your registered email address before requesting a new OTP.');
      return;
    }

    setIsResending(true);
    try {
      const response = await resendOtp({ email: normalizedEmail });
      setOtp('');
      setCooldown(OTP_CONFIG.RESEND_COOLDOWN_SECONDS);
      setSuccessMessage(
        response?.message ||
          'A new 6-digit verification OTP has been requested. Please check your inbox.'
      );
    } catch (error) {
      if (error?.status === 429) {
        setCooldown((prev) => (prev > 0 ? prev : OTP_CONFIG.RESEND_COOLDOWN_SECONDS));
      }
      setErrorMessage(
        extractApiErrorMessage(error, 'Unable to resend OTP right now. Please wait and try again.')
      );
    } finally {
      setIsResending(false);
    }
  };

  return (
    <PublicLayout>
      <div className="editorial-container flex justify-center py-12 sm:py-16">
        <div className="editorial-card w-full max-w-md space-y-6 p-6 sm:p-8">
          <div className="space-y-1.5 border-b border-border pb-4">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-sm border border-border bg-background text-primary">
              <MailCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <p className="pt-2 text-xs font-medium uppercase tracking-wider text-primary">
              Email OTP Verification
            </p>
            <h1 className="font-serif text-2xl text-text-dark">Verify Your Email Address</h1>
            <p className="text-sm text-text-muted">
              Enter the 6-digit verification code sent by our server. Codes expire after{' '}
              {OTP_CONFIG.EXPIRY_MINUTES} minutes.
            </p>
          </div>

          {errorMessage ? <ErrorMessage title="Verification Issue" message={errorMessage} /> : null}
          {successMessage ? <SuccessMessage title="Status" message={successMessage} /> : null}

          {isVerified ? (
            <div className="space-y-4 pt-2">
              <Link to="/login" state={{ email: email.trim().toLowerCase() }}>
                <Button variant="primary" fullWidth>
                  Continue to Customer Login
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </Link>
            </div>
          ) : (
            <form className="space-y-5" onSubmit={handleVerifySubmit} noValidate>
              <Input
                label="Registered Email Address"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
                disabled={isVerifying || isResending}
              />

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-text-dark">
                    6-Digit OTP <span className="text-primary">*</span>
                  </span>
                  <span className="text-xs text-text-muted">Paste supported</span>
                </div>
                <OtpInputGroup
                  value={otp}
                  onChange={setOtp}
                  disabled={isVerifying}
                  hasError={Boolean(errorMessage)}
                />
              </div>

              <Button type="submit" variant="primary" fullWidth loading={isVerifying}>
                {isVerifying ? 'Verifying OTP...' : 'Verify Email'}
              </Button>

              <div className="flex flex-col items-center justify-between gap-2 border-t border-border pt-4 text-xs sm:flex-row">
                <span className="text-text-muted">
                  {cooldown > 0
                    ? `Resend available in ${cooldown}s`
                    : "Didn't receive the code?"}
                </span>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  loading={isResending}
                  disabled={cooldown > 0 || isVerifying}
                  onClick={handleResendOtp}
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  {cooldown > 0 ? `Resend OTP (${cooldown}s)` : 'Resend OTP'}
                </Button>
              </div>
            </form>
          )}
        </div>
      </div>
    </PublicLayout>
  );
}
