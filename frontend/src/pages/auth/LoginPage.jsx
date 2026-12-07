import LoginCard from '../../components/auth/LoginCard';
import { ROLES } from '../../utils/constants';

export default function LoginPage() {
  return (
    <LoginCard
      expectedRole={ROLES.CUSTOMER}
      eyebrow="Customer Portal"
      title="Sign in to VeloRent"
      subtitle="Access your reservations, pickup QR passes, rental history, and profile."
      emailLabel="Email Address"
      emailPlaceholder="you@example.com"
      emailHelperText="Use your registered email address (backend login currently verifies by email)."
      allowRememberMe
      showForgotPassword
      showRegisterLink
    />
  );
}
