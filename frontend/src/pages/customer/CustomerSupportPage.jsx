import { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { LifeBuoy, MessageSquare, RefreshCw, Send } from 'lucide-react';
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
import bookingService from '../../services/booking.service';
import { ROLES } from '../../utils/constants';
import {
  formatCurrencyExact,
  formatEnumLabel,
  formatShopDateTime,
} from '../../utils/formatters';
import { extractApiErrorMessage } from '../../utils/validators';

const COMPLAINT_CATEGORIES = [
  { value: 'WRONG_VEHICLE', label: 'Wrong vehicle provided' },
  { value: 'VEHICLE_CONDITION', label: 'Vehicle condition issue' },
  { value: 'VEHICLE_DAMAGE_DISPUTE', label: 'Vehicle damage dispute' },
  { value: 'SHOPKEEPER_BEHAVIOUR', label: 'Shopkeeper behaviour' },
  { value: 'PAYMENT_ISSUE', label: 'Payment issue' },
  { value: 'REFUND_ISSUE', label: 'Refund issue' },
  { value: 'EXTRA_CHARGE', label: 'Extra charge / Booking issue' },
  { value: 'OTHER', label: 'Other' },
];

const COMPLAINT_STATUS_FILTER_OPTIONS = [
  { value: '', label: 'All Statuses' },
  { value: 'OPEN', label: 'Submitted / Open' },
  { value: 'UNDER_REVIEW', label: 'Under Review' },
  { value: 'WAITING_FOR_CUSTOMER', label: 'Waiting for Customer' },
  { value: 'RESOLVED', label: 'Resolved' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'CLOSED', label: 'Closed' },
];

const COMPLAINT_STATUS_TONES = {
  OPEN: 'secondary',
  UNDER_REVIEW: 'primary',
  WAITING_FOR_CUSTOMER: 'primary',
  RESOLVED: 'olive',
  REJECTED: 'neutral',
  CLOSED: 'neutral',
};

const MAX_IMAGES = 5;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

export default function CustomerSupportPage() {
  const [bookings, setBookings] = useState([]);
  const [complaints, setComplaints] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });

  const [selectedFiles, setSelectedFiles] = useState([]);
  const [fileError, setFileError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [submitSuccess, setSubmitSuccess] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [isLoadingList, setIsLoadingList] = useState(true);
  const [listError, setListError] = useState('');

  const [activeComplaint, setActiveComplaint] = useState(null);
  const [replyMessage, setReplyMessage] = useState('');
  const [replyError, setReplyError] = useState('');
  const [isReplying, setIsReplying] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    defaultValues: {
      bookingId: '',
      complaintCategory: 'VEHICLE_CONDITION',
      subject: '',
      description: '',
    },
  });

  const loadSupportData = useCallback(async () => {
    setIsLoadingList(true);
    setListError('');
    try {
      const [complaintsRes, bookingsRes] = await Promise.all([
        complaintService.listMyComplaints({
          status: statusFilter || undefined,
          page,
          limit: 8,
        }),
        bookingService.getMyBookings({ page: 1, limit: 100 }).catch(() => null),
      ]);

      const payload = complaintsRes?.data || {};
      setComplaints(payload.complaints || []);
      setPagination(payload.pagination || { page, limit: 8, total: 0, totalPages: 1 });
      setBookings(bookingsRes?.data?.bookings || []);
    } catch (error) {
      setListError(extractApiErrorMessage(error, 'Unable to load complaints list.'));
      setComplaints([]);
    } finally {
      setIsLoadingList(false);
    }
  }, [statusFilter, page]);

  useEffect(() => {
    loadSupportData();
  }, [loadSupportData]);

  const handleFileChange = (event) => {
    setFileError('');
    const files = Array.from(event.target.files || []);
    if (files.length > MAX_IMAGES) {
      setFileError(`You can upload up to ${MAX_IMAGES} supporting images per complaint.`);
      return;
    }

    for (const file of files) {
      if (!ALLOWED_TYPES.includes(file.type)) {
        setFileError('Only JPG, JPEG, PNG, and WEBP image files are accepted.');
        return;
      }
      if (file.size > MAX_IMAGE_BYTES) {
        setFileError(`File "${file.name}" exceeds the 5 MB limit.`);
        return;
      }
    }

    setSelectedFiles(files);
  };

  const onCreateComplaint = async (formData) => {
    if (fileError) return;
    setSubmitError('');
    setSubmitSuccess('');
    setIsSubmitting(true);

    try {
      const response = await complaintService.createComplaint({
        bookingId: formData.bookingId,
        complaintCategory: formData.complaintCategory,
        subject: formData.subject.trim(),
        description: formData.description.trim(),
        files: selectedFiles,
      });

      const created = response?.data?.complaint;
      setSubmitSuccess(
        `Complaint submitted successfully. Tracking ID: ${created?.complaintNumber || `#${created?.id}`}. An administrator will review it shortly.`
      );
      reset({
        bookingId: '',
        complaintCategory: 'VEHICLE_CONDITION',
        subject: '',
        description: '',
      });
      setSelectedFiles([]);
      loadSupportData();
    } catch (error) {
      setSubmitError(extractApiErrorMessage(error, 'Unable to submit complaint.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenComplaintThread = async (complaint) => {
    setReplyError('');
    setReplyMessage('');
    try {
      const res = await complaintService.getComplaintById(complaint.id);
      setActiveComplaint(res?.data?.complaint || complaint);
    } catch {
      setActiveComplaint(complaint);
    }
  };

  const handleSendReply = async (event) => {
    event.preventDefault();
    if (!activeComplaint || replyMessage.trim().length < 2) {
      setReplyError('Please enter at least 2 characters in your reply.');
      return;
    }

    setReplyError('');
    setIsReplying(true);
    try {
      const res = await complaintService.replyToComplaint(activeComplaint.id, {
        message: replyMessage.trim(),
      });
      setActiveComplaint(res?.data?.complaint || activeComplaint);
      setReplyMessage('');
      loadSupportData();
    } catch (error) {
      setReplyError(extractApiErrorMessage(error, 'Unable to send reply.'));
    } finally {
      setIsReplying(false);
    }
  };

  const canReplyToActive =
    activeComplaint &&
    !['RESOLVED', 'REJECTED', 'CLOSED'].includes(activeComplaint.complaintStatus);

  return (
    <DashboardLayout role={ROLES.CUSTOMER}>
      <PageHeader
        eyebrow="Customer Support & Disputes"
        title="Complaints & Support"
        subtitle="File a complaint linked to your booking, upload supporting photos, and track admin review & resolution status."
      />

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Complaint Submission Form */}
        <section className="editorial-card space-y-5 p-6 lg:col-span-5">
          <div className="border-b border-border pb-3">
            <h2 className="font-serif text-xl text-text-dark">Submit a Complaint</h2>
            <p className="mt-1 text-xs text-text-muted">
              Refunds or adjustments require admin verification; complaints do not trigger
              automatic payouts.
            </p>
          </div>

          {submitError ? <ErrorMessage title="Submission Failed" message={submitError} /> : null}
          {submitSuccess ? <SuccessMessage title="Submitted" message={submitSuccess} /> : null}

          <form className="space-y-4" onSubmit={handleSubmit(onCreateComplaint)} noValidate>
            <Select
              label="Related Booking"
              placeholder={bookings.length > 0 ? 'Select a booking' : 'No bookings found'}
              required
              disabled={isSubmitting}
              error={errors.bookingId?.message}
              options={bookings.map((b) => ({
                value: String(b.id),
                label: `${b.bookingNumber} — ${b.vehicle?.vehicleName || b.vehicle?.model || `Vehicle #${b.vehicleId}`}`,
              }))}
              {...register('bookingId', {
                required: 'Please select a related booking',
              })}
            />

            <Select
              label="Complaint Category"
              placeholder=""
              required
              disabled={isSubmitting}
              error={errors.complaintCategory?.message}
              options={COMPLAINT_CATEGORIES}
              {...register('complaintCategory', {
                required: 'Please choose a complaint category',
              })}
            />

            <Input
              label="Subject"
              placeholder="Brief summary of the issue"
              required
              disabled={isSubmitting}
              error={errors.subject?.message}
              {...register('subject', {
                required: 'Subject is required',
                minLength: { value: 3, message: 'Minimum 3 characters required' },
                maxLength: { value: 180, message: 'Maximum 180 characters allowed' },
              })}
            />

            <div className="flex flex-col gap-1.5">
              <label htmlFor="complaint-description" className="text-sm font-medium text-text-dark">
                Description <span className="text-primary">*</span>
              </label>
              <textarea
                id="complaint-description"
                rows={4}
                disabled={isSubmitting}
                placeholder="Describe what happened cleanly with relevant pickup/return details..."
                className="w-full rounded-sm border border-border bg-surface p-3 text-sm text-text-dark placeholder:text-text-muted focus:border-primary focus:outline-none"
                {...register('description', {
                  required: 'Description is required',
                  minLength: { value: 5, message: 'Minimum 5 characters required' },
                  maxLength: { value: 3000, message: 'Maximum 3000 characters allowed' },
                })}
              />
              {errors.description ? (
                <p className="text-xs text-primary">{errors.description.message}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="complaint-images" className="block text-sm font-medium text-text-dark">
                Supporting Images (Optional)
              </label>
              <input
                id="complaint-images"
                type="file"
                multiple
                accept=".jpg,.jpeg,.png,.webp"
                disabled={isSubmitting}
                onChange={handleFileChange}
                className="block w-full text-xs text-text-muted file:mr-3 file:rounded-sm file:border file:border-border file:bg-background file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-text-dark hover:file:bg-warm-grey/40"
              />
              <p className="text-[11px] text-text-muted">
                Up to 5 images (JPG, PNG, WEBP, max 5 MB each).
                {selectedFiles.length > 0 ? ` Selected: ${selectedFiles.length} file(s).` : ''}
              </p>
              {fileError ? <p className="text-xs text-primary">{fileError}</p> : null}
            </div>

            <Button type="submit" variant="primary" fullWidth loading={isSubmitting}>
              {isSubmitting ? 'Submitting Complaint...' : 'Submit Complaint'}
            </Button>
          </form>
        </section>

        {/* Complaint Tracking Section */}
        <section className="space-y-5 lg:col-span-7">
          <div className="editorial-card flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="flex items-center gap-2">
              <LifeBuoy className="h-4 w-4 text-primary" aria-hidden="true" />
              <h2 className="font-serif text-lg text-text-dark">Complaint Tracking</h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="w-44">
                <Select
                  aria-label="Filter complaints by status"
                  placeholder=""
                  value={statusFilter}
                  onChange={(event) => {
                    setStatusFilter(event.target.value);
                    setPage(1);
                  }}
                  options={COMPLAINT_STATUS_FILTER_OPTIONS}
                />
              </div>

              <Button variant="outline" size="sm" onClick={loadSupportData}>
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          </div>

          {listError ? <ErrorMessage title="Load Issue" message={listError} /> : null}

          {isLoadingList ? (
            <LoadingSpinner fullPage label="Loading complaints..." />
          ) : complaints.length === 0 ? (
            <EmptyState
              icon={MessageSquare}
              title="No complaints filed"
              description="Any rental or billing complaints you submit appear here with live admin updates."
            />
          ) : (
            <div className="space-y-3">
              {complaints.map((complaint) => (
                <article key={complaint.id} className="editorial-card space-y-3 p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border pb-3">
                    <div>
                      <p className="text-xs font-medium uppercase tracking-wider text-text-muted">
                        {complaint.complaintNumber} &middot;{' '}
                        {complaint.booking?.bookingNumber || `Booking #${complaint.bookingId}`}
                      </p>
                      <h3 className="mt-0.5 text-base font-medium text-text-dark">
                        {complaint.subject}
                      </h3>
                    </div>

                    <StatusBadge
                      label={formatEnumLabel(complaint.complaintStatus)}
                      tone={COMPLAINT_STATUS_TONES[complaint.complaintStatus] || 'neutral'}
                    />
                  </div>

                  <p className="text-xs leading-relaxed text-text-muted">{complaint.description}</p>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-text-muted">
                    <span>
                      Category: {formatEnumLabel(complaint.complaintCategory)} &middot; Submitted:{' '}
                      {formatShopDateTime(complaint.createdAt)}
                    </span>

                    {complaint.refundAmount > 0 ? (
                      <span className="font-medium text-olive">
                        Approved Refund: {formatCurrencyExact(complaint.refundAmount)}
                      </span>
                    ) : null}
                  </div>

                  {complaint.adminResponse ? (
                    <div className="rounded-sm border border-secondary/35 bg-secondary-soft p-3 text-xs text-text-dark">
                      <p className="font-medium">Admin Response:</p>
                      <p className="mt-0.5 text-text-muted">{complaint.adminResponse}</p>
                    </div>
                  ) : null}

                  <div className="flex justify-end pt-1">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleOpenComplaintThread(complaint)}
                    >
                      View Thread &amp; Resolution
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
        </section>
      </div>

      {/* Complaint Thread Modal */}
      <Modal
        isOpen={Boolean(activeComplaint)}
        onClose={() => setActiveComplaint(null)}
        title={activeComplaint ? `${activeComplaint.complaintNumber} — ${activeComplaint.subject}` : ''}
        description={
          activeComplaint
            ? `Status: ${formatEnumLabel(activeComplaint.complaintStatus)} · Booking: ${activeComplaint.booking?.bookingNumber || `#${activeComplaint.bookingId}`}`
            : ''
        }
        size="lg"
      >
        {activeComplaint ? (
          <div className="space-y-4">
            {activeComplaint.resolutionNotes ? (
              <div className="rounded-sm border border-olive/35 bg-olive-soft p-3 text-xs text-text-dark">
                <p className="font-medium text-olive">Resolution Notes</p>
                <p className="mt-1">{activeComplaint.resolutionNotes}</p>
                {activeComplaint.refundAmount > 0 ? (
                  <p className="mt-1 font-medium">
                    Approved Refund Amount: {formatCurrencyExact(activeComplaint.refundAmount)}
                  </p>
                ) : null}
              </div>
            ) : null}

            <div className="max-h-72 space-y-2.5 overflow-y-auto rounded-sm border border-border bg-background p-3.5">
              {Array.isArray(activeComplaint.messages) && activeComplaint.messages.length > 0 ? (
                activeComplaint.messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`rounded-sm border p-3 text-xs ${
                      msg.senderRole === 'CUSTOMER'
                        ? 'border-border bg-surface'
                        : 'border-secondary/35 bg-secondary-soft'
                    }`}
                  >
                    <div className="flex justify-between text-[11px] text-text-muted">
                      <span className="font-medium text-text-dark">{msg.senderRole}</span>
                      <span>{formatShopDateTime(msg.createdAt)}</span>
                    </div>
                    <p className="mt-1 leading-relaxed text-text-dark">{msg.message}</p>
                  </div>
                ))
              ) : (
                <p className="text-xs text-text-muted">{activeComplaint.description}</p>
              )}
            </div>

            {canReplyToActive ? (
              <form className="space-y-3" onSubmit={handleSendReply}>
                {replyError ? <ErrorMessage title="Reply Error" message={replyError} /> : null}
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={replyMessage}
                    onChange={(event) => setReplyMessage(event.target.value)}
                    placeholder="Write a follow-up message..."
                    disabled={isReplying}
                    className="h-11 flex-1 rounded-sm border border-border bg-surface px-3 text-sm text-text-dark placeholder:text-text-muted focus:border-primary focus:outline-none"
                  />
                  <Button type="submit" variant="primary" loading={isReplying}>
                    <Send className="h-4 w-4" aria-hidden="true" />
                    Reply
                  </Button>
                </div>
              </form>
            ) : (
              <p className="text-xs text-text-muted">
                This complaint is {formatEnumLabel(activeComplaint.complaintStatus)} and no longer
                accepts replies.
              </p>
            )}
          </div>
        ) : null}
      </Modal>
    </DashboardLayout>
  );
}
