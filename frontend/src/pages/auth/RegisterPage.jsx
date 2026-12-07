import { Link } from 'react-router-dom';
import PublicLayout from '../../layouts/PublicLayout';
import Input from '../../components/common/Input';
import Button from '../../components/common/Button';

export default function RegisterPage() {
  return (
    <PublicLayout>
      <div className="editorial-container flex justify-center py-12 sm:py-16">
        <div className="editorial-card w-full max-w-md space-y-6 p-6 sm:p-8">
          <div className="space-y-1.5 border-b border-border pb-4">
            <p className="text-xs font-medium uppercase tracking-wider text-primary">
              Customer Registration
            </p>
            <h1 className="font-serif text-2xl text-text-dark">Create Your Account</h1>
            <p className="text-sm text-text-muted">
              Step 1 route placeholder. Public registration with email OTP verification connects in Step 2.
            </p>
          </div>

          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
            }}
          >
            <Input label="Full Name" type="text" placeholder="Your full name" disabled />
            <Input label="Email Address" type="email" placeholder="you@example.com" disabled />
            <Input label="Phone Number" type="tel" placeholder="+91 98765 43210" disabled />
            <Input label="Password" type="password" placeholder="Minimum 8 characters" disabled />

            <Button type="submit" variant="primary" fullWidth disabled>
              Register &amp; Verify Email (Step 2)
            </Button>
          </form>

          <p className="border-t border-border pt-4 text-center text-xs text-text-muted">
            Already registered?{' '}
            <Link to="/login" className="font-medium text-primary hover:underline">
              Sign in here
            </Link>
          </p>
        </div>
      </div>
    </PublicLayout>
  );
}
