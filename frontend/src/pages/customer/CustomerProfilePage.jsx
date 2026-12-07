import RolePlaceholderPage from '../../components/layout/RolePlaceholderPage';
import { ROLES } from '../../utils/constants';

export default function CustomerProfilePage() {
  return (
    <RolePlaceholderPage
      role={ROLES.CUSTOMER}
      title="Customer Profile"
      subtitle="Personal contact details, driving license verification, and account settings."
      moduleStepLabel="Auth & Profile Step"
      plannedCapabilities={[
        'Update profile name and phone number',
        'Upload driving license verification documents',
        'Review email verification status',
      ]}
    />
  );
}
