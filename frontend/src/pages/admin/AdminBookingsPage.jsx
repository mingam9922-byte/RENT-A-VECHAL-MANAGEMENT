import { useCallback, useEffect, useState } from 'react';
import { CalendarCheck, RefreshCw } from 'lucide-react';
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
import { BookingStatus } from '../../components/bookings';
import { PaymentStatus } from '../../components/payments';
import adminService from '../../services/admin.service';
import paymentService from '../../services/payment.service';
import bookingService from '../../services/booking.service';
import { ROLES } from '../../utils/constants';
import { formatCurrencyExact, formatShopDateTime } from '../../utils/formatters';
import { extractApiErrorMessage } from '../../utils/validators';

const BOOKING_FILTERS = [
  { value: '', label: 'All Bookings' },
  { value: 'PENDING_PAYMENT', label: 'Pending Payment' },
  { value: 'CONFIRMED', label: 'Confirmed' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

export default function AdminBookingsPage() {
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [bookings, setBookings] = useState([]);
  const [paymentsByBooking, setPaymentsByBooking] = useState({});
  const [pagination, setPagination] = useState({ page: 1, limit: 12, total: 0, totalPages: 1 });
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const loadBookings = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const [bookingsRes, paymentsRes] = await Promise.all([
        adminService.getAdminBookings({
          bookingStatus: statusFilter || undefined,
          search: search.trim() || undefined,
          page,
          limit: 12,
        }),
        paymentService.listAdminPayments({ limit: 100 }).catch(() => null),
      ]);

      const data = bookingsRes?.data || {};
      setBookings(data.bookings || []);
      setPagination(data.pagination || { page, limit: 12, total: 0, totalPages: 1 });

      const map = {};
      (paymentsRes?.data?.payments || []).forEach((p) => {
        if (!map[p.bookingId] || p.paymentStatus === 'SUCCESS') map[p.bookingId] = p;
      });
      setPaymentsByBooking(map);
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Unable to load bookings.'));
    } finally {
      setIsLoading(false);
    }
  }, [statusFilter, search, page]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const openBookingDetail = async (b) => {
    try {
      const res = await bookingService.getBookingById(b.id);
      setSelectedBooking({
        booking: res?.data?.booking || b,
        payment: paymentsByBooking[b.id] || null,
      });
    } catch {
      setSelectedBooking({ booking: b, payment: paymentsByBooking[b.id] || null });
    }
  };

  return (
    <DashboardLayout role={ROLES.ADMIN}>
      <PageHeader
        eyebrow="Platform Reservations"
        title="Booking Management"
        subtitle="Inspect all bookings, payment & GST breakdowns, pickup/return timestamps, and cancellation details."
        actions={
          <Button variant="outline" size="sm" onClick={loadBookings}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </Button>
        }
      />

      <div className="mb-6 space-y-4">
        <div className="flex flex-wrap gap-2">
          {BOOKING_FILTERS.map((f) => (
            <Button
              key={f.label}
              variant={statusFilter === f.value ? 'primary' : 'outline'}
              size="sm"
              onClick={() => {
                setStatusFilter(f.value);
                setPage(1);
              }}
            >
              {f.label}
            </Button>
          ))}
        </div>

        <div className="max-w-sm">
          <Input
            type="search"
            placeholder="Search by Booking Number (BK-...)..."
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
        <LoadingSpinner fullPage label="Loading platform bookings..." />
      ) : bookings.length === 0 ? (
        <EmptyState icon={CalendarCheck} title="No bookings found" description="No bookings matched." />
      ) : (
        <div className="space-y-4">
          <div className="editorial-card overflow-x-auto">
            <table className="w-full min-w-[980px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-background text-text-muted">
                  <th className="px-3.5 py-3 font-medium">Booking</th>
                  <th className="px-3.5 py-3 font-medium">Customer</th>
                  <th className="px-3.5 py-3 font-medium">Vehicle</th>
                  <th className="px-3.5 py-3 font-medium">Pickup &rarr; Return</th>
                  <th className="px-3.5 py-3 font-medium">Rental / GST</th>
                  <th className="px-3.5 py-3 font-medium">Deposit / Total</th>
                  <th className="px-3.5 py-3 font-medium">Payment</th>
                  <th className="px-3.5 py-3 font-medium">Status</th>
                  <th className="px-3.5 py-3 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {bookings.map((b) => {
                  const pay = paymentsByBooking[b.id];
                  return (
                    <tr key={b.id} className="hover:bg-background/60">
                      <td className="px-3.5 py-3 font-medium text-text-dark">
                        #{b.id}
                        <br />
                        <span className="text-[11px] text-text-muted">{b.bookingNumber}</span>
                      </td>
                      <td className="px-3.5 py-3 text-text-dark">
                        {b.customer?.fullName || `#${b.customerId}`}
                      </td>
                      <td className="px-3.5 py-3 text-text-dark">
                        {b.vehicle?.vehicleName || b.vehicle?.model}
                        <br />
                        <span className="text-[11px] text-text-muted">
                          {b.vehicle?.registrationNumber}
                        </span>
                      </td>
                      <td className="px-3.5 py-3 text-text-muted">
                        {formatShopDateTime(b.pickupDateTime)}
                        <br />
                        {formatShopDateTime(b.returnDateTime)}
                      </td>
                      <td className="px-3.5 py-3 text-text-dark">
                        {formatCurrencyExact(pay ? pay.rentalAmount : b.estimatedRentalAmount)}
                        <br />
                        <span className="text-[11px] text-text-muted">
                          GST: {pay ? formatCurrencyExact(pay.gstAmount) : '—'}
                        </span>
                      </td>
                      <td className="px-3.5 py-3 text-text-dark">
                        {formatCurrencyExact(pay ? pay.depositAmount : b.vehicle?.securityDeposit || 0)}
                        <br />
                        <span className="text-[11px] font-medium text-primary">
                          Total: {pay ? formatCurrencyExact(pay.totalAmount) : 'Unpaid'}
                        </span>
                      </td>
                      <td className="px-3.5 py-3">
                        <PaymentStatus status={pay?.paymentStatus || b.paymentStatus} />
                      </td>
                      <td className="px-3.5 py-3">
                        <BookingStatus status={b.bookingStatus} />
                      </td>
                      <td className="px-3.5 py-3 text-right">
                        <Button variant="outline" size="sm" onClick={() => openBookingDetail(b)}>
                          Details
                        </Button>
                      </td>
                    </tr>
                  );
                })}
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
        isOpen={Boolean(selectedBooking)}
        onClose={() => setSelectedBooking(null)}
        title={`Booking Details — ${selectedBooking?.booking?.bookingNumber || ''}`}
      >
        {selectedBooking ? (
          <dl className="space-y-2 text-xs">
            <div className="flex justify-between">
              <dt className="text-text-muted">Customer</dt>
              <dd className="font-medium text-text-dark">
                {selectedBooking.booking.customer?.fullName} (
                {selectedBooking.booking.customer?.email})
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-text-muted">Vehicle</dt>
              <dd className="font-medium text-text-dark">
                {selectedBooking.booking.vehicle?.vehicleName} (
                {selectedBooking.booking.vehicle?.registrationNumber})
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-text-muted">Actual Pickup</dt>
              <dd className="font-medium text-text-dark">
                {formatShopDateTime(selectedBooking.booking.actualPickupDateTime)}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-text-muted">Actual Return</dt>
              <dd className="font-medium text-text-dark">
                {formatShopDateTime(selectedBooking.booking.actualReturnDateTime)}
              </dd>
            </div>
            {selectedBooking.booking.cancellationReason ? (
              <div className="flex justify-between">
                <dt className="text-text-muted">Cancellation Reason</dt>
                <dd className="font-medium text-primary">
                  {selectedBooking.booking.cancellationReason}
                </dd>
              </div>
            ) : null}
          </dl>
        ) : null}
      </Modal>
    </DashboardLayout>
  );
}
