import RolePlaceholderPage from '../../components/layout/RolePlaceholderPage';
import { ROLES } from '../../utils/constants';

export default function AdminDashboardPage() {
  return (
    <RolePlaceholderPage
      role={ROLES.ADMIN}
      title="Admin Dashboard"
      subtitle="Platform analytics, revenue overview, GST collection, and fleet utilization."
      moduleStepLabel="Admin Analytics Step"
      plannedCapabilities={[
        'Revenue, GST, and security deposit overview cards',
        'Monthly booking & utilization charts (Recharts)',
        'Pending complaints and refund queue alerts',
      ]}
    />
  );
}
