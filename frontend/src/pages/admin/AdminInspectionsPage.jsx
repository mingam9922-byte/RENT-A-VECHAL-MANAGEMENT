import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Check, ClipboardCheck, RefreshCw, X } from 'lucide-react';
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
import inspectionService from '../../services/inspection.service';
import { ROLES } from '../../utils/constants';
import { formatCurrencyExact, formatEnumLabel } from '../../utils/formatters';
import { extractApiErrorMessage } from '../../utils/validators';

export default function AdminInspectionsPage() {
  const [reports, setReports] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [actionMessage, setActionMessage] = useState('');

  const [reviewTarget, setReviewTarget] = useState(null);
  const [decision, setDecision] = useState('REJECT');
  const [approvedDeduction, setApprovedDeduction] = useState('0');
  const [reason, setReason] = useState('');
  const [modalError, setModalError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const loadReports = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const res = await inspectionService.listDamageReports({
        status: statusFilter || undefined,
        page,
        limit: 12,
      });
      const data = res?.data || {};
      setReports(data.reports || []);
      setPagination(data.pagination || { page, limit: 12, total: 0, totalPages: 1 });
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Unable to load damage reports.'));
    } finally {
      setIsLoading(false);
    }
  }, [statusFilter, page]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const handleDecision = async () => {
    if (!reviewTarget || reason.trim().length < 3) {
      setModalError('Reason (at least 3 characters) is required for the audit log.');
      return;
    }
    setModalError('');
    setIsSaving(true);
    try {
      await inspectionService.decideDamageReport(reviewTarget.id, {
        decision,
        approvedDeduction: decision === 'APPROVE' ? Number(approvedDeduction || 0) : 0,
        reason: reason.trim(),
      });
      setActionMessage(`Damage report #${reviewTarget.id} updated (${decision}) and logged in audit trail.`);
      setReviewTarget(null);
      loadReports();
    } catch (error) {
      setModalError(extractApiErrorMessage(error, 'Unable to save decision.'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <DashboardLayout role={ROLES.ADMIN}>
      <PageHeader
        eyebrow="Damage Governance"
        title="Damage & Inspection Management"
        subtitle="Audit damage findings, review shopkeeper proposals, approve verified major deductions, or reject minor wear claims."
        actions={
          <Button variant="outline" size="sm" onClick={loadReports}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </Button>
        }
      />

      <div className="mb-6 flex items-start gap-2.5 rounded-sm border border-secondary/40 bg-secondary-soft px-4 py-3 text-xs text-text-dark">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-secondary" aria-hidden="true" />
        <p>
          Minor scratches &amp; normal wear must not be auto-deducted. All approvals/rejections are
          recorded in the backend financial audit log. Before/After evidence photos for disputed
          cases can also be viewed in full under <strong>Complaints &amp; Support</strong>.
        </p>
      </div>

      {errorMessage ? <ErrorMessage title="Load Error" message={errorMessage} className="mb-4" /> : null}
      {actionMessage ? <SuccessMessage title="Logged" message={actionMessage} className="mb-4" /> : null}

      <div className="mb-6 max-w-xs">
        <Select
          placeholder="All Damage Reports"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          options={[
            { value: 'PENDING_SHOPKEEPER_REVIEW', label: 'Pending Review' },
            { value: 'DETECTED', label: 'Detected' },
            { value: 'APPROVED', label: 'Approved' },
            { value: 'REJECTED', label: 'Rejected' },
            { value: 'DISPUTED', label: 'Disputed' },
            { value: 'RESOLVED', label: 'Resolved' },
          ]}
        />
      </div>

      {isLoading ? (
        <LoadingSpinner fullPage label="Loading damage reports..." />
      ) : reports.length === 0 ? (
        <EmptyState icon={ClipboardCheck} title="No damage reports found" description="No inspection findings match this filter." />
      ) : (
        <div className="space-y-3">
          {reports.map((r) => {
            const canDecide = !['APPROVED', 'DISPUTED', 'RESOLVED'].includes(r.status);
            return (
              <article key={r.id} className="editorial-card space-y-3 p-5 text-xs">
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border pb-3">
                  <div>
                    <p className="font-medium text-text-dark">
                      Report #{r.id} &middot; {r.booking?.bookingNumber || `Booking #${r.bookingId}`}
                    </p>
                    <p className="text-text-muted">
                      {r.vehicle?.vehicleName} ({r.vehicle?.registrationNumber}) &middot;{' '}
                      {formatEnumLabel(r.damageCategory)} &middot; Severity: <strong>{r.severity}</strong>
                    </p>
                  </div>
                  <StatusBadge label={formatEnumLabel(r.status)} tone={r.status === 'APPROVED' ? 'primary' : 'secondary'} />
                </div>

                <p className="text-text-dark">{r.description}</p>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-4 text-text-muted">
                    <span>
                      Est. Cost:{' '}
                      <strong className="text-text-dark">{formatCurrencyExact(r.estimatedRepairCost)}</strong>
                    </span>
                    <span>
                      Approved Deduction:{' '}
                      <strong className="text-primary">{formatCurrencyExact(r.approvedDeduction)}</strong>
                    </span>
                    {r.aiConfidence !== null ? (
                      <span>AI Score: {Math.round(r.aiConfidence * 100)}% (Assistive)</span>
                    ) : null}
                  </div>

                  {canDecide ? (
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setReviewTarget(r);
                          setDecision('REJECT');
                          setApprovedDeduction('0');
                          setReason('Rejected minor wear');
                          setModalError('');
                        }}
                      >
                        <X className="h-3.5 w-3.5 text-olive" aria-hidden="true" />
                        Reject
                      </Button>
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => {
                          setReviewTarget(r);
                          setDecision('APPROVE');
                          setApprovedDeduction(String(r.estimatedRepairCost || 0));
                          setReason('Verified major damage with inspection evidence');
                          setModalError('');
                        }}
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        Approve Deduction
                      </Button>
                    </div>
                  ) : null}
                </div>
              </article>
            );
          })}

          <Pagination
            currentPage={pagination.page || page}
            totalPages={pagination.totalPages || 1}
            onPageChange={setPage}
          />
        </div>
      )}

      <Modal
        isOpen={Boolean(reviewTarget)}
        onClose={() => setReviewTarget(null)}
        title={`Audit Damage Report #${reviewTarget?.id || ''}`}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setReviewTarget(null)}>
              Cancel
            </Button>
            <Button variant="primary" loading={isSaving} onClick={handleDecision}>
              Confirm {decision}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          {modalError ? <ErrorMessage title="Error" message={modalError} /> : null}
          {decision === 'APPROVE' ? (
            <Input
              label="Approved Deduction (₹)"
              type="number"
              min="0"
              value={approvedDeduction}
              onChange={(e) => setApprovedDeduction(e.target.value)}
            />
          ) : null}
          <Input
            label="Audit Reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            required
          />
        </div>
      </Modal>
    </DashboardLayout>
  );
}
