import { Link } from 'react-router-dom';
import PublicLayout from '../../layouts/PublicLayout';
import Input from '../../components/common/Input';
import Button from '../../components/common/Button';
import ErrorMessage from '../../components/common/ErrorMessage';
import { useAuth } from '../../context/AuthContext';

export default function LoginPage() {
  const { sessionNotice, dismissSessionNotice } = useAuth();

  return (
    <PublicLayout>
      <div className="editorial-container flex justify-center py-12 sm:py-16">
        <div className="editorial-card w-full max-w-md space-y-6 p-6 sm:p-8">
          <div className="space-y-1.5 border-b border-border pb-4">
            <p className="text-xs font-medium uppercase tracking-wider text-primary">
              Authentication
            </p>
            <h1 className="font-serif text-2xl text-text-dark">Sign in to VeloRent</h1>
            <p className="text-sm text-text-muted">
              Step 1 layout shell. Login submission and OTP flows will be connected in Frontend Step 2.
            </p>
          </div>

          {sessionNotice ? (
            <div className="space-y-2">
              <ErrorMessage title="Session Ended" message={sessionNotice} />
              <button
                type="button"
                onClick={dismissSessionNotice}
                className="text-xs text-text-muted underline hover:text-text-dark"
              >
                Dismiss notice
              </button>
            </div>
          ) : null}

          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
            }}
          >
            <Input
              label="Email Address"
              type="email"
              placeholder="you@example.com"
              disabled
              helperText="Form inputs activate in Frontend Step 2."
            />
            <Input label="Password" type="password" placeholder="Enter your password" disabled />

            <div className="flex items-center justify-between text-xs">
              <Link to="/forgot-password" className="font-medium text-secondary hover:underline">
                Forgot password?
              </Link>
              <Link to="/register" className="font-medium text-primary hover:underline">
                Create customer account
              </Link>
            </div>

            <Button type="submit" variant="primary" fullWidth disabled>
              Login (Step 2)
            </Button>
          </form>
        </div>
      </div>
    </PublicLayout>
  );
}
