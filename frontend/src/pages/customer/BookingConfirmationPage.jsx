import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CreditCard } from 'lucide-react';
import PublicLayout from '../../layouts/PublicLayout';
import PageHeader from '../../components/layout/PageHeader';
import { Button, ErrorMessage, LoadingSpinner } from '../../components/common';
import { BookingConfirmation } from '../../components/bookings';
import bookingService from '../../services/booking.service';
import paymentService from '../../services/payment.service';
import { extractApiErrorMessage } from '../../utils/validators';

export default function BookingConfirmationPage() {
  const { bookingId } = useParams();
  const location = useLocation();

  const [booking, setBooking] = useState(null);
  const [payment, setPayment] = useState(() => location.state?.payment || null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    let isMounted = true;

    async function loadConfirmation() {
      if (!bookingId) return;
      setIsLoading(true);
      setErrorMessage('');

      try {
        const bookingRes = await bookingService.getBookingById(bookingId);
        const fetchedBooking = bookingRes?.data?.booking;
        if (!isMounted) return;
        setBooking(fetchedBooking);

        if (!location.state?.payment) {
          try {
            const myPaymentsRes = await paymentService.getMyPayments({ limit: 50 });
            const payments = myPaymentsRes?.data?.payments || [];
            const matching =
              payments.find(
                (p) => p.bookingId === Number(bookingId) && p.paymentStatus === 'SUCCESS'
              ) || payments.find((p) => p.bookingId === Number(bookingId));
            if (isMounted && matching) {
              setPayment(matching);
            }
          } catch {
            // Non-fatal; booking record itself renders core dates/amounts
          }
        }
      } catch (err) {
        if (isMounted) {
          setErrorMessage(
            extractApiErrorMessage(err, 'Unable to load booking confirmation details.')
          );
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    loadConfirmation();
    return () => {
      isMounted = false;
    };
  }, [bookingId, location.state?.payment]);

  const isUnpaidPending =
    booking?.bookingStatus === 'PENDING_PAYMENT' || booking?.paymentStatus !== 'PAID';

  return (
    <PublicLayout>
      <div className="editorial-container py-10">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/customer/bookings"
            className="inline-flex items-center gap-1.5 text-sm text-text-muted hover:text-text-dark"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to My Bookings
          </Link>
        </div>

        <PageHeader
          eyebrow="Booking Confirmation & Pickup Pass"
          title={
            booking?.bookingStatus === 'CONFIRMED'
              ? 'Booking Confirmed'
              : 'Booking Status & Summary'
          }
          subtitle="Verified booking details, rental breakdown, single pickup location, and unique QR pass."
        />

        {isLoading ? (
          <LoadingSpinner fullPage label="Loading booking confirmation..." />
        ) : errorMessage || !booking ? (
          <ErrorMessage
            title="Confirmation Unavailable"
            message={errorMessage || 'Booking record could not be loaded.'}
          />
        ) : (
          <div className="space-y-6">
            {isUnpaidPending && booking.bookingStatus === 'PENDING_PAYMENT' ? (
              <div
                role="alert"
                className="flex flex-col justify-between gap-4 rounded-sm border border-primary/40 bg-primary-soft p-4 text-sm text-text-dark sm:flex-row sm:items-center"
              >
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  <div>
                    <p className="font-medium">Payment Not Yet Verified</p>
                    <p className="text-xs text-text-muted">
                      This booking is still awaiting backend payment verification. Complete checkout
                      to confirm your booking and unlock your pickup QR code.
                    </p>
                  </div>
                </div>
                <Link to={`/checkout/${booking.id}`}>
                  <Button variant="primary" size="sm">
                    <CreditCard className="h-4 w-4" aria-hidden="true" />
                    Complete Payment
                  </Button>
                </Link>
              </div>
            ) : null}

            <BookingConfirmation booking={booking} payment={payment} />
          </div>
        )}
      </div>
    </PublicLayout>
  );
}
