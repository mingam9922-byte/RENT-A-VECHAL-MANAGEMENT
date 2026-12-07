import { Link } from 'react-router-dom';
import PublicLayout from '../../layouts/PublicLayout';
import Input from '../../components/common/Input';
import Button from '../../components/common/Button';

export default function ForgotPasswordPage() {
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
              Step 1 route placeholder. Password recovery workflow connects in Frontend Step 2.
            </p>
          </div>

          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
            }}
          >
            <Input label="Registered Email" type="email" placeholder="you@example.com" disabled />
            <Button type="submit" variant="secondary" fullWidth disabled>
              Send Reset Instructions (Step 2)
            </Button>
          </form>

          <p className="border-t border-border pt-4 text-center text-xs text-text-muted">
            Remembered your password?{' '}
            <Link to="/login" className="font-medium text-primary hover:underline">
              Return to Login
            </Link>
          </p>
        </div>
      </div>
    </PublicLayout>
  );
}
