import LoginCard from '../../components/auth/LoginCard';
import { ROLES } from '../../utils/constants';

export default function AdminLoginPage() {
  return (
    <LoginCard
      expectedRole={ROLES.ADMIN}
      eyebrow="Administration"
      title="Admin Console Sign In"
      subtitle="Restricted sign-in for platform oversight, GST reports, and complaint resolution."
      emailLabel="Authorized Admin Email"
      emailPlaceholder="admin@example.com"
      emailHelperText="Backend authentication uses your provisioned admin email address."
      roleNotice="Admin accounts cannot be created via public registration. All sessions are audited server-side."
      allowRememberMe={false}
      showForgotPassword={false}
      showRegisterLink={false}
    />
  );
}
