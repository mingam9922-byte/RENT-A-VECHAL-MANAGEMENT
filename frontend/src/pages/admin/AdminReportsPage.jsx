import RolePlaceholderPage from '../../components/layout/RolePlaceholderPage';
import { ROLES } from '../../utils/constants';

export default function AdminReportsPage() {
  return (
    <RolePlaceholderPage
      role={ROLES.ADMIN}
      title="Reports & Exports"
      subtitle="Generate revenue, GST summary, utilization, and penalty reports."
      moduleStepLabel="Reporting Step"
      plannedCapabilities={[
        'Monthly & date-range revenue reporting',
        'GST tax liability summaries',
        'Export structured operational reports',
      ]}
    />
  );
}
