import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, PlayCircle, ShieldCheck } from 'lucide-react';
import PublicLayout from '../../layouts/PublicLayout';
import {
  Button,
  ErrorMessage,
  Input,
  PasswordInput,
} from '../common';
import { useAuth } from '../../context/AuthContext';
import authService from '../../services/auth.service';
import { ROLE_HOME_ROUTES, ROLES } from '../../utils/constants';
import { EMAIL_REGEX, extractApiErrorMessage } from '../../utils/validators';

export default function LoginCard({
  expectedRole,
  eyebrow,
  title,
  subtitle,
  emailLabel = 'Email Address',
  emailPlaceholder = 'you@example.com',
  emailHelperText,
  allowRememberMe = false,
  showForgotPassword = false,
  showRegisterLink = false,
  showPortalLinks = true,
  roleNotice,
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    isAuthenticated,
    isLoading: authLoading,
    role: currentRole,
    login,
    loginDemo,
    sessionNotice,
    dismissSessionNotice,
  } = useAuth();

  const [apiError, setApiError] = useState('');
  const [needsVerificationEmail, setNeedsVerificationEmail] = useState('');
  const [roleMismatchRoute, setRoleMismatchRoute] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [demoLoadingRole, setDemoLoadingRole] = useState('');
  const [demoStatus, setDemoStatus] = useState({ demoLoginEnabled: false, availableRoles: [] });

  const prefilledEmail = location.state?.email || '';

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    defaultValues: {
      email: prefilledEmail,
      password: '',
      rememberMe: true,
    },
  });

  useEffect(() => {
    let active = true;
    authService
      .getDemoStatus()
      .then((res) => {
        if (active && res?.data) {
          setDemoStatus({
            demoLoginEnabled: Boolean(res.data.demoLoginEnabled),
            availableRoles: Array.isArray(res.data.availableRoles) ? res.data.availableRoles : [],
          });
        }
      })
      .catch(() => {
        // Hide demo panel gracefully if server is offline or demo endpoint disabled
      });

    return () => {
      active = false;
      dismissSessionNotice();
    };
  }, [dismissSessionNotice]);

  const handleDemoLogin = async (demoRole) => {
    setApiError('');
    setNeedsVerificationEmail('');
    setRoleMismatchRoute('');
    dismissSessionNotice();
    setDemoLoadingRole(demoRole);
    try {
      const authenticatedUser = await loginDemo({ role: demoRole, rememberMe: false });
      const targetRoute = ROLE_HOME_ROUTES[authenticatedUser.role] || '/';
      navigate(targetRoute, { replace: true });
    } catch (error) {
      setApiError(
        extractApiErrorMessage(error, `Unable to start Demo ${demoRole} session.`)
      );
    } finally {
      setDemoLoadingRole('');
    }
  };

  if (!authLoading && isAuthenticated && currentRole) {
    const targetRoute = ROLE_HOME_ROUTES[currentRole] || '/';
    return <Navigate to={targetRoute} replace />;
  }

  const onSubmit = async (formData) => {
    setApiError('');
    setNeedsVerificationEmail('');
    setRoleMismatchRoute('');
    dismissSessionNotice();
    setIsSubmitting(true);

    try {
      const normalizedEmail = formData.email.trim().toLowerCase();
      const authenticatedUser = await login({
        email: normalizedEmail,
        password: formData.password,
        rememberMe: allowRememberMe ? Boolean(formData.rememberMe) : true,
        expectedRole,
      });

      const fromPath = location.state?.from?.pathname;
      const fromSearch = location.state?.from?.search || '';
      const defaultRoute = ROLE_HOME_ROUTES[authenticatedUser.role] || '/';
      const canReturnToPrevious =
        fromPath &&
        ((authenticatedUser.role === ROLES.CUSTOMER &&
          (fromPath.startsWith('/customer') ||
            fromPath.startsWith('/booking') ||
            fromPath.startsWith('/checkout'))) ||
          (authenticatedUser.role === ROLES.SHOPKEEPER && fromPath.startsWith('/shopkeeper')) ||
          (authenticatedUser.role === ROLES.ADMIN && fromPath.startsWith('/admin')));

      navigate(canReturnToPrevious ? `${fromPath}${fromSearch}` : defaultRoute, {
        replace: true,
        state: location.state?.selectedVehicle
          ? { selectedVehicle: location.state.selectedVehicle }
          : undefined,
      });
    } catch (error) {
      const message = extractApiErrorMessage(error, 'Unable to sign in. Please try again.');
      setApiError(message);

      if (error?.status === 403 && message.toLowerCase().includes('verify your email')) {
        setNeedsVerificationEmail(formData.email.trim().toLowerCase());
      }

      if (error?.isRoleMismatch && error?.correctLoginRoute) {
        setRoleMismatchRoute(error.correctLoginRoute);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <PublicLayout>
      <div className="editorial-container flex justify-center py-12 sm:py-16">
        <div className="editorial-card w-full max-w-md space-y-6 p-6 sm:p-8">
          <div className="space-y-1.5 border-b border-border pb-4">
            <p className="text-xs font-medium uppercase tracking-wider text-primary">{eyebrow}</p>
            <h1 className="font-serif text-2xl text-text-dark sm:text-3xl">{title}</h1>
            <p className="text-sm text-text-muted">{subtitle}</p>
          </div>

          {roleNotice ? (
            <div className="flex items-start gap-2.5 rounded-sm border border-secondary/35 bg-secondary-soft px-3.5 py-2.5 text-xs text-text-dark">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-secondary" aria-hidden="true" />
              <p>{roleNotice}</p>
            </div>
          ) : null}

          {sessionNotice ? (
            <ErrorMessage title="Session Expired" message={sessionNotice} />
          ) : null}

          {apiError ? (
            <div className="space-y-2.5">
              <ErrorMessage title="Sign In Failed" message={apiError} />
              {needsVerificationEmail ? (
                <Link
                  to="/verify-email"
                  state={{ email: needsVerificationEmail }}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
                >
                  Verify your email with OTP now
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              ) : null}
              {roleMismatchRoute ? (
                <Link
                  to={roleMismatchRoute}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-secondary hover:underline"
                >
                  Open the matching role login portal
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              ) : null}
            </div>
          ) : null}

          <form className="space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
            <Input
              label={emailLabel}
              type="email"
              autoComplete="email"
              placeholder={emailPlaceholder}
              required
              helperText={emailHelperText}
              error={errors.email?.message}
              disabled={isSubmitting}
              {...register('email', {
                required: 'Registered email address is required',
                validate: (value) => {
                  const trimmed = (value || '').trim();
                  if (/^\+?[0-9]{10,15}$/.test(trimmed)) {
                    return 'Backend /api/auth/login currently requires your registered email address (mobile login is not enabled on the server).';
                  }
                  return EMAIL_REGEX.test(trimmed) || 'Please enter a valid email address';
                },
              })}
            />

            <PasswordInput
              label="Password"
              autoComplete="current-password"
              placeholder="Enter your password"
              required
              error={errors.password?.message}
              disabled={isSubmitting}
              {...register('password', {
                required: 'Password is required',
              })}
            />

            {(allowRememberMe || showForgotPassword) && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                {allowRememberMe ? (
                  <label className="inline-flex cursor-pointer items-center gap-2 text-text-muted">
                    <input
                      type="checkbox"
                      className="h-4 w-4 rounded-sm border-border accent-primary"
                      disabled={isSubmitting}
                      {...register('rememberMe')}
                    />
                    <span>Remember me on this device</span>
                  </label>
                ) : (
                  <span />
                )}

                {showForgotPassword ? (
                  <Link to="/forgot-password" className="font-medium text-secondary hover:underline">
                    Forgot password?
                  </Link>
                ) : null}
              </div>
            )}

            <Button type="submit" variant="primary" fullWidth loading={isSubmitting}>
              {isSubmitting ? 'Signing in...' : `Sign in as ${expectedRole === ROLES.CUSTOMER ? 'Customer' : expectedRole === ROLES.SHOPKEEPER ? 'Shopkeeper' : 'Admin'}`}
            </Button>
          </form>

          {showRegisterLink ? (
            <p className="border-t border-border pt-4 text-center text-xs text-text-muted">
              New to VeloRent?{' '}
              <Link to="/register" className="font-medium text-primary hover:underline">
                Create a customer account
              </Link>
            </p>
          ) : null}

          {showPortalLinks ? (
            <div className="border-t border-border pt-4">
              <p className="mb-2 text-center text-[11px] uppercase tracking-wider text-text-muted">
                Role Login Portals
              </p>
              <div className="flex flex-wrap items-center justify-center gap-4 text-xs">
                {expectedRole !== ROLES.CUSTOMER ? (
                  <Link to="/login" className="font-medium text-text-muted hover:text-text-dark">
                    Customer Login
                  </Link>
                ) : null}
                {expectedRole !== ROLES.SHOPKEEPER ? (
                  <Link
                    to="/shopkeeper/login"
                    className="font-medium text-text-muted hover:text-text-dark"
                  >
                    Shopkeeper Login
                  </Link>
                ) : null}
                {expectedRole !== ROLES.ADMIN ? (
                  <Link to="/admin/login" className="font-medium text-text-muted hover:text-text-dark">
                    Admin Login
                  </Link>
                ) : null}
              </div>
            </div>
          ) : null}

          {demoStatus.demoLoginEnabled && demoStatus.availableRoles.length > 0 ? (
            <div className="space-y-3 rounded-sm border border-secondary/40 bg-secondary-soft/45 p-4">
              <div className="flex items-start gap-2">
                <PlayCircle className="mt-0.5 h-4 w-4 shrink-0 text-secondary" aria-hidden="true" />
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-text-dark">
                    Explore Demo (Evaluation Access)
                  </p>
                  <p className="mt-0.5 text-xs text-text-muted">
                    Try an isolated demo account without creating a real account or making real
                    payments. Demo Admin is read-only.
                  </p>
                </div>
              </div>

              <div className="grid gap-2 sm:grid-cols-3">
                {[
                  { role: ROLES.CUSTOMER, label: 'Demo Customer' },
                  { role: ROLES.SHOPKEEPER, label: 'Demo Shopkeeper' },
                  { role: ROLES.ADMIN, label: 'Demo Admin' },
                ]
                  .filter((item) => demoStatus.availableRoles.includes(item.role))
                  .map((item) => (
                    <Button
                      key={item.role}
                      type="button"
                      size="sm"
                      variant={item.role === expectedRole ? 'secondary' : 'outline'}
                      loading={demoLoadingRole === item.role}
                      disabled={Boolean(demoLoadingRole) || isSubmitting}
                      onClick={() => handleDemoLogin(item.role)}
                      className="text-xs"
                    >
                      {item.label}
                    </Button>
                  ))}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </PublicLayout>
  );
}
