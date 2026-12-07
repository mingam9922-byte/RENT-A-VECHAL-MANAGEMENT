import RolePlaceholderPage from '../../components/layout/RolePlaceholderPage';
import { ROLES } from '../../utils/constants';

export default function ShopkeeperMaintenancePage() {
  return (
    <RolePlaceholderPage
      role={ROLES.SHOPKEEPER}
      title="Vehicle Maintenance"
      subtitle="Mark bikes or scooters under maintenance and review damage inspection records."
      moduleStepLabel="Maintenance & Inspection Step"
      plannedCapabilities={[
        'List vehicles currently flagged for maintenance',
        'Log service notes and return vehicles to AVAILABLE',
        'Compare pre-ride and post-ride inspection photos',
      ]}
    />
  );
}
