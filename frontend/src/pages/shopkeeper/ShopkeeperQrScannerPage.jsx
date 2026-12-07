import RolePlaceholderPage from '../../components/layout/RolePlaceholderPage';
import { ROLES } from '../../utils/constants';

export default function ShopkeeperQrScannerPage() {
  return (
    <RolePlaceholderPage
      role={ROLES.SHOPKEEPER}
      title="QR Pickup & Return Scanner"
      subtitle="Verify customer QR passes at the single rental shop counter."
      moduleStepLabel="QR Verification Step"
      plannedCapabilities={[
        'Scan or paste pickup QR token to release vehicle',
        'Scan return QR token and capture odometer/fuel',
        'Confirm condition check before closing booking',
      ]}
    />
  );
}
