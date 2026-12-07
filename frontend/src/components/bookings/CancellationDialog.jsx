import { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import bookingService from '../../services/booking.service';
import paymentService from '../../services/payment.service';
import {
  Button,
  ErrorMessage,
  Input,
  Modal,
  SuccessMessage,
} from '../common';
import { formatCurrencyExact } from '../../utils/formatters';
import { extractApiErrorMessage } from '../../utils/validators';

export default function CancellationDialog({
  isOpen,
  onClose,
  booking,
  payment,
  onCancelled,
}) {
  const [reason, setReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [refundResult, setRefundResult] = useState(null);

  if (!booking) return null;

  const isPaid = booking.paymentStatus === 'PAID';
  const baseRentalRefund = payment
    ? Number(payment.rentalAmount)
    : Number(booking.estimatedRentalAmount || 0);
  const gstExcluded = payment ? Number(payment.gstAmount) : null;
  const depositRefund = payment
    ? Number(payment.depositAmount)
    : Number(booking.vehicle?.securityDeposit || 0);

  const handleConfirmCancel = async () => {
    setErrorMessage('');
    setIsSubmitting(true);

    try {
      const cancelResponse = await bookingService.cancelBooking(booking.id, {
        reason: reason.trim() || undefined,
      });
      const updatedBooking = cancelResponse?.data?.booking;

      let refundData = null;
      if (isPaid) {
        try {
          const refundRes = await paymentService.initiateCancellationRefund(booking.id, {
            reason: reason.trim() || 'Customer requested pre-pickup cancellation',
          });
          refundData = refundRes?.data?.refund || refundRes?.data || null;
          setRefundResult(refundData);
        } catch (refundErr) {
          setErrorMessage(
            `Booking was cancelled, but refund initiation returned: ${extractApiErrorMessage(refundErr)}`
          );
          onCancelled?.(updatedBooking, null);
          setIsSubmitting(false);
          return;
        }
      }

      onCancelled?.(updatedBooking, refundData);
      if (!isPaid) {
        onClose?.();
      }
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Unable to cancel booking right now.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={isSubmitting ? undefined : onClose}
      title={`Cancel Booking ${booking.bookingNumber}`}
      description="Review cancellation refund policy before confirming."
      footer={
        refundResult ? (
          <Button variant="primary" onClick={onClose}>
            Done
          </Button>
        ) : (
          <>
            <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
              Keep Booking
            </Button>
            <Button variant="danger" onClick={handleConfirmCancel} loading={isSubmitting}>
              {isSubmitting ? 'Cancelling...' : 'Confirm Cancellation'}
            </Button>
          </>
        )
      }
    >
      <div className="space-y-4">
        {errorMessage ? <ErrorMessage title="Cancellation Notice" message={errorMessage} /> : null}

        {refundResult ? (
          <SuccessMessage
            title="Booking Cancelled & Refund Initiated"
            message={`Refund reference ${refundResult.refundReference || ''} (${refundResult.refundStatus || 'PROCESSING'}) for ${formatCurrencyExact(refundResult.totalRefundAmount || baseRentalRefund + depositRefund)}.`}
          />
        ) : (
          <>
            <div className="space-y-2 rounded-sm border border-border bg-background p-4 text-xs">
              <p className="font-medium text-text-dark">Cancellation Refund Breakdown Preview</p>

              {isPaid ? (
                <dl className="space-y-1.5 pt-1 text-text-muted">
                  <div className="flex justify-between">
                    <dt>Refundable Security Deposit (100%):</dt>
                    <dd className="font-medium text-olive">{formatCurrencyExact(depositRefund)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt>Rental Component (per project policy):</dt>
                    <dd className="font-medium text-text-dark">
                      {formatCurrencyExact(baseRentalRefund)}
                    </dd>
                  </div>
                  {gstExcluded !== null ? (
                    <div className="flex justify-between">
                      <dt>GST Component (excluded per policy):</dt>
                      <dd>{formatCurrencyExact(gstExcluded)}</dd>
                    </div>
                  ) : null}
                </dl>
              ) : (
                <p className="text-text-muted">
                  No completed payment has been settled for this reservation. Cancelling releases the
                  vehicle immediately with zero charges.
                </p>
              )}

              <div className="flex items-start gap-2 border-t border-border pt-2 text-[11px] text-text-muted">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                <p>
                  Actual refund amounts are calculated by the backend under configured project GST
                  &amp; cancellation policy (not a universal tax rule).
                </p>
              </div>
            </div>

            <Input
              label="Reason for Cancellation (Optional)"
              placeholder="Schedule changed"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              disabled={isSubmitting}
            />
          </>
        )}
      </div>
    </Modal>
  );
}
