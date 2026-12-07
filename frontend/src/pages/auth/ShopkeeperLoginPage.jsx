import LoginCard from '../../components/auth/LoginCard';
import { ROLES } from '../../utils/constants';

export default function ShopkeeperLoginPage() {
  return (
    <LoginCard
      expectedRole={ROLES.SHOPKEEPER}
      eyebrow="Shop Operations"
      title="Shopkeeper Sign In"
      subtitle="Authorized counter desk login for fleet handover, QR scanning, and maintenance."
      emailLabel="Authorized Shopkeeper Email"
      emailPlaceholder="shopkeeper@example.com"
      emailHelperText="Backend authentication uses your provisioned shopkeeper email address."
      roleNotice="Shopkeeper accounts are provisioned internally by Admin and cannot be registered publicly."
      allowRememberMe={false}
      showForgotPassword={false}
      showRegisterLink={false}
    />
  );
}
