import RolePlaceholderPage from '../../components/layout/RolePlaceholderPage';
import { ROLES } from '../../utils/constants';

export default function AdminComplaintsPage() {
  return (
    <RolePlaceholderPage
      role={ROLES.ADMIN}
      title="Complaints & Dispute Resolution"
      subtitle="Resolve customer damage, penalty, and refund disputes fairly."
      moduleStepLabel="Dispute Resolution Step"
      plannedCapabilities={[
        'Review customer evidence alongside inspection images',
        'Approve partial or full deposit adjustments',
        'Record official resolution notes and close disputes',
      ]}
    />
  );
}
