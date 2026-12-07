import RolePlaceholderPage from '../../components/layout/RolePlaceholderPage';
import { ROLES } from '../../utils/constants';

export default function CustomerHistoryPage() {
  return (
    <RolePlaceholderPage
      role={ROLES.CUSTOMER}
      title="Rental History"
      subtitle="Completed rides, GST invoices, late penalties, and refunded security deposits."
      moduleStepLabel="History & Receipts Step"
      plannedCapabilities={[
        'Past trips with pickup and return timestamps',
        'GST breakdown and deposit settlement details',
        'Post-ride inspection summaries',
      ]}
    />
  );
}
