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
  SuccessMessage,
} from '../../components/common';
import { BookingStatus } from '../../components/bookings';
import bookingService from '../../services/booking.service';
import depositService from '../../services/deposit.service';
import inspectionService from '../../services/inspection.service';
import { ROLES } from '../../utils/constants';
import { formatCurrencyExact, formatShopDateTime } from '../../utils/formatters';
import { extractApiErrorMessage } from '../../utils/validators';

export default function ShopkeeperDepositsPage() {
  const [bookings, setBookings] = useState([]);
  const [reportsByBooking, setReportsByBooking] = useState({});
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const [releaseTarget, setReleaseTarget] = useState(null);
  const [deductionInput, setDeductionInput] = useState('0');
  const [releaseReason, setReleaseReason] = useState('');
  const [releaseError, setReleaseError] = useState('');
  const [isReleasing, setIsReleasing] = useState(false);

  const loadDepositQueue = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const [completedRes, cancelledRes, reportsRes] = await Promise.all([
        bookingService.getShopkeeperBookings({ bookingStatus: 'COMPLETED', limit: 30 }),
        bookingService.getShopkeeperBookings({ bookingStatus: 'CANCELLED', limit: 20 }),
        inspectionService.listDamageReports({ limit: 50 }).catch(() => null),
      ]);

      const combined = [
        ...(completedRes?.data?.bookings || []),
        ...(cancelledRes?.data?.bookings || []),
      ].filter((b) => b.paymentStatus === 'PAID');

      const map = {};
      (reportsRes?.data?.reports || []).forEach((r) => {
        if (!map[r.bookingId]) map[r.bookingId] = [];
        map[r.bookingId].push(r);
      });

      setBookings(combined);
      setReportsByBooking(map);
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Unable to load deposit queue.'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDepositQueue();
  }, [loadDepositQueue]);

  const openReleaseDialog = (booking) => {
    const reports = reportsByBooking[booking.id] || [];
    const approvedSum = reports
      .filter((r) => r.status === 'APPROVED')
      .reduce((acc, r) => acc + Number(r.approvedDeduction || 0), 0);

    setReleaseTarget(booking);
    setDeductionInput(String(approvedSum));
    setReleaseReason(
      approvedSum > 0
        ? 'Settlement after approved major damage deduction'
        : 'Return cleared — full security deposit refund'
    );
    setReleaseError('');
  };

  const handleReleaseSubmit = async () => {
    if (!releaseTarget || isReleasing) return;
    setReleaseError('');
    setIsReleasing(true);

    try {
      const res = await depositService.releaseSecurityDeposit(releaseTarget.id, {
        approvedDeductionAmount: Number(deductionInput || 0),
        reason: releaseReason.trim() || undefined,
      });
      setSuccessMessage(res?.message || `Deposit release submitted for ${releaseTarget.bookingNumber}.`);
      setReleaseTarget(null);
      loadDepositQueue();
    } catch (error) {
      setReleaseError(
        extractApiErrorMessage(error, 'Backend blocked or already processed this deposit refund.')
      );
    } finally {
      setIsReleasing(false);
    }
  };

  return (
    <DashboardLayout role={ROLES.SHOPKEEPER}>
      <PageHeader
        eyebrow="Refundable Deposit Settlement"
        title="Security Deposit Management"
        subtitle="Release refundable deposits after return clearance or verified major damage deductions. Payments are processed strictly on the backend."
        actions={
          <Button variant="outline" size="sm" onClick={loadDepositQueue}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </Button>
        }
      />

      {errorMessage ? <ErrorMessage title="Load Error" message={errorMessage} className="mb-4" /> : null}
      {successMessage ? <SuccessMessage title="Processed" message={successMessage} className="mb-4" /> : null}

      {isLoading ? (
        <LoadingSpinner fullPage label="Loading deposit queue..." />
      ) : bookings.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title="No settled paid bookings awaiting review"
          description="Paid completed and cancelled bookings appear here for deposit release verification."
        />
      ) : (
        <div className="space-y-3">
          {bookings.map((b) => {
            const reports = reportsByBooking[b.id] || [];
            const approvedDeduction = reports
              .filter((r) => r.status === 'APPROVED')
              .reduce((sum, r) => sum + Number(r.approvedDeduction || 0), 0);

            return (
              <article key={b.id} className="editorial-card space-y-3 p-5 text-xs">
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border pb-3">
                  <div>
                    <p className="font-medium text-text-dark">
                      {b.bookingNumber} &middot; {b.customer?.fullName || `#${b.customerId}`}
                    </p>
                    <p className="text-text-muted">
                      {b.vehicle?.vehicleName} ({b.vehicle?.registrationNumber}) &middot;{' '}
                      {formatShopDateTime(b.updatedAt)}
                    </p>
                  </div>
                  <BookingStatus status={b.bookingStatus} />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-4 text-text-muted">
                    <span>
                      Standard Vehicle Deposit:{' '}
                      <strong className="text-olive">
                        {formatCurrencyExact(b.vehicle?.securityDeposit || 0)}
                      </strong>
                    </span>
                    <span>
                      Approved Damage Deduction:{' '}
                      <strong className="text-primary">
                        {formatCurrencyExact(approvedDeduction)}
                      </strong>
                    </span>
                  </div>

                  <Button variant="primary" size="sm" onClick={() => openReleaseDialog(b)}>
                    Approve &amp; Release Deposit
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal
        isOpen={Boolean(releaseTarget)}
        onClose={() => setReleaseTarget(null)}
        title={`Release Security Deposit — ${releaseTarget?.bookingNumber || ''}`}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setReleaseTarget(null)}>
              Cancel
            </Button>
            <Button variant="primary" loading={isReleasing} onClick={handleReleaseSubmit}>
              Confirm Backend Refund
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          {releaseError ? <ErrorMessage title="Release Blocked" message={releaseError} /> : null}
          <Input
            label="Approved Damage Deduction (₹)"
            type="number"
            min="0"
            value={deductionInput}
            onChange={(e) => setDeductionInput(e.target.value)}
            helperText="Enter 0 for full deposit refund; duplicate refunds are prevented on backend."
          />
          <Input
            label="Settlement Reason"
            value={releaseReason}
            onChange={(e) => setReleaseReason(e.target.value)}
          />
        </div>
      </Modal>
    </DashboardLayout>
  );
}
