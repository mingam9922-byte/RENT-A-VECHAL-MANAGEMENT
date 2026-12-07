import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, RotateCcw } from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import PageHeader from '../../components/layout/PageHeader';
import {
  Button,
  EmptyState,
  ErrorMessage,
  LoadingSpinner,
  Pagination,
  StatusBadge,
} from '../../components/common';
import adminService from '../../services/admin.service';
import { ROLES } from '../../utils/constants';
import { formatCurrencyExact, formatShopDateTime } from '../../utils/formatters';
import { extractApiErrorMessage } from '../../utils/validators';

export default function AdminReturnsPage() {
  const [page, setPage] = useState(1);
  const [returns, setReturns] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const loadReturns = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const res = await adminService.getAdminVehicleReturns({ page, limit: 12 });
      const data = res?.data || {};
      setReturns(data.handovers || data.returns || []);
      setPagination(data.pagination || { page, limit: 12, total: 0, totalPages: 1 });
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Unable to load vehicle returns.'));
    } finally {
      setIsLoading(false);
    }
  }, [page]);

  useEffect(() => {
    loadReturns();
  }, [loadReturns]);

  return (
    <DashboardLayout role={ROLES.ADMIN}>
      <PageHeader
        eyebrow="Return Oversight"
        title="Return Management"
        subtitle="Inspect shopkeeper return approvals, fuel levels, late return penalties, and inspection completion."
        actions={
          <Button variant="outline" size="sm" onClick={loadReturns}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </Button>
        }
      />

      {errorMessage ? <ErrorMessage title="Load Error" message={errorMessage} className="mb-6" /> : null}

      {isLoading ? (
        <LoadingSpinner fullPage label="Loading return handovers..." />
      ) : returns.length === 0 ? (
        <EmptyState icon={RotateCcw} title="No returned vehicles recorded" description="Completed shopkeeper return inspections appear here." />
      ) : (
        <div className="space-y-4">
          <div className="editorial-card overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-background text-text-muted">
                  <th className="px-4 py-3 font-medium">Booking</th>
                  <th className="px-4 py-3 font-medium">Customer &amp; Vehicle</th>
                  <th className="px-4 py-3 font-medium">Scheduled vs Actual</th>
                  <th className="px-4 py-3 font-medium">Fuel (In / Out)</th>
                  <th className="px-4 py-3 font-medium">Late Penalty</th>
                  <th className="px-4 py-3 font-medium">Inspection</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {returns.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3 font-medium text-text-dark">
                      {r.bookingNumber || `#${r.bookingId}`}
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-medium text-text-dark">{r.customer?.fullName}</span>
                      <br />
                      <span className="text-text-muted">
                        {r.vehicle?.vehicleName} ({r.vehicle?.registrationNumber})
                      </span>
                    </td>
                    <td className="px-4 py-3 text-text-muted">
                      Sched: {formatShopDateTime(r.scheduledReturnDateTime)}
                      <br />
                      Actual: {formatShopDateTime(r.returnDateTime)}
                    </td>
                    <td className="px-4 py-3 text-text-dark">
                      {r.pickupFuelLevel} / {r.returnFuelLevel}
                    </td>
                    <td className="px-4 py-3">
                      {Number(r.latePenaltyAmount) > 0 ? (
                        <span className="font-medium text-primary">
                          {formatCurrencyExact(r.latePenaltyAmount)} ({r.billableLateHours} hrs)
                        </span>
                      ) : (
                        <span className="text-olive">On Time (₹0)</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge
                        label={r.inspectionConfirmed ? 'Confirmed' : 'Pending'}
                        tone={r.inspectionConfirmed ? 'olive' : 'secondary'}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination
            currentPage={pagination.page || page}
            totalPages={pagination.totalPages || 1}
            onPageChange={setPage}
          />
        </div>
      )}
    </DashboardLayout>
  );
}
