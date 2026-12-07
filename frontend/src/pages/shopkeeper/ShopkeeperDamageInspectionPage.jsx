import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, Check, ClipboardCheck, Cpu, RefreshCw, X } from 'lucide-react';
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
import bookingService from '../../services/booking.service';
import { ROLES } from '../../utils/constants';
import { formatCurrencyExact, formatEnumLabel } from '../../utils/formatters';
import { extractApiErrorMessage } from '../../utils/validators';

export default function ShopkeeperDamageInspectionPage() {
  const { bookingId } = useParams();

  const [reports, setReports] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });

  const [bookingContext, setBookingContext] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [actionMessage, setActionMessage] = useState('');

  // Optional AI Assistive Damage Creation / Comparison
  const [inspectionType, setInspectionType] = useState('RETURN');
  const [overallCondition, setOverallCondition] = useState('Needs Review');
  const [damageCategory, setDamageCategory] = useState('BROKEN_MIRROR');
  const [severity, setSeverity] = useState('MAJOR');
  const [damageDesc, setDamageDesc] = useState('');
  const [estimatedCost, setEstimatedCost] = useState('450');
  const [beforeFiles, setBeforeFiles] = useState([]);
  const [afterFiles, setAfterFiles] = useState([]);
  const [previewBeforeUrls, setPreviewBeforeUrls] = useState([]);
  const [previewAfterUrls, setPreviewAfterUrls] = useState([]);
  const [isCreatingFinding, setIsCreatingFinding] = useState(false);

  // Manual Approve / Reject Modal
  const [reviewTarget, setReviewTarget] = useState(null);
  const [decision, setDecision] = useState('REJECT');
  const [approvedDeduction, setApprovedDeduction] = useState('0');
  const [decisionReason, setDecisionReason] = useState('');
  const [decisionError, setDecisionError] = useState('');
  const [isDeciding, setIsDeciding] = useState(false);

  const loadReports = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const [reportsRes, bookingRes] = await Promise.all([
        inspectionService.listDamageReports({
          bookingId: bookingId || undefined,
          status: statusFilter || undefined,
          page,
          limit: 10,
        }),
        bookingId ? bookingService.getBookingById(bookingId).catch(() => null) : null,
      ]);

      const data = reportsRes?.data || {};
      setReports(data.reports || []);
      setPagination(data.pagination || { page, limit: 10, total: 0, totalPages: 1 });
      setBookingContext(bookingRes?.data?.booking || null);
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Unable to load damage inspection reports.'));
    } finally {
      setIsLoading(false);
    }
  }, [bookingId, statusFilter, page]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  useEffect(() => {
    return () => {
      previewBeforeUrls.forEach((u) => URL.revokeObjectURL(u));
      previewAfterUrls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [previewBeforeUrls, previewAfterUrls]);

  const handleBeforeFiles = (e) => {
    const files = Array.from(e.target.files || []);
    setBeforeFiles(files);
    setPreviewBeforeUrls(files.map((f) => URL.createObjectURL(f)));
  };

  const handleAfterFiles = (e) => {
    const files = Array.from(e.target.files || []);
    setAfterFiles(files);
    setPreviewAfterUrls(files.map((f) => URL.createObjectURL(f)));
  };

  const handleRunInspectionAnalysis = async (e) => {
    e.preventDefault();
    if (!bookingId) return;

    setErrorMessage('');
    setActionMessage('');
    setIsCreatingFinding(true);

    try {
      const inspRes = await inspectionService.createInspection({
        bookingId,
        inspectionType,
        overallCondition,
        inspectionNotes: damageDesc.trim() || undefined,
      });
      const inspection = inspRes?.data?.inspection;

      if (inspection?.id && beforeFiles.length > 0) {
        await inspectionService.uploadInspectionImages(inspection.id, {
          imageType: 'BEFORE',
          imageCategory: 'GENERAL',
          files: beforeFiles,
        });
      }
      if (inspection?.id && afterFiles.length > 0) {
        await inspectionService.uploadInspectionImages(inspection.id, {
          imageType: 'AFTER',
          imageCategory: 'GENERAL',
          files: afterFiles,
        });
      }

      if (inspection?.id) {
        await inspectionService.analyzeInspection(inspection.id, {
          simulatedFindings: damageDesc.trim()
            ? [
                {
                  damageCategory,
                  severity,
                  description: damageDesc.trim(),
                  isNewDamage: true,
                  confidence: 0.9,
                },
              ]
            : undefined,
        });
      }

      setActionMessage(
        'Damage inspection & AI-assisted comparison saved. Review reports below before approving any deduction.'
      );
      loadReports();
    } catch (error) {
      setErrorMessage(
        extractApiErrorMessage(error, 'Unable to record/analyze damage inspection.')
      );
    } finally {
      setIsCreatingFinding(false);
    }
  };

  const handleReviewDecision = async () => {
    if (!reviewTarget) return;
    if (decisionReason.trim().length < 3) {
      setDecisionError('Reason (at least 3 characters) is required.');
      return;
    }
    setDecisionError('');
    setIsDeciding(true);

    try {
      await inspectionService.decideDamageReport(reviewTarget.id, {
        decision,
        approvedDeduction: decision === 'APPROVE' ? Number(approvedDeduction || 0) : 0,
        reason: decisionReason.trim(),
      });
      setActionMessage(`Damage report #${reviewTarget.id} marked as ${decision}.`);
      setReviewTarget(null);
      loadReports();
    } catch (error) {
      setDecisionError(extractApiErrorMessage(error, 'Unable to save review decision.'));
    } finally {
      setIsDeciding(false);
    }
  };

  return (
    <DashboardLayout role={ROLES.SHOPKEEPER}>
      <PageHeader
        eyebrow={bookingId ? `Booking #${bookingId}` : 'Damage Review Queue'}
        title="Vehicle Damage Inspection"
        subtitle="Compare before-pickup and after-return photos side by side, log verified major damage, and manually confirm or reject deductions."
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
          <strong>Policy Safeguard:</strong> Minor scratches and ordinary wear must not trigger
          automatic deductions. AI analysis is strictly assistive—only manual shopkeeper approval on
          verified major damage applies a security deposit deduction.
        </p>
      </div>

      {errorMessage ? <ErrorMessage title="Error" message={errorMessage} className="mb-4" /> : null}
      {actionMessage ? <SuccessMessage title="Updated" message={actionMessage} className="mb-4" /> : null}

      {/* Side-by-Side Comparison & New Inspection Form when bookingId is present */}
      {bookingId ? (
        <section className="editorial-card mb-8 space-y-5 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <div>
              <h2 className="font-serif text-lg text-text-dark">
                Before &amp; After Image Comparison
                {bookingContext ? ` — ${bookingContext.bookingNumber}` : ''}
              </h2>
              <p className="text-xs text-text-muted">
                Backend note: no dedicated GET route exists yet to fetch previously uploaded
                BEFORE/AFTER images across reloads; attach photos below to run a fresh comparison.
              </p>
            </div>
            <Link to={`/shopkeeper/returns?bookingId=${bookingId}`}>
              <Button variant="outline" size="sm">
                Return Desk
              </Button>
            </Link>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2 rounded-sm border border-border bg-background p-4">
              <p className="text-xs font-medium text-text-dark">Before Pickup Photos</p>
              <input
                type="file"
                multiple
                accept=".jpg,.jpeg,.png,.webp"
                onChange={handleBeforeFiles}
                className="block w-full text-xs text-text-muted"
              />
              {previewBeforeUrls.length > 0 ? (
                <div className="grid grid-cols-2 gap-2 pt-2">
                  {previewBeforeUrls.map((url, idx) => (
                    <img
                      key={idx}
                      src={url}
                      alt={`Before pickup ${idx + 1}`}
                      className="h-28 w-full rounded-sm border border-border object-cover"
                    />
                  ))}
                </div>
              ) : null}
            </div>

            <div className="space-y-2 rounded-sm border border-border bg-background p-4">
              <p className="text-xs font-medium text-text-dark">After Return Photos</p>
              <input
                type="file"
                multiple
                accept=".jpg,.jpeg,.png,.webp"
                onChange={handleAfterFiles}
                className="block w-full text-xs text-text-muted"
              />
              {previewAfterUrls.length > 0 ? (
                <div className="grid grid-cols-2 gap-2 pt-2">
                  {previewAfterUrls.map((url, idx) => (
                    <img
                      key={idx}
                      src={url}
                      alt={`After return ${idx + 1}`}
                      className="h-28 w-full rounded-sm border border-border object-cover"
                    />
                  ))}
                </div>
              ) : null}
            </div>
          </div>

          <form className="space-y-4 border-t border-border pt-4" onSubmit={handleRunInspectionAnalysis}>
            <div className="grid gap-4 sm:grid-cols-4">
              <Select
                label="Inspection Type"
                placeholder=""
                value={inspectionType}
                onChange={(e) => setInspectionType(e.target.value)}
                options={[
                  { value: 'RETURN', label: 'Return Inspection' },
                  { value: 'PICKUP', label: 'Pickup Inspection' },
                ]}
              />
              <Select
                label="Damage Category"
                placeholder=""
                value={damageCategory}
                onChange={(e) => setDamageCategory(e.target.value)}
                options={[
                  { value: 'BROKEN_MIRROR', label: 'Broken Mirror' },
                  { value: 'BROKEN_LIGHT', label: 'Broken Lights / Glass' },
                  { value: 'BROKEN_ACCESSORY', label: 'Broken Accessories' },
                  { value: 'BODY_DENT', label: 'Major Body Damage' },
                  { value: 'SCRATCH', label: 'Minor Scratch' },
                ]}
              />
              <Select
                label="Severity"
                placeholder=""
                value={severity}
                onChange={(e) => setSeverity(e.target.value)}
                options={[
                  { value: 'MAJOR', label: 'MAJOR' },
                  { value: 'MODERATE', label: 'MODERATE' },
                  { value: 'MINOR', label: 'MINOR' },
                ]}
              />
              <Input
                label="Estimated Cost (₹)"
                type="number"
                value={estimatedCost}
                onChange={(e) => setEstimatedCost(e.target.value)}
              />
            </div>

            <Input
              label="Observed Damage Description"
              placeholder="Right side mirror cracked after trip"
              value={damageDesc}
              onChange={(e) => setDamageDesc(e.target.value)}
            />

            <Button type="submit" variant="secondary" size="sm" loading={isCreatingFinding}>
              <Cpu className="h-4 w-4" aria-hidden="true" />
              Save Inspection &amp; Run Assisted Analysis
            </Button>
          </form>
        </section>
      ) : null}

      {/* Filter Bar for Damage Reports */}
      <div className="mb-4 max-w-xs">
        <Select
          aria-label="Filter damage reports"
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
          ]}
        />
      </div>

      {isLoading ? (
        <LoadingSpinner fullPage label="Loading damage reports..." />
      ) : reports.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title="No damage reports found"
          description="Select an active or returned booking to inspect photos or review pending damage reports."
        />
      ) : (
        <div className="space-y-3">
          {reports.map((report) => {
            const canDecide = !['APPROVED', 'DISPUTED', 'RESOLVED'].includes(report.status);
            return (
              <article key={report.id} className="editorial-card space-y-3 p-5 text-xs">
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border pb-3">
                  <div>
                    <p className="font-medium text-text-dark">
                      Report #{report.id} &middot;{' '}
                      {report.booking?.bookingNumber || `Booking #${report.bookingId}`}
                    </p>
                    <p className="text-text-muted">
                      {report.vehicle?.vehicleName} ({report.vehicle?.registrationNumber}) &middot;{' '}
                      Category: {formatEnumLabel(report.damageCategory)} &middot; Severity:{' '}
                      <strong>{report.severity}</strong>
                    </p>
                  </div>
                  <StatusBadge
                    label={formatEnumLabel(report.status)}
                    tone={
                      report.status === 'APPROVED'
                        ? 'primary'
                        : report.status === 'REJECTED'
                          ? 'olive'
                          : 'secondary'
                    }
                  />
                </div>

                <p className="text-text-dark">{report.description}</p>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex flex-wrap gap-4 text-text-muted">
                    <span>
                      Estimated Repair:{' '}
                      <strong className="text-text-dark">
                        {formatCurrencyExact(report.estimatedRepairCost)}
                      </strong>
                    </span>
                    <span>
                      Approved Deduction:{' '}
                      <strong className="text-primary">
                        {formatCurrencyExact(report.approvedDeduction)}
                      </strong>
                    </span>
                    {report.aiConfidence !== null ? (
                      <span>AI Confidence: {Math.round(report.aiConfidence * 100)}% (Assistive)</span>
                    ) : null}
                  </div>

                  {canDecide ? (
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setReviewTarget(report);
                          setDecision('REJECT');
                          setApprovedDeduction('0');
                          setDecisionReason('Minor wear / pre-existing mark — no deduction');
                          setDecisionError('');
                        }}
                      >
                        <X className="h-3.5 w-3.5 text-olive" aria-hidden="true" />
                        Reject Deduction
                      </Button>
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => {
                          setReviewTarget(report);
                          setDecision('APPROVE');
                          setApprovedDeduction(String(report.estimatedRepairCost || 0));
                          setDecisionReason('Verified major damage after return inspection');
                          setDecisionError('');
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
        title={`${decision === 'APPROVE' ? 'Approve Major Damage Deduction' : 'Reject Damage Deduction'} — Report #${reviewTarget?.id || ''}`}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setReviewTarget(null)}>
              Cancel
            </Button>
            <Button variant="primary" loading={isDeciding} onClick={handleReviewDecision}>
              Confirm {decision}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          {decisionError ? <ErrorMessage title="Error" message={decisionError} /> : null}
          {decision === 'APPROVE' ? (
            <Input
              label="Final Approved Deduction (₹)"
              type="number"
              min="0"
              value={approvedDeduction}
              onChange={(e) => setApprovedDeduction(e.target.value)}
            />
          ) : null}
          <Input
            label="Shopkeeper Inspection Reason"
            value={decisionReason}
            onChange={(e) => setDecisionReason(e.target.value)}
            required
          />
        </div>
      </Modal>
    </DashboardLayout>
  );
}
