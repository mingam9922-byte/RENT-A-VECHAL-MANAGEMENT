import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CreditCard, Printer, RefreshCw } from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import PageHeader from '../../components/layout/PageHeader';
import {
  Button,
  EmptyState,
  ErrorMessage,
  LoadingSpinner,
  Modal,
  Pagination,
} from '../../components/common';
import { PaymentStatus } from '../../components/payments';
import paymentService from '../../services/payment.service';
import bookingService from '../../services/booking.service';
import { ROLES } from '../../utils/constants';
import {
  formatCurrencyExact,
  formatEnumLabel,
  formatShopDateTime,
} from '../../utils/formatters';
import { extractApiErrorMessage } from '../../utils/validators';

const PAYMENT_STATUS_FILTERS = [
  { value: '', label: 'All Transactions' },
  { value: 'SUCCESS', label: 'Successful' },
  { value: 'FAILED', label: 'Failed' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'REFUNDED', label: 'Refunded' },
  { value: 'PARTIALLY_REFUNDED', label: 'Partially Refunded' },
];

export default function PaymentHistoryPage() {
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [payments, setPayments] = useState([]);
  const [bookingsMap, setBookingsMap] = useState({});
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [selectedPayment, setSelectedPayment] = useState(null);

  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const loadPayments = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const [paymentsRes, bookingsRes] = await Promise.all([
        paymentService.getMyPayments({
          status: statusFilter || undefined,
          page,
          limit: 10,
        }),
        bookingService.getMyBookings({ page: 1, limit: 100 }).catch(() => null),
      ]);

      const data = paymentsRes?.data || {};
      setPayments(data.payments || []);
      setPagination(data.pagination || { page, limit: 10, total: 0, totalPages: 1 });

      const map = {};
      (bookingsRes?.data?.bookings || []).forEach((b) => {
        map[b.id] = b;
      });
      setBookingsMap(map);
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Unable to load payment history.'));
      setPayments([]);
    } finally {
      setIsLoading(false);
    }
  }, [statusFilter, page]);

  useEffect(() => {
    loadPayments();
  }, [loadPayments]);

  const handleOpenReceipt = async (paymentItem) => {
    try {
      const res = await paymentService.getPaymentById(paymentItem.id);
      setSelectedPayment(res?.data?.payment || paymentItem);
    } catch {
      setSelectedPayment(paymentItem);
    }
  };

  return (
    <DashboardLayout role={ROLES.CUSTOMER}>
      <PageHeader
        eyebrow="Financial Records"
        title="Payment History"
        subtitle="Inspect rental charges, GST amounts, combined deposits, and print itemized receipts."
        actions={
          <Button variant="outline" size="sm" onClick={loadPayments} disabled={isLoading}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </Button>
        }
      />

      <div className="mb-6 flex flex-wrap gap-2" role="tablist" aria-label="Payment status filters">
        {PAYMENT_STATUS_FILTERS.map((tab) => (
          <Button
            key={tab.label}
            type="button"
            variant={statusFilter === tab.value ? 'primary' : 'outline'}
            size="sm"
            onClick={() => {
              setStatusFilter(tab.value);
              setPage(1);
            }}
          >
            {tab.label}
          </Button>
        ))}
      </div>

      {errorMessage ? <ErrorMessage title="Load Issue" message={errorMessage} className="mb-6" /> : null}

      {isLoading ? (
        <LoadingSpinner fullPage label="Loading payment transactions..." />
      ) : payments.length === 0 ? (
        <EmptyState
          icon={CreditCard}
          title="No payment transactions found"
          description="No payment records match the selected filter."
        />
      ) : (
        <div className="space-y-4">
          {payments.map((payment) => {
            const linkedBooking = bookingsMap[payment.bookingId] || payment.booking;
            const vehicle = linkedBooking?.vehicle;
            const vehicleLabel = vehicle
              ? vehicle.vehicleName || `${vehicle.brand || ''} ${vehicle.model || ''}`.trim()
              : `Booking #${payment.bookingId}`;

            return (
              <article key={payment.id} className="editorial-card space-y-4 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wider text-text-muted">
                      Payment #{payment.id} &middot; {payment.paymentReference}
                    </p>
                    <h2 className="mt-0.5 text-base font-medium text-text-dark">
                      {vehicleLabel} ({payment.bookingNumber || `Booking #${payment.bookingId}`})
                    </h2>
                  </div>

                  <PaymentStatus status={payment.paymentStatus} />
                </div>

                <dl className="grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-5">
                  <div>
                    <dt className="text-text-muted">Rental Amount</dt>
                    <dd className="mt-0.5 font-medium text-text-dark">
                      {formatCurrencyExact(payment.rentalAmount)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-text-muted">GST ({payment.gstRatePercent}%)</dt>
                    <dd className="mt-0.5 font-medium text-text-dark">
                      {formatCurrencyExact(payment.gstAmount)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-text-muted">Security Deposit</dt>
                    <dd className="mt-0.5 font-medium text-olive">
                      {formatCurrencyExact(payment.depositAmount)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-text-muted">Total Payment</dt>
                    <dd className="mt-0.5 font-medium text-primary">
                      {formatCurrencyExact(payment.totalAmount)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-text-muted">Method &amp; Date</dt>
                    <dd className="mt-0.5 font-medium text-text-dark">
                      {payment.gatewayName} &middot;{' '}
                      {formatShopDateTime(payment.paidAt || payment.createdAt)}
                    </dd>
                  </div>
                </dl>

                <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-3">
                  <Link to={`/customer/bookings/${payment.bookingId}`}>
                    <Button variant="outline" size="sm">
                      View Booking
                    </Button>
                  </Link>
                  <Button variant="secondary" size="sm" onClick={() => handleOpenReceipt(payment)}>
                    View Receipt
                  </Button>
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

      {/* Itemized Receipt Modal */}
      <Modal
        isOpen={Boolean(selectedPayment)}
        onClose={() => setSelectedPayment(null)}
        title={`Payment Receipt — ${selectedPayment?.paymentReference || ''}`}
        description="Official summary from backend transaction records."
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => window.print()}>
              <Printer className="h-4 w-4" aria-hidden="true" />
              Print / Save PDF
            </Button>
            <Button variant="primary" size="sm" onClick={() => setSelectedPayment(null)}>
              Close
            </Button>
          </>
        }
      >
        {selectedPayment ? (
          <div className="space-y-4 text-sm">
            <dl className="space-y-2 rounded-sm border border-border bg-background p-4 text-xs">
              <div className="flex justify-between">
                <dt className="text-text-muted">Transaction ID / Ref</dt>
                <dd className="font-medium text-text-dark">
                  #{selectedPayment.id} ({selectedPayment.paymentReference})
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-text-muted">Booking Reference</dt>
                <dd className="font-medium text-text-dark">
                  {selectedPayment.bookingNumber || `#${selectedPayment.bookingId}`}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-text-muted">Gateway / Status</dt>
                <dd className="font-medium text-text-dark">
                  {selectedPayment.gatewayName} &middot;{' '}
                  {formatEnumLabel(selectedPayment.paymentStatus)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-text-muted">Rental Component</dt>
                <dd className="font-medium text-text-dark">
                  {formatCurrencyExact(selectedPayment.rentalAmount)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-text-muted">GST ({selectedPayment.gstRatePercent}%)</dt>
                <dd className="font-medium text-text-dark">
                  {formatCurrencyExact(selectedPayment.gstAmount)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-text-muted">Refundable Security Deposit</dt>
                <dd className="font-medium text-olive">
                  {formatCurrencyExact(selectedPayment.depositAmount)}
                </dd>
              </div>
              <div className="flex justify-between border-t border-border pt-2 text-sm font-medium">
                <dt className="text-text-dark">Total Paid</dt>
                <dd className="text-primary">{formatCurrencyExact(selectedPayment.totalAmount)}</dd>
              </div>
            </dl>

            <p className="text-[11px] text-text-muted">
              Note: Server-generated PDF download (<code>GET /api/payments/:id/invoice</code>) is
              not implemented on the backend yet; use &ldquo;Print / Save PDF&rdquo; for a clean
              copy of this receipt.
            </p>
          </div>
        ) : null}
      </Modal>
    </DashboardLayout>
  );
}
