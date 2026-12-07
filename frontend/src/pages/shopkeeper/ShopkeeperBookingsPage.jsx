import RolePlaceholderPage from '../../components/layout/RolePlaceholderPage';
import { ROLES } from '../../utils/constants';

export default function ShopkeeperBookingsPage() {
  return (
    <RolePlaceholderPage
      role={ROLES.SHOPKEEPER}
      title="Shopkeeper Bookings"
      subtitle="Track confirmed bookings, active rides, and overdue returns."
      moduleStepLabel="Booking Handover Step"
      plannedCapabilities={[
        'Filter confirmed, active, and overdue bookings',
        'Record pre-pickup and return fuel levels',
        'Trigger post-return damage inspection logs',
      ]}
    />
  );
}
