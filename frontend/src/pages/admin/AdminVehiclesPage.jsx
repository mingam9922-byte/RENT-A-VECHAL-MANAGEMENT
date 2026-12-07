import RolePlaceholderPage from '../../components/layout/RolePlaceholderPage';
import { ROLES } from '../../utils/constants';

export default function AdminVehiclesPage() {
  return (
    <RolePlaceholderPage
      role={ROLES.ADMIN}
      title="Fleet Oversight"
      subtitle="Audit all bikes and scooters across availability and maintenance states."
      moduleStepLabel="Admin Fleet Step"
      plannedCapabilities={[
        'Inspect complete fleet inventory and pricing',
        'Review utilization metrics per two-wheeler',
        'Audit maintenance & damage history',
      ]}
    />
  );
}
