import { useCallback, useEffect, useState } from 'react';
import { CreditCard, RefreshCw } from 'lucide-react';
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
} from '../../components/common';
import { PaymentStatus } from '../../components/payments';
import paymentService from '../../services/payment.service';
import { ROLES } from '../../utils/constants';
import { formatCurrencyExact, formatShopDateTime } from '../../utils/formatters';
import { extractApiErrorMessage } from '../../utils/validators';

const STATUS_TABS = [
  { value: '', label: 'All' },
  { value: 'SUCCESS', label: 'Success' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'FAILED', label: 'Failed' },
  { value: 'REFUNDED', label: 'Refunded' },
  { value: 'PARTIALLY_REFUNDED', label: 'Partially Refunded' },
];

export default function AdminPaymentsPage() {
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [payments, setPayments] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [selected, setSelected] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const loadPayments = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const res = await paymentService.listAdminPayments({
        status: status || undefined,
        search: search.trim() || undefined,
        page,
        limit: 12,
      });
      const data = res?.data || {};
      setPayments(data.payments || []);
      setPagination(data.pagination || { page, limit: 12, total: 0, totalPages: 1 });
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Unable to load payment records.'));
    } finally {
      setIsLoading(false);
    }
  }, [status, search, page]);

  useEffect(() => {
    loadPayments();
  }, [loadPayments]);

  return (
    <DashboardLayout role={ROLES.ADMIN}>
      <PageHeader
        eyebrow="Financial Ledger"
        title="Payment Management"
        subtitle="Audit combined rental, GST, and security deposit transactions. Sensitive card/gateway secrets are never stored or shown."
        actions={
          <Button variant="outline" size="sm" onClick={loadPayments}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </Button>
        }
      />

      <div className="mb-6 space-y-4">
        <div className="flex flex-wrap gap-2">
          {STATUS_TABS.map((t) => (
            <Button
              key={t.label}
              variant={status === t.value ? 'primary' : 'outline'}
              size="sm"
              onClick={() => {
                setStatus(t.value);
                setPage(1);
              }}
            >
              {t.label}
            </Button>
          ))}
        </div>
        <div className="max-w-sm">
          <Input
            type="search"
            placeholder="Search payment reference or booking..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>
      </div>

      {errorMessage ? <ErrorMessage title="Load Error" message={errorMessage} className="mb-6" /> : null}

      {isLoading ? (
        <LoadingSpinner fullPage label="Loading payment transactions..." />
      ) : payments.length === 0 ? (
        <EmptyState icon={CreditCard} title="No payment records found" description="No transactions match this filter." />
      ) : (
        <div className="space-y-4">
          <div className="editorial-card overflow-x-auto">
            <table className="w-full min-w-[900px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-background text-text-muted">
                  <th className="px-4 py-3 font-medium">Payment Ref</th>
                  <th className="px-4 py-3 font-medium">Booking</th>
                  <th className="px-4 py-3 font-medium">Rental / GST</th>
                  <th className="px-4 py-3 font-medium">Deposit</th>
                  <th className="px-4 py-3 font-medium">Total Paid</th>
                  <th className="px-4 py-3 font-medium">Gateway &amp; Date</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3 font-medium text-text-dark">
                      #{p.id}
                      <br />
                      <span className="text-[11px] text-text-muted">{p.paymentReference}</span>
                    </td>
                    <td className="px-4 py-3 text-text-dark">{p.bookingNumber || `#${p.bookingId}`}</td>
                    <td className="px-4 py-3">
                      {formatCurrencyExact(p.rentalAmount)}
                      <br />
                      <span className="text-[11px] text-text-muted">
                        GST ({p.gstRatePercent}%): {formatCurrencyExact(p.gstAmount)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-olive">{formatCurrencyExact(p.depositAmount)}</td>
                    <td className="px-4 py-3 font-medium text-primary">
                      {formatCurrencyExact(p.totalAmount)}
                    </td>
                    <td className="px-4 py-3 text-text-muted">
                      {p.gatewayName}
                      <br />
                      {formatShopDateTime(p.paidAt || p.createdAt)}
                    </td>
                    <td className="px-4 py-3">
                      <PaymentStatus status={p.paymentStatus} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button variant="outline" size="sm" onClick={() => setSelected(p)}>
                        Details
                      </Button>
                    </td>
                  </tr>
                ))}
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
        isOpen={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={`Payment #${selected?.id || ''} (${selected?.paymentReference || ''})`}
      >
        {selected ? (
          <dl className="space-y-2 text-xs">
            <div className="flex justify-between">
              <dt className="text-text-muted">Gateway Order ID</dt>
              <dd className="font-medium text-text-dark">{selected.gatewayOrderId || '—'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-text-muted">Gateway Payment ID</dt>
              <dd className="font-medium text-text-dark">{selected.gatewayPaymentId || '—'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-text-muted">Currency</dt>
              <dd className="font-medium text-text-dark">{selected.currency}</dd>
            </div>
          </dl>
        ) : null}
      </Modal>
    </DashboardLayout>
  );
}
