import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw, ShieldCheck } from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import PageHeader from '../../components/layout/PageHeader';
import {
  Button,
  EmptyState,
  ErrorMessage,
  LoadingSpinner,
  StatusBadge,
} from '../../components/common';
import paymentService from '../../services/payment.service';
import bookingService from '../../services/booking.service';
import { ROLES } from '../../utils/constants';
import {
  formatCurrencyExact,
  formatEnumLabel,
  formatShopDateTime,
} from '../../utils/formatters';
import { extractApiErrorMessage } from '../../utils/validators';

const DEPOSIT_TONE = {
  HELD: 'secondary',
  REFUND_PENDING: 'primary',
  PARTIALLY_REFUNDED: 'secondary',
  REFUNDED: 'olive',
  DEDUCTED: 'primary',
};

export default function SecurityDepositPage() {
  const [depositItems, setDepositItems] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const loadDeposits = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const [paymentsRes, bookingsRes] = await Promise.all([
        paymentService.getMyPayments({ page: 1, limit: 100 }),
        bookingService.getMyBookings({ page: 1, limit: 100 }).catch(() => null),
      ]);

      const bookingsMap = {};
      (bookingsRes?.data?.bookings || []).forEach((b) => {
        bookingsMap[b.id] = b;
      });

      const items = (paymentsRes?.data?.payments || [])
        .filter((p) => p.securityDeposit)
        .map((p) => ({
          payment: p,
          deposit: p.securityDeposit,
          refunds: Array.isArray(p.refunds) ? p.refunds : [],
          booking: bookingsMap[p.bookingId] || p.booking || null,
        }));

      setDepositItems(items);
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Unable to load security deposit records.'));
      setDepositItems([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDeposits();
  }, [loadDeposits]);

  return (
    <DashboardLayout role={ROLES.CUSTOMER}>
      <PageHeader
        eyebrow="Refundable Deposit Tracking"
        title="Security Deposits"
        subtitle="Track security deposits held for active bookings, return deductions, and backend-processed refund statuses."
        actions={
          <Button variant="outline" size="sm" onClick={loadDeposits} disabled={isLoading}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </Button>
        }
      />

      <section className="editorial-card mb-6 space-y-2 p-5 text-xs text-text-muted">
        <div className="flex items-center gap-2 text-sm font-medium text-text-dark">
          <ShieldCheck className="h-4 w-4 text-olive" aria-hidden="true" />
          <span>Security Deposit Release Policy</span>
        </div>
        <p>
          &bull; <strong>Cancelled Before Pickup:</strong> 100% of the refundable security deposit is
          eligible for refund upon backend cancellation processing.
        </p>
        <p>
          &bull; <strong>Completed Rental:</strong> The shopkeeper inspects the returned vehicle and
          submits return approval. When no verified damage deductions apply, 100% of the deposit is
          released automatically by the backend; otherwise verified deductions are subtracted first.
        </p>
      </section>

      {errorMessage ? <ErrorMessage title="Load Error" message={errorMessage} className="mb-6" /> : null}

      {isLoading ? (
        <LoadingSpinner fullPage label="Loading security deposits..." />
      ) : depositItems.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title="No security deposit records yet"
          description="Security deposits held during confirmed booking checkouts appear here with live refund status."
        />
      ) : (
        <div className="space-y-4">
          {depositItems.map(({ payment, deposit, refunds, booking }) => {
            const vehicle = booking?.vehicle || null;
            const vehicleTitle = vehicle
              ? vehicle.vehicleName || `${vehicle.brand || ''} ${vehicle.model || ''}`.trim()
              : `Booking #${payment.bookingId}`;

            const latestRefund = refunds[0] || null;
            const depositStatus = deposit.depositStatus;

            return (
              <article key={deposit.id} className="editorial-card space-y-4 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wider text-text-muted">
                      Booking #{payment.bookingId} &middot; {payment.bookingNumber}
                    </p>
                    <h2 className="mt-0.5 text-base font-medium text-text-dark">{vehicleTitle}</h2>
                  </div>

                  <StatusBadge
                    label={formatEnumLabel(depositStatus)}
                    tone={DEPOSIT_TONE[depositStatus] || 'neutral'}
                  />
                </div>

                <dl className="grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-sm border border-border bg-background p-3">
                    <dt className="text-text-muted">Original Deposit</dt>
                    <dd className="mt-1 text-sm font-medium text-text-dark">
                      {formatCurrencyExact(deposit.originalAmount)}
                    </dd>
                  </div>
                  <div className="rounded-sm border border-border bg-background p-3">
                    <dt className="text-text-muted">Approved Deduction</dt>
                    <dd className="mt-1 text-sm font-medium text-primary">
                      {formatCurrencyExact(deposit.deductedAmount || 0)}
                    </dd>
                  </div>
                  <div className="rounded-sm border border-border bg-background p-3">
                    <dt className="text-text-muted">Refundable Amount</dt>
                    <dd className="mt-1 text-sm font-medium text-olive">
                      {formatCurrencyExact(deposit.refundableAmount || 0)}
                    </dd>
                  </div>
                  <div className="rounded-sm border border-border bg-background p-3">
                    <dt className="text-text-muted">Refund Status</dt>
                    <dd className="mt-1 text-sm font-medium text-text-dark">
                      {latestRefund
                        ? formatEnumLabel(latestRefund.refundStatus)
                        : depositStatus === 'HELD'
                          ? 'Held During Trip'
                          : formatEnumLabel(depositStatus)}
                    </dd>
                  </div>
                </dl>

                <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-text-muted">
                  <div>
                    {latestRefund?.refundReference ? (
                      <span>
                        Refund Reference:{' '}
                        <strong className="text-text-dark">{latestRefund.refundReference}</strong>
                      </span>
                    ) : deposit.releasedAt ? (
                      <span>Released at: {formatShopDateTime(deposit.releasedAt)}</span>
                    ) : (
                      <span>Deposit release is governed strictly by backend return approval.</span>
                    )}
                  </div>

                  <Link to={`/customer/bookings/${payment.bookingId}`}>
                    <Button variant="outline" size="sm">
                      View Booking Details
                    </Button>
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </DashboardLayout>
  );
}
