import RolePlaceholderPage from '../../components/layout/RolePlaceholderPage';
import { ROLES } from '../../utils/constants';

export default function CustomerBookingsPage() {
  return (
    <RolePlaceholderPage
      role={ROLES.CUSTOMER}
      title="My Bookings"
      subtitle="Manage upcoming reservations, payment checkout, and QR pickup codes."
      moduleStepLabel="Booking & Payment Steps"
      plannedCapabilities={[
        'View confirmed and pending payment bookings',
        'Complete GST + refundable deposit checkout',
        'Display pickup QR code at shop desk',
        'Cancel eligible upcoming reservations',
      ]}
    />
  );
}
