import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import PageHeader from '../../components/layout/PageHeader';
import {
  Button,
  EmptyState,
  ErrorMessage,
  Input,
  LoadingSpinner,
  Pagination,
  Select,
  StatusBadge,
} from '../../components/common';
import refundService from '../../services/refund.service';
import { ROLES } from '../../utils/constants';
import { formatCurrencyExact, formatEnumLabel, formatShopDateTime } from '../../utils/formatters';
import { extractApiErrorMessage } from '../../utils/validators';

export default function AdminRefundsPage() {
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [refunds, setRefunds] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 12, total: 0, totalPages: 1 });
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const loadRefunds = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const res = await refundService.listAdminRefunds({
        status: statusFilter || undefined,
        search: search.trim() || undefined,
        page,
        limit: 12,
      });
      const data = res?.data || {};
      setRefunds(data.refunds || []);
      setPagination(data.pagination || { page, limit: 12, total: 0, totalPages: 1 });
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Unable to load refund records.'));
    } finally {
      setIsLoading(false);
    }
  }, [statusFilter, search, page]);

  useEffect(() => {
    loadRefunds();
  }, [loadRefunds]);

  return (
    <DashboardLayout role={ROLES.ADMIN}>
      <PageHeader
        eyebrow="Gateway Refunds"
        title="Refund Management"
        subtitle="Track booking cancellation refunds, deposit releases, and complaint resolution payouts."
        actions={
          <Button variant="outline" size="sm" onClick={loadRefunds}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </Button>
        }
      />

      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Select
          placeholder="All Refund Statuses"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          options={[
            { value: 'INITIATED', label: 'Initiated / Requested' },
            { value: 'PROCESSING', label: 'Processing' },
            { value: 'SUCCESS', label: 'Completed (Success)' },
            { value: 'FAILED', label: 'Failed' },
          ]}
        />
        <Input
          type="search"
          placeholder="Search refund ref or booking..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />
      </div>

      {errorMessage ? <ErrorMessage title="Load Error" message={errorMessage} className="mb-6" /> : null}

      {isLoading ? (
        <LoadingSpinner fullPage label="Loading refunds..." />
      ) : refunds.length === 0 ? (
        <EmptyState icon={RefreshCw} title="No refund records found" description="Refund transactions processed by the gateway appear here." />
      ) : (
        <div className="space-y-4">
          <div className="editorial-card overflow-x-auto">
            <table className="w-full min-w-[880px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-background text-text-muted">
                  <th className="px-4 py-3 font-medium">Refund Ref</th>
                  <th className="px-4 py-3 font-medium">Booking</th>
                  <th className="px-4 py-3 font-medium">Category</th>
                  <th className="px-4 py-3 font-medium">Breakdown</th>
                  <th className="px-4 py-3 font-medium">Total Refund</th>
                  <th className="px-4 py-3 font-medium">Gateway Ref</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {refunds.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3 font-medium text-text-dark">{r.refundReference}</td>
                    <td className="px-4 py-3">{r.bookingNumber || `#${r.bookingId}`}</td>
                    <td className="px-4 py-3">{formatEnumLabel(r.refundType)}</td>
                    <td className="px-4 py-3 text-text-muted">
                      Rental: {formatCurrencyExact(r.rentalRefundAmount)} &middot; Deposit:{' '}
                      {formatCurrencyExact(r.depositRefundAmount)}
                    </td>
                    <td className="px-4 py-3 font-medium text-primary">
                      {formatCurrencyExact(r.totalRefundAmount)}
                    </td>
                    <td className="px-4 py-3 text-text-muted">{r.gatewayRefundId || 'Pending'}</td>
                    <td className="px-4 py-3">
                      <StatusBadge
                        label={formatEnumLabel(r.refundStatus)}
                        tone={
                          r.refundStatus === 'SUCCESS'
                            ? 'olive'
                            : r.refundStatus === 'FAILED'
                              ? 'primary'
                              : 'secondary'
                        }
                      />
                    </td>
                    <td className="px-4 py-3 text-text-muted">
                      {formatShopDateTime(r.processedAt || r.createdAt)}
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
