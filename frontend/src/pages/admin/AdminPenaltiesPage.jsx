import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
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
import settingsService from '../../services/settings.service';
import { ROLES } from '../../utils/constants';
import { formatCurrencyExact, formatEnumLabel, formatShopDateTime } from '../../utils/formatters';
import { extractApiErrorMessage } from '../../utils/validators';

export default function AdminPenaltiesPage() {
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [penalties, setPenalties] = useState([]);
  const [settings, setSettings] = useState(null);
  const [pagination, setPagination] = useState({ page: 1, limit: 12, total: 0, totalPages: 1 });
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [actionMessage, setActionMessage] = useState('');

  const [waiveTarget, setWaiveTarget] = useState(null);
  const [waiveReason, setWaiveReason] = useState('');
  const [modalError, setModalError] = useState('');
  const [isWaiving, setIsWaiving] = useState(false);

  const loadPenalties = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const [penRes, setRes] = await Promise.all([
        adminService.getAdminLatePenalties({ status: statusFilter || undefined, page, limit: 12 }),
        settingsService.getOperationalSettings().catch(() => null),
      ]);
      const data = penRes?.data || {};
      setPenalties(data.penalties || []);
      setPagination(data.pagination || { page, limit: 12, total: 0, totalPages: 1 });
      setSettings(setRes?.data || null);
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Unable to load late return penalties.'));
    } finally {
      setIsLoading(false);
    }
  }, [statusFilter, page]);

  useEffect(() => {
    loadPenalties();
  }, [loadPenalties]);

  const handleConfirmWaive = async () => {
    if (!waiveTarget || waiveReason.trim().length < 3) {
      setModalError('Reason (at least 3 characters) is required to waive a penalty.');
      return;
    }
    setModalError('');
    setIsWaiving(true);
    try {
      await adminService.waiveLatePenalty(waiveTarget.id, { reason: waiveReason.trim() });
      setActionMessage(`Waived late penalty #${waiveTarget.id}.`);
      setWaiveTarget(null);
      loadPenalties();
    } catch (error) {
      setModalError(extractApiErrorMessage(error, 'Unable to waive penalty.'));
    } finally {
      setIsWaiving(false);
    }
  };

  return (
    <DashboardLayout role={ROLES.ADMIN}>
      <PageHeader
        eyebrow="Return Compliance"
        title="Late Penalty Management"
        subtitle="Audit late-return penalties calculated from backend hourly rates & grace period, or waive charges when justified."
        actions={
          <Button variant="outline" size="sm" onClick={loadPenalties}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </Button>
        }
      />

      {settings ? (
        <div className="mb-6 editorial-card flex flex-wrap gap-6 p-4 text-xs">
          <span>
            Configured Hourly Rate:{' '}
            <strong className="text-primary">
              {formatCurrencyExact(settings.hourlyPenaltyRupees)} / hr
            </strong>
          </span>
          <span>
            Grace Period: <strong className="text-text-dark">{settings.graceMinutes} mins</strong>
          </span>
        </div>
      ) : null}

      {errorMessage ? <ErrorMessage title="Load Error" message={errorMessage} className="mb-4" /> : null}
      {actionMessage ? <SuccessMessage title="Updated" message={actionMessage} className="mb-4" /> : null}

      <div className="mb-6 max-w-xs">
        <Select
          placeholder="All Penalty Statuses"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          options={[
            { value: 'PENDING_PAYMENT', label: 'Pending Payment' },
            { value: 'CALCULATED', label: 'Calculated' },
            { value: 'PAID', label: 'Paid' },
            { value: 'WAIVED', label: 'Waived' },
            { value: 'DISPUTED', label: 'Disputed' },
          ]}
        />
      </div>

      {isLoading ? (
        <LoadingSpinner fullPage label="Loading penalties..." />
      ) : penalties.length === 0 ? (
        <EmptyState icon={AlertTriangle} title="No late penalties found" description="No late-return penalty records match." />
      ) : (
        <div className="space-y-3">
          {penalties.map((p) => (
            <article key={p.id} className="editorial-card flex flex-wrap items-center justify-between gap-3 p-5 text-xs">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-text-dark">
                    Penalty #{p.id} &middot; {p.booking?.bookingNumber || `Booking #${p.bookingId}`}
                  </span>
                  <StatusBadge label={formatEnumLabel(p.status)} tone={p.status === 'WAIVED' ? 'olive' : 'primary'} />
                </div>
                <p className="text-text-muted">
                  Customer: {p.customer?.fullName} &middot; Scheduled:{' '}
                  {formatShopDateTime(p.scheduledReturnTime)} &rarr; Actual:{' '}
                  {formatShopDateTime(p.actualReturnTime)}
                </p>
                <p className="text-text-dark">
                  Late by {p.lateMinutes} mins ({p.billableLateHours} billable hrs @{' '}
                  {formatCurrencyExact(p.hourlyRate)}/hr) &rarr; Final:{' '}
                  <strong className="text-primary">{formatCurrencyExact(p.finalPenalty)}</strong>
                </p>
              </div>

              {p.status !== 'WAIVED' && p.status !== 'PAID' ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setWaiveTarget(p);
                    setWaiveReason('');
                    setModalError('');
                  }}
                >
                  Waive Penalty
                </Button>
              ) : null}
            </article>
          ))}

          <Pagination
            currentPage={pagination.page || page}
            totalPages={pagination.totalPages || 1}
            onPageChange={setPage}
          />
        </div>
      )}

      <Modal
        isOpen={Boolean(waiveTarget)}
        onClose={() => setWaiveTarget(null)}
        title={`Waive Late Penalty #${waiveTarget?.id || ''}`}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setWaiveTarget(null)}>
              Cancel
            </Button>
            <Button variant="primary" loading={isWaiving} onClick={handleConfirmWaive}>
              Confirm Waiver
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          {modalError ? <ErrorMessage title="Error" message={modalError} /> : null}
          <Input
            label="Waiver Justification (Logged in Audit)"
            value={waiveReason}
            onChange={(e) => setWaiveReason(e.target.value)}
            required
          />
        </div>
      </Modal>
    </DashboardLayout>
  );
}
