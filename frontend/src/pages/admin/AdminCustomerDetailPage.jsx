import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import PageHeader from '../../components/layout/PageHeader';
import {
  Button,
  ErrorMessage,
  LoadingSpinner,
  StatusBadge,
} from '../../components/common';
import { BookingStatus } from '../../components/bookings';
import adminService from '../../services/admin.service';
import complaintService from '../../services/complaint.service';
import { ROLES } from '../../utils/constants';
import { formatCurrencyExact, formatShopDateTime } from '../../utils/formatters';
import { extractApiErrorMessage } from '../../utils/validators';

export default function AdminCustomerDetailPage() {
  const { customerId } = useParams();
  const location = useLocation();

  const [customerInfo, setCustomerInfo] = useState(() => location.state?.customer || null);
  const [bookings, setBookings] = useState([]);
  const [complaints, setComplaints] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    async function loadCustomerActivity() {
      setIsLoading(true);
      setErrorMessage('');
      try {
        const [bookingsRes, complaintsRes] = await Promise.all([
          adminService.getAdminBookings({ customerId: Number(customerId), limit: 50 }),
          complaintService.listAdminComplaints({ limit: 50 }).catch(() => null),
        ]);

        const list = bookingsRes?.data?.bookings || [];
        setBookings(list);

        if (!customerInfo && list[0]?.customer) {
          setCustomerInfo(list[0].customer);
        }

        const matchedComplaints = (complaintsRes?.data?.complaints || []).filter(
          (c) => c.customerId === Number(customerId)
        );
        setComplaints(matchedComplaints);
      } catch (error) {
        setErrorMessage(extractApiErrorMessage(error, 'Unable to load customer activity.'));
      } finally {
        setIsLoading(false);
      }
    }

    loadCustomerActivity();
  }, [customerId, customerInfo]);

  return (
    <DashboardLayout role={ROLES.ADMIN}>
      <div className="mb-4">
        <Link
          to="/admin/customers"
          className="inline-flex items-center gap-1.5 text-sm text-text-muted hover:text-text-dark"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Customer Management
        </Link>
      </div>

      <PageHeader
        eyebrow={`Customer #${customerId}`}
        title={customerInfo?.fullName || `Customer #${customerId}`}
        subtitle={customerInfo?.email || 'Authorized customer history overview'}
        actions={
          <div className="flex gap-2">
            <Link to="/admin/payments">
              <Button variant="outline" size="sm">
                Payment History
              </Button>
            </Link>
            <Link to="/admin/complaints">
              <Button variant="outline" size="sm">
                All Complaints
              </Button>
            </Link>
          </div>
        }
      />

      {errorMessage ? <ErrorMessage title="Load Error" message={errorMessage} className="mb-6" /> : null}

      {isLoading ? (
        <LoadingSpinner fullPage label="Loading customer history..." />
      ) : (
        <div className="space-y-6">
          {customerInfo ? (
            <section className="editorial-card grid gap-4 p-5 text-xs sm:grid-cols-4">
              <div>
                <p className="text-text-muted">Full Name</p>
                <p className="mt-1 font-medium text-text-dark">{customerInfo.fullName}</p>
              </div>
              <div>
                <p className="text-text-muted">Email</p>
                <p className="mt-1 font-medium text-text-dark">{customerInfo.email}</p>
              </div>
              <div>
                <p className="text-text-muted">Phone</p>
                <p className="mt-1 font-medium text-text-dark">{customerInfo.phone || 'Not returned'}</p>
              </div>
              <div>
                <p className="text-text-muted">Account Status</p>
                <div className="mt-1">
                  <StatusBadge
                    label={customerInfo.isActive === false ? 'Suspended' : 'Active'}
                    tone={customerInfo.isActive === false ? 'primary' : 'olive'}
                  />
                </div>
              </div>
            </section>
          ) : null}

          <div className="grid gap-6 lg:grid-cols-2">
            <section className="editorial-card space-y-3 p-5">
              <h2 className="font-serif text-lg text-text-dark">
                Booking History ({bookings.length})
              </h2>
              {bookings.length === 0 ? (
                <p className="text-xs text-text-muted">No bookings found for this customer.</p>
              ) : (
                <div className="space-y-2.5 text-xs">
                  {bookings.map((b) => (
                    <div
                      key={b.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-border bg-background p-3"
                    >
                      <div>
                        <p className="font-medium text-text-dark">
                          {b.bookingNumber} &middot; {b.vehicle?.vehicleName}
                        </p>
                        <p className="text-text-muted">
                          {formatShopDateTime(b.pickupDateTime)} &middot; Base:{' '}
                          {formatCurrencyExact(b.estimatedRentalAmount)}
                        </p>
                      </div>
                      <BookingStatus status={b.bookingStatus} />
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="editorial-card space-y-3 p-5">
              <h2 className="font-serif text-lg text-text-dark">
                Customer Complaints ({complaints.length})
              </h2>
              {complaints.length === 0 ? (
                <p className="text-xs text-text-muted">No complaints submitted by this customer.</p>
              ) : (
                <div className="space-y-2.5 text-xs">
                  {complaints.map((c) => (
                    <div key={c.id} className="rounded-sm border border-border bg-background p-3">
                      <div className="flex justify-between">
                        <span className="font-medium text-text-dark">{c.complaintNumber}</span>
                        <StatusBadge label={c.complaintStatus} tone="secondary" />
                      </div>
                      <p className="mt-1 text-text-muted">{c.subject}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
