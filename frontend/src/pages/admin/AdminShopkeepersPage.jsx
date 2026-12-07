import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, KeyRound, RefreshCw } from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import PageHeader from '../../components/layout/PageHeader';
import {
  Button,
  ErrorMessage,
  LoadingSpinner,
  StatusBadge,
} from '../../components/common';
import shopkeeperService from '../../services/shopkeeper.service';
import { ROLES } from '../../utils/constants';
import { formatShopDateTime } from '../../utils/formatters';
import { extractApiErrorMessage } from '../../utils/validators';

export default function AdminShopkeepersPage() {
  const [shopkeeper, setShopkeeper] = useState(null);
  const [performance, setPerformance] = useState(null);
  const [activity, setActivity] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const loadShopkeeperOverview = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const [profileRes, perfRes, actRes] = await Promise.all([
        shopkeeperService.getAdminShopkeeperProfile(),
        shopkeeperService.getAdminShopkeeperPerformance().catch(() => null),
        shopkeeperService.getAdminShopkeeperActivity({ page: 1, limit: 10 }).catch(() => null),
      ]);

      setShopkeeper(profileRes?.data?.shopkeeper ?? null);
      setPerformance(perfRes?.data?.metrics ?? null);
      setActivity(actRes?.data ?? null);
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Unable to load shopkeeper profile & activity.'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadShopkeeperOverview();
  }, [loadShopkeeperOverview]);

  return (
    <DashboardLayout role={ROLES.ADMIN}>
      <PageHeader
        eyebrow="Single Rental Shop Operator"
        title="Shopkeeper Management"
        subtitle="Monitor the single-shop shopkeeper account, pickup/return metrics, and operational activity log."
        actions={
          <Button variant="outline" size="sm" onClick={loadShopkeeperOverview} disabled={isLoading}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </Button>
        }
      />

      <div
        role="note"
        className="mb-6 flex items-start gap-2.5 rounded-sm border border-secondary/40 bg-secondary-soft px-4 py-3 text-xs text-text-dark"
      >
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-secondary" aria-hidden="true" />
        <p>
          <strong>Backend Dependency Notice:</strong> This single-shop backend exposes read
          endpoints (<code>GET /api/admin/shopkeeper/profile</code>, <code>/performance</code>,
          <code>/activity</code>). Admin create/edit/suspend/reset mutations for shopkeeper users (
          <code>POST /api/admin/shopkeepers</code>, <code>PATCH /api/admin/shopkeepers/:id/status</code>
          ) are not yet implemented in the backend.
        </p>
      </div>

      {errorMessage ? <ErrorMessage title="Load Error" message={errorMessage} className="mb-6" /> : null}

      {isLoading ? (
        <LoadingSpinner fullPage label="Loading shopkeeper overview..." />
      ) : shopkeeper ? (
        <div className="space-y-6">
          {/* Shopkeeper Profile */}
          <section className="editorial-card space-y-4 p-6">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-sm border border-border bg-primary-soft text-primary">
                  <KeyRound className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-xs text-text-muted">Shopkeeper ID #{shopkeeper.id}</p>
                  <h2 className="font-serif text-xl text-text-dark">{shopkeeper.fullName}</h2>
                </div>
              </div>
              <StatusBadge
                label={shopkeeper.isActive ? 'Active Account' : 'Suspended'}
                tone={shopkeeper.isActive ? 'olive' : 'primary'}
              />
            </div>

            <dl className="grid gap-4 text-xs sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <dt className="text-text-muted">Email</dt>
                <dd className="mt-1 font-medium text-text-dark">{shopkeeper.email}</dd>
              </div>
              <div>
                <dt className="text-text-muted">Mobile Number</dt>
                <dd className="mt-1 font-medium text-text-dark">{shopkeeper.phone || 'N/A'}</dd>
              </div>
              <div>
                <dt className="text-text-muted">Assigned Shop</dt>
                <dd className="mt-1 font-medium text-text-dark">Single Primary Rental Shop</dd>
              </div>
              <div>
                <dt className="text-text-muted">Updated / Activity Stamp</dt>
                <dd className="mt-1 font-medium text-text-dark">
                  {formatShopDateTime(shopkeeper.updatedAt || shopkeeper.createdAt)}
                </dd>
              </div>
            </dl>
          </section>

          {/* Operational Performance */}
          {performance ? (
            <section className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
              {[
                { label: 'Pickups Processed', val: performance.totalPickupsProcessed },
                { label: 'Returns Completed', val: performance.totalReturnsCompleted },
                { label: 'Inspections', val: performance.totalInspectionsConducted },
                { label: 'Approved Damage', val: performance.approvedDamageReports },
                { label: 'Rejected Damage', val: performance.rejectedDamageReports },
                { label: 'Behaviour Complaints', val: performance.shopkeeperComplaintsCount },
              ].map((m) => (
                <div key={m.label} className="editorial-card p-4">
                  <p className="text-[11px] text-text-muted">{m.label}</p>
                  <p className="mt-1 font-serif text-2xl text-text-dark">{m.val ?? 0}</p>
                </div>
              ))}
            </section>
          ) : null}

          {/* Handover & Inspection Activity */}
          <section className="editorial-card space-y-3 p-5">
            <h2 className="font-serif text-lg text-text-dark">Recent Handover Activity</h2>
            {(activity?.handovers || []).length === 0 ? (
              <p className="text-xs text-text-muted">No handover records logged yet.</p>
            ) : (
              <div className="divide-y divide-border text-xs">
                {(activity.handovers || []).map((h) => (
                  <div key={h.id} className="flex flex-wrap justify-between gap-2 py-2.5">
                    <div>
                      <span className="font-medium text-text-dark">
                        {h.booking?.bookingNumber || `Booking #${h.bookingId}`}
                      </span>{' '}
                      &mdash; {h.vehicle?.vehicleName} ({h.vehicle?.registrationNumber})
                    </div>
                    <div className="flex items-center gap-2 text-text-muted">
                      <StatusBadge
                        label={h.returnApproved ? 'Return Approved' : h.pickupApproved ? 'Picked Up' : 'Logged'}
                        tone={h.returnApproved ? 'olive' : 'secondary'}
                      />
                      <span>{formatShopDateTime(h.createdAt)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : null}
    </DashboardLayout>
  );
}
