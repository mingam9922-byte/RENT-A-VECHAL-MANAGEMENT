import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  KeyRound,
  QrCode,
  RefreshCw,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import PageHeader from '../../components/layout/PageHeader';
import {
  Button,
  EmptyState,
  ErrorMessage,
  Input,
  LoadingSpinner,
  Select,
  StatusBadge,
  SuccessMessage,
} from '../../components/common';
import OtpInputGroup from '../../components/auth/OtpInputGroup';
import bookingService from '../../services/booking.service';
import pickupService from '../../services/pickup.service';
import inspectionService from '../../services/inspection.service';
import { ROLES } from '../../utils/constants';
import { formatShopDateTime } from '../../utils/formatters';
import { extractApiErrorMessage } from '../../utils/validators';

export default function ShopkeeperPickupPage() {
  const { bookingId } = useParams();

  const [confirmedList, setConfirmedList] = useState([]);
  const [booking, setBooking] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [pageError, setPageError] = useState('');

  // Step 1: Identity check
  const [identityChecked, setIdentityChecked] = useState(false);
  const [identityConfirmed, setIdentityConfirmed] = useState(false);
  const [identityLoading, setIdentityLoading] = useState(false);
  const [identityError, setIdentityError] = useState('');

  // Step 2: Pickup OTP
  const [otpSent, setOtpSent] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpError, setOtpError] = useState('');
  const [otpSuccess, setOtpSuccess] = useState('');

  // Step 3: Before-pickup vehicle inspection
  const [overallCondition, setOverallCondition] = useState('Good');
  const [odometerReading, setOdometerReading] = useState('');
  const [existingDamageNotes, setExistingDamageNotes] = useState('');
  const [imageCategory, setImageCategory] = useState('FRONT');
  const [inspectionFiles, setInspectionFiles] = useState([]);
  const [createdInspection, setCreatedInspection] = useState(null);
  const [uploadedCount, setUploadedCount] = useState(0);
  const [inspectionLoading, setInspectionLoading] = useState(false);
  const [inspectionError, setInspectionError] = useState('');
  const [inspectionSuccess, setInspectionSuccess] = useState('');

  // Step 4: Final Handover Confirmation
  const [pickupFuelLevel, setPickupFuelLevel] = useState('HALF');
  const [pickupNotes, setPickupNotes] = useState('');
  const [handoverLoading, setHandoverLoading] = useState(false);
  const [handoverError, setHandoverError] = useState('');
  const [handoverComplete, setHandoverComplete] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setPageError('');

    try {
      if (!bookingId) {
        const res = await bookingService.getShopkeeperBookings({
          bookingStatus: 'CONFIRMED',
          limit: 25,
          sortOrder: 'asc',
        });
        setConfirmedList(res?.data?.bookings || []);
      } else {
        const res = await bookingService.getBookingById(bookingId);
        const fetched = res?.data?.booking;
        setBooking(fetched);
        if (fetched?.bookingStatus === 'ACTIVE') {
          setHandoverComplete(true);
        }
      }
    } catch (error) {
      setPageError(extractApiErrorMessage(error, 'Unable to load pickup details.'));
    } finally {
      setIsLoading(false);
    }
  }, [bookingId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const t = window.setInterval(() => setCooldown((c) => (c <= 1 ? 0 : c - 1)), 1000);
    return () => window.clearInterval(t);
  }, [cooldown]);

  const handleConfirmIdentity = async () => {
    if (!identityChecked) {
      setIdentityError('Confirm that the person present matches the booking customer.');
      return;
    }
    setIdentityError('');
    setIdentityLoading(true);
    try {
      await pickupService.confirmCustomerIdentity(bookingId);
      setIdentityConfirmed(true);
    } catch (error) {
      setIdentityError(
        extractApiErrorMessage(error, 'Ensure booking QR was scanned before identity confirmation.')
      );
    } finally {
      setIdentityLoading(false);
    }
  };

  const handleSendOtp = async () => {
    setOtpError('');
    setOtpSuccess('');
    setOtpLoading(true);
    try {
      const res = await pickupService.sendPickupOtp(bookingId);
      setOtpSent(true);
      setCooldown(60);
      setOtpSuccess(res?.message || 'Pickup OTP sent to customer mobile number.');
    } catch (error) {
      setOtpError(extractApiErrorMessage(error, 'Unable to dispatch pickup OTP.'));
    } finally {
      setOtpLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    if (otpCode.length !== 6) {
      setOtpError('Enter the complete 6-digit pickup OTP.');
      return;
    }
    setOtpError('');
    setOtpSuccess('');
    setOtpLoading(true);
    try {
      const res = await pickupService.verifyPickupOtp({ bookingId, otp: otpCode });
      setOtpVerified(true);
      setOtpSuccess(res?.message || 'Pickup OTP verified.');
    } catch (error) {
      setOtpError(extractApiErrorMessage(error, 'Invalid or expired pickup OTP.'));
    } finally {
      setOtpLoading(false);
    }
  };

  const handleSaveInspection = async (e) => {
    e.preventDefault();
    setInspectionError('');
    setInspectionSuccess('');
    setInspectionLoading(true);

    try {
      let inspectionObj = createdInspection;
      if (!inspectionObj) {
        const notesParts = [];
        if (odometerReading.trim()) notesParts.push(`Odometer: ${odometerReading.trim()}`);
        if (existingDamageNotes.trim()) notesParts.push(`Notes: ${existingDamageNotes.trim()}`);

        const createRes = await inspectionService.createInspection({
          bookingId,
          inspectionType: 'PICKUP',
          overallCondition,
          inspectionNotes: notesParts.join(' | ') || undefined,
        });
        inspectionObj = createRes?.data?.inspection;
        setCreatedInspection(inspectionObj);
      }

      if (inspectionObj?.id && inspectionFiles.length > 0) {
        const uploadRes = await inspectionService.uploadInspectionImages(inspectionObj.id, {
          imageType: 'BEFORE',
          imageCategory,
          files: inspectionFiles,
        });
        const total = uploadRes?.data?.totalUploadedImages || inspectionFiles.length;
        setUploadedCount((prev) => prev + total);
        setInspectionFiles([]);
      }

      setInspectionSuccess(
        `Before-pickup inspection saved${inspectionFiles.length > 0 ? ' with uploaded evidence photos' : ''}.`
      );
    } catch (error) {
      setInspectionError(
        extractApiErrorMessage(error, 'Unable to record before-pickup vehicle inspection.')
      );
    } finally {
      setInspectionLoading(false);
    }
  };

  const handleConfirmHandover = async () => {
    if (handoverComplete || handoverLoading) return;
    setHandoverError('');
    setHandoverLoading(true);

    const combinedNotes = [
      odometerReading.trim() ? `Odometer: ${odometerReading.trim()}` : '',
      existingDamageNotes.trim() ? `Condition: ${existingDamageNotes.trim()}` : '',
      pickupNotes.trim(),
    ]
      .filter(Boolean)
      .join(' | ');

    try {
      await pickupService.approveVehiclePickup(bookingId, {
        pickupFuelLevel,
        pickupNotes: combinedNotes || undefined,
      });
      setHandoverComplete(true);
      loadData();
    } catch (error) {
      setHandoverError(
        extractApiErrorMessage(
          error,
          'Backend requires QR verification, OTP verification, and identity confirmation before releasing this vehicle.'
        )
      );
    } finally {
      setHandoverLoading(false);
    }
  };

  if (!bookingId) {
    return (
      <DashboardLayout role={ROLES.SHOPKEEPER}>
        <PageHeader
          eyebrow="Counter Handover"
          title="Pickup Management"
          subtitle="Select a confirmed booking or scan the customer's QR code to begin pickup verification."
          actions={
            <Link to="/shopkeeper/qr-scanner">
              <Button variant="primary" size="sm">
                <QrCode className="h-4 w-4" aria-hidden="true" />
                Open QR Scanner
              </Button>
            </Link>
          }
        />

        {pageError ? <ErrorMessage title="Load Error" message={pageError} className="mb-4" /> : null}

        {isLoading ? (
          <LoadingSpinner fullPage label="Loading confirmed bookings..." />
        ) : confirmedList.length === 0 ? (
          <EmptyState
            icon={KeyRound}
            title="No confirmed pickups waiting"
            description="Paid bookings in CONFIRMED status appear here ready for QR & OTP handover."
          />
        ) : (
          <div className="space-y-3">
            {confirmedList.map((b) => (
              <article
                key={b.id}
                className="editorial-card flex flex-wrap items-center justify-between gap-3 p-4 text-xs"
              >
                <div>
                  <p className="font-medium text-text-dark">
                    {b.bookingNumber} &middot; {b.customer?.fullName || 'Customer'}
                  </p>
                  <p className="text-text-muted">
                    {b.vehicle?.vehicleName} ({b.vehicle?.registrationNumber}) &middot;{' '}
                    {formatShopDateTime(b.pickupDateTime)}
                  </p>
                </div>
                <Link to={`/shopkeeper/pickup/${b.id}`}>
                  <Button variant="primary" size="sm">
                    Open Pickup Checklist
                  </Button>
                </Link>
              </article>
            ))}
          </div>
        )}
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout role={ROLES.SHOPKEEPER}>
      <div className="mb-4">
        <Link
          to="/shopkeeper/bookings"
          className="inline-flex items-center gap-1.5 text-sm text-text-muted hover:text-text-dark"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Bookings
        </Link>
      </div>

      <PageHeader
        eyebrow={booking ? `Handover Checklist · ${booking.bookingNumber}` : 'Pickup Verification'}
        title="Customer Pickup Verification"
        subtitle="Complete manual identity check, 6-digit pickup OTP, before-pickup condition photos, and confirm vehicle handover."
        actions={
          <Link to="/shopkeeper/qr-scanner">
            <Button variant="outline" size="sm">
              <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
              Scan QR
            </Button>
          </Link>
        }
      />

      {isLoading ? (
        <LoadingSpinner fullPage label="Loading booking checklist..." />
      ) : pageError || !booking ? (
        <ErrorMessage title="Load Failed" message={pageError || 'Booking not found.'} />
      ) : handoverComplete ? (
        <div className="space-y-4">
          <SuccessMessage
            title="Vehicle Handover Confirmed!"
            message={`Booking ${booking.bookingNumber} is now ACTIVE and vehicle ${booking.vehicle?.registrationNumber || ''} is marked RENTED.`}
          />
          <Link to="/shopkeeper/active-rentals">
            <Button variant="primary" size="sm">
              View Active Rentals
            </Button>
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Step 1: Customer Information & Manual Identity Check */}
          <section className="editorial-card space-y-4 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-primary" aria-hidden="true" />
                <h2 className="font-serif text-lg text-text-dark">
                  Step 1: Customer Identity Check
                </h2>
              </div>
              <StatusBadge
                label={identityConfirmed ? 'Identity Confirmed' : 'Pending Check'}
                tone={identityConfirmed ? 'olive' : 'secondary'}
              />
            </div>

            <dl className="grid gap-3 text-xs sm:grid-cols-3">
              <div>
                <dt className="text-text-muted">Customer Name</dt>
                <dd className="mt-0.5 font-medium text-text-dark">
                  {booking.customer?.fullName || `#${booking.customerId}`}
                </dd>
              </div>
              <div>
                <dt className="text-text-muted">Email</dt>
                <dd className="mt-0.5 font-medium text-text-dark">{booking.customer?.email}</dd>
              </div>
              <div>
                <dt className="text-text-muted">Vehicle &amp; Reg No.</dt>
                <dd className="mt-0.5 font-medium text-text-dark">
                  {booking.vehicle?.vehicleName} ({booking.vehicle?.registrationNumber})
                </dd>
              </div>
            </dl>

            <p className="text-[11px] text-text-muted">
              Verify the physical identity card presented matches the booking customer. Full Aadhaar
              and licence numbers are intentionally masked/omitted here.
            </p>

            {identityError ? <ErrorMessage title="Check Required" message={identityError} /> : null}

            <label className="flex cursor-pointer items-center gap-2.5 text-xs text-text-dark">
              <input
                type="checkbox"
                checked={identityChecked}
                disabled={identityConfirmed || identityLoading}
                onChange={(e) => setIdentityChecked(e.target.checked)}
                className="h-4 w-4 rounded-sm border-border accent-primary"
              />
              <span>
                I have manually verified that the person collecting the vehicle matches the booking
                customer.
              </span>
            </label>

            {!identityConfirmed ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                loading={identityLoading}
                onClick={handleConfirmIdentity}
              >
                Confirm Customer Identity
              </Button>
            ) : null}
          </section>

          {/* Step 2: Pickup OTP Verification */}
          <section className="editorial-card space-y-4 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-primary" aria-hidden="true" />
                <h2 className="font-serif text-lg text-text-dark">
                  Step 2: Mobile Pickup OTP Verification
                </h2>
              </div>
              <StatusBadge
                label={otpVerified ? 'OTP Verified' : otpSent ? 'OTP Dispatched' : 'Not Sent'}
                tone={otpVerified ? 'olive' : 'primary'}
              />
            </div>

            {otpError ? <ErrorMessage title="OTP Issue" message={otpError} /> : null}
            {otpSuccess ? <SuccessMessage title="OTP Update" message={otpSuccess} /> : null}

            <div className="flex flex-wrap items-center gap-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={cooldown > 0 || otpLoading || otpVerified}
                loading={otpLoading && !otpSent}
                onClick={handleSendOtp}
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                {cooldown > 0 ? `Resend OTP (${cooldown}s)` : otpSent ? 'Resend Pickup OTP' : 'Send Pickup OTP'}
              </Button>
            </div>

            {!otpVerified ? (
              <form className="max-w-sm space-y-3" onSubmit={handleVerifyOtp}>
                <OtpInputGroup value={otpCode} onChange={setOtpCode} disabled={otpLoading} />
                <Button type="submit" variant="primary" size="sm" loading={otpLoading}>
                  Verify 6-Digit Pickup OTP
                </Button>
              </form>
            ) : null}
          </section>

          {/* Step 3: Before-Pickup Inspection */}
          <section className="editorial-card space-y-4 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <ClipboardCheck className="h-4 w-4 text-secondary" aria-hidden="true" />
                <h2 className="font-serif text-lg text-text-dark">
                  Step 3: Vehicle Condition Before Pickup
                </h2>
              </div>
              <StatusBadge
                label={createdInspection ? `Logged (${uploadedCount} photos)` : 'Optional / Pre-Handover'}
                tone={createdInspection ? 'olive' : 'neutral'}
              />
            </div>

            {inspectionError ? <ErrorMessage title="Inspection Error" message={inspectionError} /> : null}
            {inspectionSuccess ? <SuccessMessage title="Saved" message={inspectionSuccess} /> : null}

            <form className="space-y-4" onSubmit={handleSaveInspection}>
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Overall Condition"
                  value={overallCondition}
                  onChange={(e) => setOverallCondition(e.target.value)}
                  required
                />
                <Input
                  label="Odometer Reading (km)"
                  placeholder="e.g. 14,250 km"
                  value={odometerReading}
                  onChange={(e) => setOdometerReading(e.target.value)}
                />
              </div>

              <Input
                label="Existing Pre-Pickup Notes / Scratches"
                placeholder="No major dents; minor left-mirror scuff noted"
                value={existingDamageNotes}
                onChange={(e) => setExistingDamageNotes(e.target.value)}
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <Select
                  label="Photo Angle Category"
                  placeholder=""
                  value={imageCategory}
                  onChange={(e) => setImageCategory(e.target.value)}
                  options={[
                    { value: 'FRONT', label: 'Front Photo' },
                    { value: 'REAR', label: 'Rear Photo' },
                    { value: 'LEFT', label: 'Left Side Photo' },
                    { value: 'RIGHT', label: 'Right Side Photo' },
                    { value: 'GENERAL', label: 'General / Odometer' },
                  ]}
                />

                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-text-dark">
                    Upload Before-Pickup Photos
                  </label>
                  <input
                    type="file"
                    multiple
                    accept=".jpg,.jpeg,.png,.webp"
                    onChange={(e) => setInspectionFiles(Array.from(e.target.files || []))}
                    className="block w-full text-xs text-text-muted file:mr-3 file:rounded-sm file:border file:border-border file:bg-background file:px-3 file:py-1.5"
                  />
                </div>
              </div>

              <Button type="submit" variant="outline" size="sm" loading={inspectionLoading}>
                Save Pre-Pickup Inspection &amp; Photos
              </Button>
            </form>
          </section>

          {/* Step 4: Final Handover Confirmation */}
          <section className="editorial-card space-y-4 p-5 sm:p-6">
            <div className="flex items-center gap-2 border-b border-border pb-3">
              <ShieldCheck className="h-4 w-4 text-olive" aria-hidden="true" />
              <h2 className="font-serif text-lg text-text-dark">
                Step 4: Confirm Vehicle Handover
              </h2>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Select
                label="Pickup Fuel Level"
                placeholder=""
                required
                value={pickupFuelLevel}
                onChange={(e) => setPickupFuelLevel(e.target.value)}
                options={[
                  { value: 'FULL', label: 'Full Tank' },
                  { value: 'THREE_QUARTERS', label: '3/4 Tank' },
                  { value: 'HALF', label: '1/2 Tank' },
                  { value: 'QUARTER', label: '1/4 Tank' },
                  { value: 'LOW', label: 'Low / Reserve' },
                ]}
              />

              <Input
                label="Final Handover Notes"
                placeholder="Keys, helmet, and RC copy handed over"
                value={pickupNotes}
                onChange={(e) => setPickupNotes(e.target.value)}
              />
            </div>

            {handoverError ? <ErrorMessage title="Handover Blocked" message={handoverError} /> : null}

            <Button
              type="button"
              variant="primary"
              size="lg"
              fullWidth
              loading={handoverLoading}
              onClick={handleConfirmHandover}
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              CONFIRM VEHICLE HANDOVER
            </Button>
          </section>
        </div>
      )}
    </DashboardLayout>
  );
}
