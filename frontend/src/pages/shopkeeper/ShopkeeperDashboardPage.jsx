import RolePlaceholderPage from '../../components/layout/RolePlaceholderPage';
import { ROLES } from '../../utils/constants';

export default function ShopkeeperDashboardPage() {
  return (
    <RolePlaceholderPage
      role={ROLES.SHOPKEEPER}
      title="Shopkeeper Dashboard"
      subtitle="Daily pickup queue, active rides, and shop fleet readiness."
      moduleStepLabel="Shopkeeper Operations Steps"
      plannedCapabilities={[
        'Today’s scheduled vehicle pickups and returns',
        'Quick launch to QR pickup/return scanner',
        'Vehicles currently active or under maintenance',
      ]}
    />
  );
}
