import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, ShieldCheck } from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import PageHeader from '../../components/layout/PageHeader';
import {
  Button,
  EmptyState,
  ErrorMessage,
  Input,
  LoadingSpinner,
  Modal,
  Pagination,
  Select,
  StatusBadge,
  SuccessMessage,
} from '../../components/common';
import adminService from '../../services/admin.service';
import depositService from '../../services/deposit.service';
import { ROLES } from '../../utils/constants';
import { formatCurrencyExact, formatEnumLabel, formatShopDateTime } from '../../utils/formatters';
import { extractApiErrorMessage } from '../../utils/validators';

export default function AdminDepositsPage() {
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [deposits, setDeposits] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [actionMessage, setActionMessage] = useState('');

  const [releaseTarget, setReleaseTarget] = useState(null);
  const [deductionAmount, setDeductionAmount] = useState('0');
  const [reason, setReason] = useState('Admin-authorized security deposit settlement');
  const [modalError, setModalError] = useState('');
  const [isReleasing, setIsReleasing] = useState(false);

  const loadDeposits = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const res = await adminService.getAdminDeposits({
        status: statusFilter || undefined,
        search: search.trim() || undefined,
        page,
        limit: 12,
      });
      const data = res?.data || {};
      setDeposits(data.deposits || []);
      setPagination(data.pagination || { page, limit: 12, total: 0, totalPages: 1 });
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Unable to load security deposits.'));
    } finally {
      setIsLoading(false);
    }
  }, [statusFilter, search, page]);

  useEffect(() => {
    loadDeposits();
  }, [loadDeposits]);

  const handleRelease = async () => {
    if (!releaseTarget || isReleasing) return;
    setModalError('');
    setIsReleasing(true);
    try {
      const res = await depositService.releaseSecurityDeposit(releaseTarget.bookingId, {
        approvedDeductionAmount: Number(deductionAmount || 0),
        reason: reason.trim() || undefined,
      });
      setActionMessage(res?.message || `Deposit processed for booking #${releaseTarget.bookingId}.`);
      setReleaseTarget(null);
      loadDeposits();
    } catch (error) {
      setModalError(extractApiErrorMessage(error, 'Unable to process deposit release.'));
    } finally {
      setIsReleasing(false);
    }
  };

  return (
    <DashboardLayout role={ROLES.ADMIN}>
      <PageHeader
        eyebrow="Liability Oversight"
        title="Security Deposit Management"
        subtitle="Audit held deposits, approved major damage deductions, and backend gateway deposit refunds."
        actions={
          <Button variant="outline" size="sm" onClick={loadDeposits}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </Button>
        }
      />

      {errorMessage ? <ErrorMessage title="Load Error" message={errorMessage} className="mb-4" /> : null}
      {actionMessage ? <SuccessMessage title="Processed" message={actionMessage} className="mb-4" /> : null}

      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Select
          placeholder="All Deposit Statuses"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          options={[
            { value: 'HELD', label: 'Held' },
            { value: 'REFUND_PENDING', label: 'Refund Pending' },
            { value: 'PARTIALLY_REFUNDED', label: 'Partially Refunded' },
            { value: 'REFUNDED', label: 'Refunded' },
            { value: 'DEDUCTED', label: 'Deducted' },
          ]}
        />
        <Input
          type="search"
          placeholder="Search booking or customer..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />
      </div>

      {isLoading ? (
        <LoadingSpinner fullPage label="Loading security deposits..." />
      ) : deposits.length === 0 ? (
        <EmptyState icon={ShieldCheck} title="No security deposits found" description="No deposit records matched." />
      ) : (
        <div className="space-y-4">
          <div className="editorial-card overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-background text-text-muted">
                  <th className="px-4 py-3 font-medium">Booking</th>
                  <th className="px-4 py-3 font-medium">Customer</th>
                  <th className="px-4 py-3 font-medium">Deposit</th>
                  <th className="px-4 py-3 font-medium">Deducted</th>
                  <th className="px-4 py-3 font-medium">Refundable</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Updated</th>
                  <th className="px-4 py-3 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {deposits.map((d) => {
                  const canRelease = d.depositStatus === 'HELD';
                  return (
                    <tr key={d.id}>
                      <td className="px-4 py-3 font-medium text-text-dark">
                        {d.bookingNumber || `#${d.bookingId}`}
                      </td>
                      <td className="px-4 py-3 text-text-dark">
                        {d.customer?.fullName || `#${d.customerId}`}
                      </td>
                      <td className="px-4 py-3">{formatCurrencyExact(d.originalAmount)}</td>
                      <td className="px-4 py-3 text-primary">
                        {formatCurrencyExact(d.deductedAmount)}
                      </td>
                      <td className="px-4 py-3 font-medium text-olive">
                        {formatCurrencyExact(d.refundableAmount)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge
                          label={formatEnumLabel(d.depositStatus)}
                          tone={d.depositStatus === 'REFUNDED' ? 'olive' : 'secondary'}
                        />
                      </td>
                      <td className="px-4 py-3 text-text-muted">{formatShopDateTime(d.updatedAt)}</td>
                      <td className="px-4 py-3 text-right">
                        {canRelease ? (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setReleaseTarget(d);
                              setDeductionAmount(String(d.deductedAmount || 0));
                              setModalError('');
                            }}
                          >
                            Authorize Release
                          </Button>
                        ) : (
                          <span className="text-text-muted">Settled</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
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

      <Modal
        isOpen={Boolean(releaseTarget)}
        onClose={() => setReleaseTarget(null)}
        title={`Release Deposit — Booking #${releaseTarget?.bookingId || ''}`}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setReleaseTarget(null)}>
              Cancel
            </Button>
            <Button variant="primary" loading={isReleasing} onClick={handleRelease}>
              Confirm Backend Release
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          {modalError ? <ErrorMessage title="Error" message={modalError} /> : null}
          <Input
            label="Approved Deduction (₹)"
            type="number"
            min="0"
            value={deductionAmount}
            onChange={(e) => setDeductionAmount(e.target.value)}
          />
          <Input label="Settlement Reason" value={reason} onChange={(e) => setReason(e.target.value)} />
        </div>
      </Modal>
    </DashboardLayout>
  );
}
