import RolePlaceholderPage from '../../components/layout/RolePlaceholderPage';
import { ROLES } from '../../utils/constants';

export default function AdminPaymentsPage() {
  return (
    <RolePlaceholderPage
      role={ROLES.ADMIN}
      title="Payments, GST & Refunds"
      subtitle="Audit rental charges, GST calculations, deposit holds, deductions, and refunds."
      moduleStepLabel="Admin Financial Step"
      plannedCapabilities={[
        'Review gateway payment verification records',
        'Track security deposit release vs damage deductions',
        'Inspect GST breakdowns across settled bookings',
      ]}
    />
  );
}
