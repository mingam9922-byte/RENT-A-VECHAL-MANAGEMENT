import RolePlaceholderPage from '../../components/layout/RolePlaceholderPage';
import { ROLES } from '../../utils/constants';

export default function CustomerDashboardPage() {
  return (
    <RolePlaceholderPage
      role={ROLES.CUSTOMER}
      title="Customer Dashboard"
      subtitle="Overview of active rentals, upcoming pickups, and deposit summary."
      moduleStepLabel="Customer Portal Steps"
      plannedCapabilities={[
        'Active booking status & QR pickup pass',
        'Upcoming pickup countdown & return schedule',
        'Security deposit hold and refund tracking',
        'Quick links to browse available fleet',
      ]}
    />
  );
}
