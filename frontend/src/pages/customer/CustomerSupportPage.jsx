import RolePlaceholderPage from '../../components/layout/RolePlaceholderPage';
import { ROLES } from '../../utils/constants';

export default function CustomerSupportPage() {
  return (
    <RolePlaceholderPage
      role={ROLES.CUSTOMER}
      title="Customer Support & Complaints"
      subtitle="Submit rental disputes, deposit queries, or vehicle issues."
      moduleStepLabel="Complaints & Disputes Step"
      plannedCapabilities={[
        'File a complaint tied to a completed booking',
        'Track admin dispute resolution status',
        'Review shop desk responses',
      ]}
    />
  );
}
