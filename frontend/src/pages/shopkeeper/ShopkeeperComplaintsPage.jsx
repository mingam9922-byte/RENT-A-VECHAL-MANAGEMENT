import { AlertTriangle, MessageSquareWarning } from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import PageHeader from '../../components/layout/PageHeader';
import { EmptyState } from '../../components/common';
import { ROLES } from '../../utils/constants';

export default function ShopkeeperComplaintsPage() {
  return (
    <DashboardLayout role={ROLES.SHOPKEEPER}>
      <PageHeader
        eyebrow="Customer Support"
        title="Customer Complaints"
        subtitle="View and respond to complaints linked to shop handovers without altering administrative dispute decisions."
      />

      <div className="space-y-6">
        <div
          role="note"
          className="flex items-start gap-3 rounded-sm border border-secondary/40 bg-secondary-soft p-4 text-xs text-text-dark"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-secondary" aria-hidden="true" />
          <div>
            <p className="font-medium">Missing Backend Dependency</p>
            <p className="mt-1 leading-relaxed text-text-muted">
              Inspection of <code>backend/src/routes/shopkeeper.routes.js</code> and{' '}
              <code>admin-complaint.routes.js</code> shows that complaint routes are currently mounted
              only for <code>CUSTOMER</code> (<code>/api/customer/complaints</code>) and{' '}
              <code>ADMIN</code> (<code>/api/admin/complaints</code>). No{' '}
              <code>GET /api/shopkeeper/complaints</code> or{' '}
              <code>POST /api/shopkeeper/complaints/:id/reply</code> endpoint exists on the backend
              yet. No fake complaints or responses are simulated here.
            </p>
          </div>
        </div>

        <EmptyState
          icon={MessageSquareWarning}
          title="Awaiting Shopkeeper Complaint Backend Routes"
          description="Once GET /api/shopkeeper/complaints is added to the backend API, customer complaints assigned to the shop will render here."
        />
      </div>
    </DashboardLayout>
  );
}
