import RolePlaceholderPage from '../../components/layout/RolePlaceholderPage';
import { ROLES } from '../../utils/constants';

export default function ShopkeeperVehiclesPage() {
  return (
    <RolePlaceholderPage
      role={ROLES.SHOPKEEPER}
      title="Shop Fleet Management"
      subtitle="Add, edit, upload images, and manage availability for shop bikes and scooters."
      moduleStepLabel="Vehicle Management Step"
      plannedCapabilities={[
        'Register new bikes or scooters with rates and deposits',
        'Upload vehicle photos via Multer endpoint',
        'Toggle AVAILABLE, MAINTENANCE, or INACTIVE statuses',
      ]}
    />
  );
}
