import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Clock3,
  CreditCard,
  Fuel,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import PageHeader from '../../components/layout/PageHeader';
import {
  Button,
  ErrorMessage,
  LoadingSpinner,
  ShopLocation,
  StatusBadge,
} from '../../components/common';
import {
  BookingQRCode,
  BookingStatus,
  CancellationDialog,
  ExtensionRequest,
} from '../../components/bookings';
import { PaymentStatus } from '../../components/payments';
import { VehicleImage } from '../../components/vehicles';
import bookingService from '../../services/booking.service';
import paymentService from '../../services/payment.service';
import { ROLES } from '../../utils/constants';
import {
  formatCurrencyExact,
  formatEnumLabel,
  formatRentalUnit,
  formatShopDateTime,
  getVehiclePrimaryImage,
} from '../../utils/formatters';
import { extractApiErrorMessage } from '../../utils/validators';

export default function BookingDetailsPage() {
  const { bookingId } = useParams();

  const [booking, setBooking] = useState(null);
  const [payment, setPayment] = useState(null);
  const [handoverInfo, setHandoverInfo] = useState(null);
  const [returnStatus, setReturnStatus] = useState(null);
  const [latePenaltyInfo, setLatePenaltyInfo] = useState(null);

  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [showExtendModal, setShowExtendModal] = useState(false);

  const loadFullBooking = useCallback(async () => {
    if (!bookingId) return;
    setIsLoading(true);
    setErrorMessage('');

    try {
      const bookingRes = await bookingService.getBookingById(bookingId);
      const fetched = bookingRes?.data?.booking;
      setBooking(fetched);

      const [paymentsRes, handoverRes, returnRes, penaltyRes] = await Promise.all([
        paymentService.getMyPayments({ limit: 50 }).catch(() => null),
        bookingService.getCustomerHandover(bookingId).catch(() => null),
        bookingService.getCustomerReturnStatus(bookingId).catch(() => null),
        bookingService.getCustomerLatePenalty(bookingId).catch(() => null),
      ]);

      const paymentList = paymentsRes?.data?.payments || [];
      const matchingPayment =
        paymentList.find((p) => p.bookingId === Number(bookingId) && p.paymentStatus === 'SUCCESS') ||
        paymentList.find((p) => p.bookingId === Number(bookingId)) ||
        null;

      setPayment(matchingPayment);
      setHandoverInfo(handoverRes?.data || null);
      setReturnStatus(returnRes?.data || null);
      setLatePenaltyInfo(penaltyRes?.data || null);
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Unable to load booking details.'));
      setBooking(null);
    } finally {
      setIsLoading(false);
    }
  }, [bookingId]);

  useEffect(() => {
    loadFullBooking();
  }, [loadFullBooking]);

  const vehicle = booking?.vehicle || {};
  const vehicleTitle =
    vehicle.vehicleName ||
    `${vehicle.brand || ''} ${vehicle.model || ''}`.trim() ||
    (booking ? `Vehicle #${booking.vehicleId}` : 'Booking Details');

  const canPay = booking?.bookingStatus === 'PENDING_PAYMENT';
  const canCancel =
    booking?.bookingStatus === 'PENDING_PAYMENT' || booking?.bookingStatus === 'CONFIRMED';
  const canExtend = booking?.bookingStatus === 'ACTIVE';

  const penaltyRecord = latePenaltyInfo?.latePenalty || null;

  return (
    <DashboardLayout role={ROLES.CUSTOMER}>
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
        eyebrow={booking ? `Booking #${booking.id} · ${booking.bookingNumber}` : 'Booking Details'}
        title={vehicleTitle}
        subtitle="Complete trip overview, payment breakdown, refundable deposit status, late-return rules, and pickup QR code."
        actions={
          booking ? (
            <div className="flex flex-wrap items-center gap-2">
              <BookingStatus status={booking.bookingStatus} />
              <PaymentStatus status={payment?.paymentStatus || booking.paymentStatus} />
            </div>
          ) : null
        }
      />

      {isLoading ? (
        <LoadingSpinner fullPage label="Loading booking record..." />
      ) : errorMessage || !booking ? (
        <ErrorMessage
          title="Unable to View Booking"
          message={errorMessage || 'Booking record not found.'}
        />
      ) : (
        <div className="space-y-8">
          {/* Action Banner */}
          {(canPay || canExtend || canCancel) && (
            <div className="editorial-card flex flex-wrap items-center justify-between gap-3 p-4">
              <p className="text-xs text-text-muted">
                Available actions for booking <strong>{booking.bookingNumber}</strong>:
              </p>

              <div className="flex flex-wrap gap-2">
                {canPay ? (
                  <Link to={`/checkout/${booking.id}`}>
                    <Button variant="primary" size="sm">
                      <CreditCard className="h-4 w-4" aria-hidden="true" />
                      Proceed to Checkout
                    </Button>
                  </Link>
                ) : null}

                {canExtend ? (
                  <Button variant="outline" size="sm" onClick={() => setShowExtendModal(true)}>
                    <Clock3 className="h-4 w-4" aria-hidden="true" />
                    Extend Booking
                  </Button>
                ) : null}

                {canCancel ? (
                  <Button variant="outline" size="sm" onClick={() => setShowCancelModal(true)}>
                    <XCircle className="h-4 w-4 text-primary" aria-hidden="true" />
                    Cancel Booking
                  </Button>
                ) : null}
              </div>
            </div>
          )}

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Left Column: Vehicle, Trip Schedule, Payment & Security Deposit */}
            <div className="space-y-6 lg:col-span-7">
              <section className="editorial-card space-y-5 p-6">
                <div className="grid gap-5 sm:grid-cols-12">
                  <div className="sm:col-span-5">
                    <VehicleImage
                      src={getVehiclePrimaryImage(vehicle)}
                      alt={vehicleTitle}
                      vehicleType={vehicle.vehicleType}
                    />
                  </div>
                  <div className="space-y-2 text-xs sm:col-span-7">
                    <p className="uppercase tracking-wider text-text-muted">
                      {formatEnumLabel(vehicle.vehicleType)} &middot; {vehicle.registrationNumber}
                    </p>
                    <h2 className="font-serif text-xl text-text-dark">{vehicleTitle}</h2>
                    <p className="text-text-muted">
                      Pickup: <strong className="text-text-dark">{formatShopDateTime(booking.pickupDateTime)}</strong>
                    </p>
                    <p className="text-text-muted">
                      Scheduled Return:{' '}
                      <strong className="text-text-dark">{formatShopDateTime(booking.returnDateTime)}</strong>
                    </p>
                    {booking.actualReturnDateTime ? (
                      <p className="text-text-muted">
                        Actual Return:{' '}
                        <strong className="text-text-dark">
                          {formatShopDateTime(booking.actualReturnDateTime)}
                        </strong>
                      </p>
                    ) : null}
                    <p className="text-text-muted">
                      Duration:{' '}
                      <strong className="text-text-dark">
                        {booking.durationUnits} {formatRentalUnit(booking.rentalDuration)}
                        {booking.durationUnits === 1 ? '' : 's'}
                      </strong>
                    </p>
                  </div>
                </div>

                {/* Financial & Security Deposit Summary */}
                <div className="border-t border-border pt-4">
                  <h3 className="mb-3 text-sm font-medium text-text-dark">
                    Payment &amp; Security Deposit Summary
                  </h3>
                  <dl className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <dt className="text-text-muted">Rental Amount</dt>
                      <dd className="font-medium text-text-dark">
                        {formatCurrencyExact(
                          payment ? payment.rentalAmount : booking.estimatedRentalAmount
                        )}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-text-muted">
                        GST{payment ? ` (${payment.gstRatePercent}%)` : ''}
                      </dt>
                      <dd className="font-medium text-text-dark">
                        {payment ? formatCurrencyExact(payment.gstAmount) : 'Pending order'}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-text-muted">Security Deposit</dt>
                      <dd className="font-medium text-olive">
                        {formatCurrencyExact(
                          payment ? payment.depositAmount : vehicle.securityDeposit || 0
                        )}
                      </dd>
                    </div>
                    <div className="flex justify-between border-t border-border pt-2 font-medium">
                      <dt className="text-text-dark">Total Paid / Payable</dt>
                      <dd className="text-primary">
                        {payment ? formatCurrencyExact(payment.totalAmount) : 'Not paid yet'}
                      </dd>
                    </div>
                  </dl>

                  {payment?.securityDeposit ? (
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-sm border border-border bg-background px-3.5 py-2.5 text-xs">
                      <span className="inline-flex items-center gap-1.5 font-medium text-text-dark">
                        <ShieldCheck className="h-4 w-4 text-olive" aria-hidden="true" />
                        Deposit Status: {formatEnumLabel(payment.securityDeposit.depositStatus)}
                      </span>
                      <span className="text-text-muted">
                        Refundable: {formatCurrencyExact(payment.securityDeposit.refundableAmount)}
                        {Number(payment.securityDeposit.deductedAmount) > 0
                          ? ` · Deducted: ${formatCurrencyExact(payment.securityDeposit.deductedAmount)}`
                          : ''}
                      </span>
                    </div>
                  ) : null}
                </div>
              </section>

              {/* Late Return Policy & Recorded Late Penalty */}
              <section className="editorial-card space-y-3 p-5 sm:p-6">
                <div className="flex items-start justify-between gap-2 border-b border-border pb-3">
                  <div>
                    <h3 className="font-serif text-lg text-text-dark">
                      Late Return Policy &amp; Charges
                    </h3>
                    <p className="text-xs text-text-muted">
                      Late fees are calculated strictly by the backend during shop return check-in.
                    </p>
                  </div>
                  {penaltyRecord ? (
                    <StatusBadge label={formatEnumLabel(penaltyRecord.status)} tone="primary" />
                  ) : null}
                </div>

                {penaltyRecord ? (
                  <dl className="grid gap-2 text-xs sm:grid-cols-2">
                    <div className="flex justify-between rounded-sm border border-border bg-background p-3">
                      <dt className="text-text-muted">Late Duration</dt>
                      <dd className="font-medium text-text-dark">
                        {penaltyRecord.lateMinutes} mins ({penaltyRecord.billableLateHours} billable
                        hr{penaltyRecord.billableLateHours === 1 ? '' : 's'})
                      </dd>
                    </div>
                    <div className="flex justify-between rounded-sm border border-border bg-background p-3">
                      <dt className="text-text-muted">Backend Final Penalty</dt>
                      <dd className="font-medium text-primary">
                        {formatCurrencyExact(penaltyRecord.finalPenalty)} (
                        {formatCurrencyExact(penaltyRecord.hourlyRate)}/hr)
                      </dd>
                    </div>
                  </dl>
                ) : (
                  <div className="flex items-start gap-2.5 rounded-sm border border-border bg-background p-3.5 text-xs text-text-muted">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-secondary" aria-hidden="true" />
                    <p>
                      Return the vehicle by{' '}
                      <strong className="text-text-dark">
                        {formatShopDateTime(booking.returnDateTime)}
                      </strong>
                      . Under project policy, overdue returns beyond the shop grace period incur an
                      additional hourly late penalty configured on the backend (handled through the
                      shopkeeper return workflow).
                    </p>
                  </div>
                )}

                {handoverInfo?.handover?.pickupFuelLevel || returnStatus?.fuelAdjustments?.length > 0 ? (
                  <div className="flex items-start gap-2 pt-2 text-xs text-text-muted">
                    <Fuel className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    <p>
                      Fuel level recorded at pickup:{' '}
                      <strong>{handoverInfo?.handover?.pickupFuelLevel || 'N/A'}</strong>
                      {handoverInfo?.handover?.returnFuelLevel
                        ? ` · At return: ${handoverInfo.handover.returnFuelLevel}`
                        : ''}
                    </p>
                  </div>
                ) : null}
              </section>
            </div>

            {/* Right Column: Pickup QR Code & Shop Location */}
            <div className="space-y-6 lg:col-span-5">
              <BookingQRCode
                bookingId={booking.id}
                bookingStatus={booking.bookingStatus}
                paymentStatus={booking.paymentStatus}
              />

              <ShopLocation compact />
            </div>
          </div>
        </div>
      )}

      <CancellationDialog
        isOpen={showCancelModal}
        onClose={() => setShowCancelModal(false)}
        booking={booking}
        payment={payment}
        onCancelled={() => {
          loadFullBooking();
        }}
      />

      <ExtensionRequest
        isOpen={showExtendModal}
        onClose={() => setShowExtendModal(false)}
        booking={booking}
        onExtended={() => {
          loadFullBooking();
        }}
      />
    </DashboardLayout>
  );
}
