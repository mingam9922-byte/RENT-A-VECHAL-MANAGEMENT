import { useCallback, useEffect, useState } from 'react';
import { MessageSquareWarning, RefreshCw } from 'lucide-react';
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
import complaintService from '../../services/complaint.service';
import { resolveVehicleImageUrl } from '../../services/vehicle.service';
import { ROLES } from '../../utils/constants';
import {
  formatCurrencyExact,
  formatEnumLabel,
  formatShopDateTime,
} from '../../utils/formatters';
import { extractApiErrorMessage } from '../../utils/validators';

export default function AdminComplaintsPage() {
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [complaints, setComplaints] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [actionMessage, setActionMessage] = useState('');

  // Investigation & Resolution Modal
  const [detail, setDetail] = useState(null);
  const [nextStatus, setNextStatus] = useState('UNDER_REVIEW');
  const [adminResponse, setAdminResponse] = useState('');
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [approvedRefund, setApprovedRefund] = useState('0');
  const [waivePenalty, setWaivePenalty] = useState(false);
  const [modalError, setModalError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const loadComplaints = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const res = await complaintService.listAdminComplaints({
        status: statusFilter || undefined,
        category: categoryFilter || undefined,
        search: search.trim() || undefined,
        page,
        limit: 12,
      });
      const data = res?.data || {};
      setComplaints(data.complaints || []);
      setPagination(data.pagination || { page, limit: 12, total: 0, totalPages: 1 });
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Unable to load complaints.'));
    } finally {
      setIsLoading(false);
    }
  }, [statusFilter, categoryFilter, search, page]);

  useEffect(() => {
    loadComplaints();
  }, [loadComplaints]);

  const openInvestigation = async (c) => {
    setModalError('');
    setNextStatus(c.complaintStatus || 'UNDER_REVIEW');
    setAdminResponse(c.adminResponse || '');
    setResolutionNotes(c.resolutionNotes || '');
    setApprovedRefund(String(c.refundAmount || 0));
    setWaivePenalty(false);
    try {
      const res = await complaintService.getAdminComplaintById(c.id);
      setDetail(res?.data?.complaint || c);
    } catch {
      setDetail(c);
    }
  };

  const handleUpdateStatus = async () => {
    if (!detail) return;
    setModalError('');
    setIsSaving(true);
    try {
      await complaintService.updateAdminComplaintStatus(detail.id, {
        complaintStatus: nextStatus,
        adminResponse: adminResponse.trim() || undefined,
      });
      setActionMessage(`Updated complaint ${detail.complaintNumber} status to ${nextStatus}.`);
      setDetail(null);
      loadComplaints();
    } catch (error) {
      setModalError(extractApiErrorMessage(error, 'Unable to update complaint status.'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleResolveDispute = async () => {
    if (!detail || resolutionNotes.trim().length < 3) {
      setModalError('Resolution notes (at least 3 characters) are required to resolve a dispute.');
      return;
    }
    setModalError('');
    setIsSaving(true);
    try {
      await complaintService.resolveAdminComplaint(detail.id, {
        resolutionNotes: resolutionNotes.trim(),
        adminResponse: adminResponse.trim() || undefined,
        approvedRefundAmount: Number(approvedRefund || 0),
        waiveLatePenalty: waivePenalty,
        finalStatus: 'RESOLVED',
      });
      setActionMessage(`Complaint ${detail.complaintNumber} resolved cleanly.`);
      setDetail(null);
      loadComplaints();
    } catch (error) {
      setModalError(extractApiErrorMessage(error, 'Dispute resolution failed.'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <DashboardLayout role={ROLES.ADMIN}>
      <PageHeader
        eyebrow="Dispute Resolution Desk"
        title="Complaints & Support"
        subtitle="Investigate evidence, damage reports, penalties, and authorize verified complaint resolutions or refunds."
        actions={
          <Button variant="outline" size="sm" onClick={loadComplaints}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </Button>
        }
      />

      {errorMessage ? <ErrorMessage title="Load Error" message={errorMessage} className="mb-4" /> : null}
      {actionMessage ? <SuccessMessage title="Updated" message={actionMessage} className="mb-4" /> : null}

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <Select
          placeholder="All Statuses"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          options={[
            { value: 'OPEN', label: 'Submitted / Open' },
            { value: 'UNDER_REVIEW', label: 'Under Review' },
            { value: 'WAITING_FOR_CUSTOMER', label: 'Waiting for Customer' },
            { value: 'RESOLVED', label: 'Resolved' },
            { value: 'REJECTED', label: 'Rejected' },
            { value: 'CLOSED', label: 'Closed' },
          ]}
        />
        <Select
          placeholder="All Categories"
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value);
            setPage(1);
          }}
          options={[
            { value: 'WRONG_VEHICLE', label: 'Wrong Vehicle' },
            { value: 'VEHICLE_CONDITION', label: 'Vehicle Condition' },
            { value: 'VEHICLE_DAMAGE_DISPUTE', label: 'Damage Dispute' },
            { value: 'SHOPKEEPER_BEHAVIOUR', label: 'Shopkeeper Behaviour' },
            { value: 'PAYMENT_ISSUE', label: 'Payment Issue' },
            { value: 'REFUND_ISSUE', label: 'Refund Issue' },
            { value: 'EXTRA_CHARGE', label: 'Extra Charge' },
            { value: 'OTHER', label: 'Other' },
          ]}
        />
        <Input
          type="search"
          placeholder="Search complaint #, subject, booking..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />
      </div>

      {isLoading ? (
        <LoadingSpinner fullPage label="Loading complaints..." />
      ) : complaints.length === 0 ? (
        <EmptyState icon={MessageSquareWarning} title="No complaints found" description="No complaints match the current filter." />
      ) : (
        <div className="space-y-3">
          {complaints.map((c) => (
            <article key={c.id} className="editorial-card space-y-3 p-5 text-xs">
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border pb-3">
                <div>
                  <p className="font-medium text-text-dark">
                    {c.complaintNumber} &middot; {c.booking?.bookingNumber || `Booking #${c.bookingId}`}
                  </p>
                  <h2 className="mt-0.5 text-base font-medium text-text-dark">{c.subject}</h2>
                  <p className="text-text-muted">
                    Customer: {c.customer?.fullName || `#${c.customerId}`} &middot;{' '}
                    {formatEnumLabel(c.complaintCategory)} &middot; {formatShopDateTime(c.createdAt)}
                  </p>
                </div>
                <StatusBadge
                  label={formatEnumLabel(c.complaintStatus)}
                  tone={c.complaintStatus === 'RESOLVED' ? 'olive' : 'primary'}
                />
              </div>

              <p className="text-text-muted">{c.description}</p>

              <div className="flex justify-end">
                <Button variant="primary" size="sm" onClick={() => openInvestigation(c)}>
                  Investigate &amp; Resolve
                </Button>
              </div>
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
        isOpen={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail ? `${detail.complaintNumber} — ${detail.subject}` : ''}
        size="lg"
      >
        {detail ? (
          <div className="space-y-4 text-xs">
            {modalError ? <ErrorMessage title="Error" message={modalError} /> : null}

            <div className="rounded-sm border border-border bg-background p-3.5">
              <p className="font-medium text-text-dark">Evidence &amp; Case Context</p>
              <p className="mt-1 text-text-muted">{detail.description}</p>
              {Array.isArray(detail.evidenceImages) && detail.evidenceImages.length > 0 ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  {detail.evidenceImages.map((img, i) => (
                    <img
                      key={i}
                      src={resolveVehicleImageUrl(img.imageUrl)}
                      alt={`Complaint evidence ${i + 1}`}
                      className="h-20 w-24 rounded-sm border border-border object-cover"
                    />
                  ))}
                </div>
              ) : null}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Select
                label="Complaint Status"
                placeholder=""
                value={nextStatus}
                onChange={(e) => setNextStatus(e.target.value)}
                options={[
                  { value: 'OPEN', label: 'Open' },
                  { value: 'UNDER_REVIEW', label: 'Under Review' },
                  { value: 'WAITING_FOR_CUSTOMER', label: 'Waiting for Customer' },
                  { value: 'REJECTED', label: 'Rejected' },
                  { value: 'RESOLVED', label: 'Resolved' },
                  { value: 'CLOSED', label: 'Closed' },
                ]}
              />
              <Input
                label="Approved Refund (₹, optional)"
                type="number"
                min="0"
                value={approvedRefund}
                onChange={(e) => setApprovedRefund(e.target.value)}
              />
            </div>

            <Input
              label="Admin Response to Customer"
              value={adminResponse}
              onChange={(e) => setAdminResponse(e.target.value)}
            />
            <Input
              label="Official Resolution Notes (Required to Resolve)"
              value={resolutionNotes}
              onChange={(e) => setResolutionNotes(e.target.value)}
            />

            <label className="flex items-center gap-2 text-text-dark">
              <input
                type="checkbox"
                checked={waivePenalty}
                onChange={(e) => setWaivePenalty(e.target.checked)}
                className="h-4 w-4 accent-primary"
              />
              <span>Waive any pending late penalty on this booking</span>
            </label>

            <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-3">
              <Button variant="outline" size="sm" loading={isSaving} onClick={handleUpdateStatus}>
                Update Status Only
              </Button>
              <Button variant="primary" size="sm" loading={isSaving} onClick={handleResolveDispute}>
                Resolve &amp; Record Decision ({formatCurrencyExact(approvedRefund || 0)})
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </DashboardLayout>
  );
}
