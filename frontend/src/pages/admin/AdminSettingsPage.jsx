import RolePlaceholderPage from '../../components/layout/RolePlaceholderPage';
import { ROLES } from '../../utils/constants';

export default function AdminSettingsPage() {
  return (
    <RolePlaceholderPage
      role={ROLES.ADMIN}
      title="Shop & System Settings"
      subtitle="Single-shop operating hours, GST configuration, and platform notifications."
      moduleStepLabel="Configuration Step"
      plannedCapabilities={[
        'Single rental shop contact & operating schedule',
        'Tax rate and late penalty rule visibility',
        'System notification preferences',
      ]}
    />
  );
}
