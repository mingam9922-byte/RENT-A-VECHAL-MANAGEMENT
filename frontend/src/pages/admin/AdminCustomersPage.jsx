import RolePlaceholderPage from '../../components/layout/RolePlaceholderPage';
import { ROLES } from '../../utils/constants';

export default function AdminCustomersPage() {
  return (
    <RolePlaceholderPage
      role={ROLES.ADMIN}
      title="Customer Management"
      subtitle="View registered customers, verification statuses, and account activity."
      moduleStepLabel="Admin Oversight Step"
      plannedCapabilities={[
        'Search and paginate customer accounts',
        'Verify license & identity details',
        'Manage account suspension or reactivation',
      ]}
    />
  );
}
