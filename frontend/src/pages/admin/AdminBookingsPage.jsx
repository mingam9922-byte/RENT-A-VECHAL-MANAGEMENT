import RolePlaceholderPage from '../../components/layout/RolePlaceholderPage';
import { ROLES } from '../../utils/constants';

export default function AdminBookingsPage() {
  return (
    <RolePlaceholderPage
      role={ROLES.ADMIN}
      title="All Bookings"
      subtitle="Monitor platform-wide booking lifecycle states, penalties, and returns."
      moduleStepLabel="Admin Bookings Step"
      plannedCapabilities={[
        'Filter bookings by status and date window',
        'Inspect pickup/return inspection records',
        'Audit late penalties and fuel adjustments',
      ]}
    />
  );
}
