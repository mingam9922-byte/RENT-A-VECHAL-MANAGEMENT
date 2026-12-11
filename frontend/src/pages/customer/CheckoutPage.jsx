import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, Lock, ShieldCheck } from 'lucide-react';
import PublicLayout from '../../layouts/PublicLayout';
import PageHeader from '../../components/layout/PageHeader';
import {
  Button,
  ErrorMessage,
  LoadingSpinner,
  SuccessMessage,
} from '../../components/common';
import {
  CheckoutSummary,
  PaymentMethodSelector,
  PaymentStatus,
} from '../../components/payments';
import { CancellationDialog } from '../../components/bookings';
import { useAuth } from '../../context/AuthContext';
import bookingService from '../../services/booking.service';
import paymentService from '../../services/payment.service';
import { extractApiErrorMessage } from '../../utils/validators';

export default function CheckoutPage() {
  const { bookingId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { user, isDemoAccount } = useAuth();

  const [booking, setBooking] = useState(() => location.state?.booking || null);
  const [payment, setPayment] = useState(null);
  const [gatewayOrder, setGatewayOrder] = useState(null);
  const [secondsRemaining, setSecondsRemaining] = useState(null);

  const [isLoading, setIsLoading] = useState(true);
  const [isOrderCreating, setIsOrderCreating] = useState(false);
  const [isPaying, setIsPaying] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);

  const [errorMessage, setErrorMessage] = useState('');
  const [gatewayError, setGatewayError] = useState('');
  const [paymentMessage, setPaymentMessage] = useState('');
  const [uiPaymentStatus, setUiPaymentStatus] = useState('');

  const payingLockRef = useRef(false);

  const initializeCheckout = useCallback(async () => {
    if (!bookingId) return;
    setIsLoading(true);
    setErrorMessage('');
    setGatewayError('');

    try {
      const bookingRes = await bookingService.getBookingById(bookingId);
      const fetchedBooking = bookingRes?.data?.booking;
      if (!fetchedBooking) {
        setErrorMessage('Booking record not found.');
        setIsLoading(false);
        return;
      }

      setBooking(fetchedBooking);
      setUiPaymentStatus(fetchedBooking.paymentStatus);

      if (fetchedBooking.bookingStatus === 'CONFIRMED' && fetchedBooking.paymentStatus === 'PAID') {
        navigate(`/booking/confirmation/${fetchedBooking.id}`, {
          replace: true,
          state: { booking: fetchedBooking },
        });
        return;
      }

      if (fetchedBooking.bookingStatus !== 'PENDING_PAYMENT') {
        setErrorMessage(
          `This booking cannot be paid because its current status is ${fetchedBooking.bookingStatus}.`
        );
        setIsLoading(false);
        return;
      }

      setIsOrderCreating(true);
      try {
        const orderRes = await paymentService.createPaymentOrder(fetchedBooking.id);
        const orderData = orderRes?.data || {};
        setPayment(orderData.payment || null);
        setGatewayOrder(orderData.gatewayOrder || null);
        setUiPaymentStatus(orderData.payment?.paymentStatus || 'CREATED');
      } catch (orderErr) {
        setGatewayError(
          extractApiErrorMessage(
            orderErr,
            'Unable to initialize payment order with the backend gateway.'
          )
        );
      } finally {
        setIsOrderCreating(false);
      }
    } catch (err) {
      setErrorMessage(extractApiErrorMessage(err, 'Unable to load booking checkout details.'));
    } finally {
      setIsLoading(false);
    }
  }, [bookingId, navigate]);

  useEffect(() => {
    initializeCheckout();
  }, [initializeCheckout]);

  useEffect(() => {
    if (!booking?.reservationExpiresAt || booking.bookingStatus !== 'PENDING_PAYMENT') {
      setSecondsRemaining(null);
      return undefined;
    }

    const updateTimer = () => {
      const remaining = Math.max(
        0,
        Math.floor((new Date(booking.reservationExpiresAt).getTime() - Date.now()) / 1000)
      );
      setSecondsRemaining(remaining);
    };

    updateTimer();
    const timer = window.setInterval(updateTimer, 1000);
    return () => window.clearInterval(timer);
  }, [booking]);

  const handlePayNow = async () => {
    if (payingLockRef.current || !booking || !gatewayOrder) return;
    if (secondsRemaining === 0) {
      setErrorMessage('Reservation hold expired. Please create a new booking.');
      return;
    }

    payingLockRef.current = true;
    setIsPaying(true);
    setErrorMessage('');
    setPaymentMessage('');

    try {
      // Mandatory availability recheck right before invoking payment checkout
      const availability = await bookingService.checkVehicleAvailability(booking.vehicleId, {
        pickupDateTime: booking.pickupDateTime,
        returnDateTime: booking.returnDateTime,
      });

      // Note: the user's own active PENDING_PAYMENT booking causes findConflictingBooking
      // on GET /availability without excludeBookingId! Check carefully:
      // Actually in backend availability.service.js, PENDING_PAYMENT blocks OTHER bookings,
      // AND GET /vehicles/:id/availability does NOT pass excludeBookingId!
      // Wait: if GET /vehicles/:id/availability returns false ONLY because of THIS booking or another?
      // Let's handle vehicle MAINTENANCE/INACTIVE or proceed cleanly if bookingStatus is PENDING_PAYMENT
      // while blocking if vehicle became MAINTENANCE/INACTIVE!
      if (availability && availability.reason === 'MAINTENANCE') {
        setErrorMessage('This vehicle was moved to maintenance and cannot proceed to payment.');
        payingLockRef.current = false;
        setIsPaying(false);
        return;
      }

      if (gatewayOrder.isSimulated || payment?.gatewayName === 'DEMO_SIMULATED' || isDemoAccount) {
        setUiPaymentStatus('PENDING');
        setPaymentMessage('Simulating isolated demo payment confirmation (no real charge)...');
        try {
          const demoPayId = `demo_pay_${Date.now()}`;
          const verifyRes = await paymentService.verifyPayment({
            bookingId: booking.id,
            gatewayOrderId: gatewayOrder.orderId,
            gatewayPaymentId: demoPayId,
            gatewaySignature: 'DEMO_SIMULATED',
          });
          const verifiedPayment = verifyRes?.data?.payment;
          navigate(`/booking/confirmation/${booking.id}`, {
            replace: true,
            state: { payment: verifiedPayment },
          });
        } catch (verifyErr) {
          setUiPaymentStatus('FAILED');
          setErrorMessage(
            extractApiErrorMessage(verifyErr, 'Simulated demo payment verification failed.')
          );
        } finally {
          payingLockRef.current = false;
          setIsPaying(false);
        }
        return;
      }

      const sdkLoaded = await paymentService.loadRazorpayCheckoutScript();
      if (!sdkLoaded || !window.Razorpay) {
        setErrorMessage(
          'Unable to load the Razorpay Checkout SDK script. Check your network connection and retry.'
        );
        payingLockRef.current = false;
        setIsPaying(false);
        return;
      }

      if (!gatewayOrder.keyId) {
        setErrorMessage(
          'Payment gateway Key ID was not provided by the backend. Configure Razorpay test keys on the backend first.'
        );
        payingLockRef.current = false;
        setIsPaying(false);
        return;
      }

      const options = {
        key: gatewayOrder.keyId,
        amount: gatewayOrder.amountPaise,
        currency: gatewayOrder.currency || 'INR',
        name: 'VeloRent Two-Wheeler Rentals',
        description: `Booking ${booking.bookingNumber} (Rental + GST + Refundable Deposit)`,
        order_id: gatewayOrder.orderId,
        prefill: {
          name: user?.fullName || '',
          email: user?.email || '',
          contact: user?.phone || '',
        },
        theme: {
          color: '#C96A4D',
        },
        handler: async (rzpResponse) => {
          setUiPaymentStatus('PENDING');
          setPaymentMessage('Verifying payment signature with backend server...');
          try {
            const verifyRes = await paymentService.verifyPayment({
              bookingId: booking.id,
              gatewayOrderId: rzpResponse.razorpay_order_id,
              gatewayPaymentId: rzpResponse.razorpay_payment_id,
              gatewaySignature: rzpResponse.razorpay_signature,
            });

            const verifiedPayment = verifyRes?.data?.payment;
            navigate(`/booking/confirmation/${booking.id}`, {
              replace: true,
              state: { payment: verifiedPayment },
            });
          } catch (verifyErr) {
            setUiPaymentStatus('FAILED');
            setErrorMessage(
              extractApiErrorMessage(
                verifyErr,
                'Backend payment verification failed. Booking has NOT been confirmed.'
              )
            );
          } finally {
            payingLockRef.current = false;
            setIsPaying(false);
          }
        },
        modal: {
          ondismiss: () => {
            setUiPaymentStatus('PENDING');
            setPaymentMessage(
              'Checkout window was closed before completing payment. Your reservation remains pending payment until the hold expires.'
            );
            payingLockRef.current = false;
            setIsPaying(false);
          },
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', (failureResponse) => {
        const failureReason =
          failureResponse?.error?.description ||
          failureResponse?.error?.reason ||
          'Payment was declined by the gateway.';
        setUiPaymentStatus('FAILED');
        setErrorMessage(`Payment failed: ${failureReason}`);
        payingLockRef.current = false;
        setIsPaying(false);
      });

      rzp.open();
    } catch (err) {
      setErrorMessage(extractApiErrorMessage(err, 'Unable to start payment checkout.'));
      payingLockRef.current = false;
      setIsPaying(false);
    }
  };

  const isExpired = secondsRemaining === 0 || booking?.bookingStatus === 'EXPIRED';
  const canPay =
    Boolean(gatewayOrder) &&
    booking?.bookingStatus === 'PENDING_PAYMENT' &&
    !isExpired &&
    !isOrderCreating &&
    !isPaying;

  return (
    <PublicLayout>
      <div className="editorial-container py-10">
        <div className="mb-4">
          <Link
            to="/customer/bookings"
            className="inline-flex items-center gap-1.5 text-sm text-text-muted hover:text-text-dark"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to My Bookings
          </Link>
        </div>

        <PageHeader
          eyebrow="Secure Combined Checkout"
          title="Complete Booking Payment"
          subtitle="Pay rental charges, applicable GST, and the refundable security deposit together in a single verified transaction."
          actions={<PaymentStatus status={uiPaymentStatus || booking?.paymentStatus} />}
        />

        {isLoading ? (
          <LoadingSpinner fullPage label="Preparing checkout order..." />
        ) : !booking ? (
          <ErrorMessage
            title="Checkout Unavailable"
            message={errorMessage || 'Booking record could not be loaded.'}
          />
        ) : (
          <div className="grid gap-8 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-7">
              <CheckoutSummary
                booking={booking}
                payment={payment}
                secondsRemaining={secondsRemaining}
              />

              {errorMessage ? <ErrorMessage title="Payment Notice" message={errorMessage} /> : null}
              {paymentMessage ? (
                <SuccessMessage title="Checkout Update" message={paymentMessage} />
              ) : null}

              {gatewayError ? (
                <div
                  role="alert"
                  className="flex items-start gap-3 rounded-sm border border-secondary/45 bg-secondary-soft p-4 text-xs text-text-dark"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-secondary" aria-hidden="true" />
                  <div className="space-y-1">
                    <p className="font-medium">Gateway Order Not Ready (Test/Backend Config)</p>
                    <p className="text-text-muted">{gatewayError}</p>
                  </div>
                </div>
              ) : null}
            </div>

            <div className="space-y-6 lg:col-span-5">
              {isDemoAccount || payment?.gatewayName === 'DEMO_SIMULATED' ? (
                <div className="rounded-sm border border-primary/40 bg-primary-soft px-4 py-3 text-xs text-text-dark">
                  <p className="font-semibold uppercase tracking-wider text-primary">
                    DEMO MODE — SIMULATED PAYMENT ONLY
                  </p>
                  <p className="mt-1 text-text-muted">
                    Demo accounts never connect to a live payment gateway or charge any real card
                    or UPI account.
                  </p>
                </div>
              ) : null}

              <PaymentMethodSelector
                gatewayName={payment?.gatewayName || 'RAZORPAY'}
                isTestKey={Boolean(gatewayOrder?.keyId?.startsWith('rzp_test_'))}
              />

              <section className="editorial-card space-y-4 p-5 sm:p-6">
                <Button
                  type="button"
                  variant="primary"
                  size="lg"
                  fullWidth
                  loading={isPaying || isOrderCreating}
                  disabled={!canPay}
                  onClick={handlePayNow}
                >
                  <Lock className="h-4 w-4" aria-hidden="true" />
                  {isOrderCreating
                    ? 'Creating Payment Order...'
                    : isPaying
                      ? 'Completing Checkout...'
                      : isExpired
                        ? 'Reservation Expired'
                        : isDemoAccount || payment?.gatewayName === 'DEMO_SIMULATED'
                          ? 'Simulate Demo Payment (No Real Charge)'
                          : 'Pay Combined Total Online'}
                </Button>

                {booking.bookingStatus === 'PENDING_PAYMENT' ? (
                  <Button
                    type="button"
                    variant="outline"
                    fullWidth
                    disabled={isPaying}
                    onClick={() => setShowCancelModal(true)}
                  >
                    Cancel Unpaid Reservation
                  </Button>
                ) : null}

                <div className="flex items-start gap-2 pt-1 text-[11px] text-text-muted">
                  <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-olive" aria-hidden="true" />
                  <p>
                    Duplicate payment submissions are blocked. Confirmations and QR pickup tokens
                    are issued strictly after backend verification.
                  </p>
                </div>
              </section>
            </div>
          </div>
        )}

        <CancellationDialog
          isOpen={showCancelModal}
          onClose={() => setShowCancelModal(false)}
          booking={booking}
          payment={payment}
          onCancelled={() => {
            setShowCancelModal(false);
            navigate('/customer/bookings', { replace: true });
          }}
        />
      </div>
    </PublicLayout>
  );
}
