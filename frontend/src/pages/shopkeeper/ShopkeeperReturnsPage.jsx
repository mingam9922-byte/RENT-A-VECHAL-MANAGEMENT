import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, ClipboardCheck, RotateCcw } from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import PageHeader from '../../components/layout/PageHeader';
import {
  Button,
  EmptyState,
  ErrorMessage,
  Input,
  LoadingSpinner,
  Select,
  SuccessMessage,
} from '../../components/common';
import bookingService from '../../services/booking.service';
import returnService from '../../services/return.service';
import inspectionService from '../../services/inspection.service';
import { ROLES } from '../../utils/constants';
import { formatShopDateTime } from '../../utils/formatters';
import { extractApiErrorMessage } from '../../utils/validators';

export default function ShopkeeperReturnsPage() {
  const [searchParams] = useSearchParams();
  const initialBookingId = searchParams.get('bookingId') || '';

  const [activeBookings, setActiveBookings] = useState([]);
  const [selectedBookingId, setSelectedBookingId] = useState(initialBookingId);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Return Inspection + Photo upload state
  const [overallCondition, setOverallCondition] = useState('Good');
  const [afterFiles, setAfterFiles] = useState([]);
  const [imageCategory, setImageCategory] = useState('FRONT');
  const [returnInspection, setReturnInspection] = useState(null);
  const [isSavingInspection, setIsSavingInspection] = useState(false);
  const [inspectionMsg, setInspectionMsg] = useState('');
  const [inspectionErr, setInspectionErr] = useState('');

  // Final Return Submission state
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [returnFuelLevel, setReturnFuelLevel] = useState('HALF');
  const [odometerNotes, setOdometerNotes] = useState('');
  const [returnNotes, setReturnNotes] = useState('');
  const [fuelCompensation, setFuelCompensation] = useState('0');
  const [fuelReason, setFuelReason] = useState('');
  const [damageDeduction, setDamageDeduction] = useState('0');
  const [deductionReason, setDeductionReason] = useState('');
  const [inspectionConfirmed, setInspectionConfirmed] = useState(false);

  const [isSubmittingReturn, setIsSubmittingReturn] = useState(false);
  const [returnError, setReturnError] = useState('');
  const [returnSuccess, setReturnSuccess] = useState('');

  const loadActiveBookings = useCallback(async () => {
    setIsLoading(true);
    setLoadError('');
    try {
      const res = await bookingService.getShopkeeperBookings({
        bookingStatus: 'ACTIVE',
        limit: 50,
      });
      const list = res?.data?.bookings || [];
      setActiveBookings(list);

      if (!selectedBookingId && list.length > 0) {
        setSelectedBookingId(String(list[0].id));
      }
    } catch (error) {
      setLoadError(extractApiErrorMessage(error, 'Unable to load active rentals for return.'));
    } finally {
      setIsLoading(false);
    }
  }, [selectedBookingId]);

  useEffect(() => {
    loadActiveBookings();
  }, [loadActiveBookings]);

  const selectedBooking =
    activeBookings.find((b) => String(b.id) === String(selectedBookingId)) || null;

  useEffect(() => {
    if (selectedBooking?.vehicle?.registrationNumber) {
      setRegistrationNumber(selectedBooking.vehicle.registrationNumber);
    }
    setReturnInspection(null);
    setInspectionMsg('');
    setInspectionErr('');
    setReturnError('');
    setReturnSuccess('');
  }, [selectedBooking?.id, selectedBooking?.vehicle?.registrationNumber]);

  const handleSaveReturnPhotos = async (e) => {
    e.preventDefault();
    if (!selectedBooking) return;

    setInspectionErr('');
    setInspectionMsg('');
    setIsSavingInspection(true);

    try {
      let insp = returnInspection;
      if (!insp) {
        const res = await inspectionService.createInspection({
          bookingId: selectedBooking.id,
          inspectionType: 'RETURN',
          overallCondition,
          inspectionNotes: returnNotes.trim() || undefined,
        });
        insp = res?.data?.inspection;
        setReturnInspection(insp);
      }

      if (insp?.id && afterFiles.length > 0) {
        await inspectionService.uploadInspectionImages(insp.id, {
          imageType: 'AFTER',
          imageCategory,
          files: afterFiles,
        });
        setAfterFiles([]);
      }

      setInspectionMsg('After-return inspection & photos recorded on backend.');
    } catch (error) {
      setInspectionErr(
        extractApiErrorMessage(error, 'Unable to save after-return inspection photos.')
      );
    } finally {
      setIsSavingInspection(false);
    }
  };

  const handleCompleteReturn = async (e) => {
    e.preventDefault();
    if (!selectedBooking || isSubmittingReturn) return;

    if (!inspectionConfirmed) {
      setReturnError('Confirm that the return inspection has been completed before approving.');
      return;
    }

    setReturnError('');
    setReturnSuccess('');
    setIsSubmittingReturn(true);

    const combinedNotes = [
      odometerNotes.trim() ? `Return Odometer: ${odometerNotes.trim()}` : '',
      returnNotes.trim(),
    ]
      .filter(Boolean)
      .join(' | ');

    const payload = {
      vehicleId: selectedBooking.vehicleId,
      registrationNumber: registrationNumber.trim() || undefined,
      returnFuelLevel,
      returnNotes: combinedNotes || undefined,
      inspectionConfirmed: true,
      approvedDamageDeductionAmount: Number(damageDeduction || 0),
      deductionReason: deductionReason.trim() || undefined,
      ...(Number(fuelCompensation) > 0
        ? {
            fuelAdjustment: {
              compensationAmount: Number(fuelCompensation),
              adjustmentReason: fuelReason.trim() || 'Excess retained fuel compensation',
            },
          }
        : {}),
    };

    try {
      const res = await returnService.processVehicleReturn(selectedBooking.id, payload);
      setReturnSuccess(
        res?.message || `Booking ${selectedBooking.bookingNumber} return approved and completed.`
      );
      loadActiveBookings();
    } catch (error) {
      setReturnError(extractApiErrorMessage(error, 'Return approval failed on backend.'));
    } finally {
      setIsSubmittingReturn(false);
    }
  };

  return (
    <DashboardLayout role={ROLES.SHOPKEEPER}>
      <PageHeader
        eyebrow="Return Check-In"
        title="Vehicle Return Management"
        subtitle="Verify returned vehicle details, upload after-return inspection photos, record fuel & condition notes, and submit backend return approval."
      />

      {loadError ? <ErrorMessage title="Load Error" message={loadError} className="mb-6" /> : null}
      {returnSuccess ? (
        <SuccessMessage title="Return Approved" message={returnSuccess} className="mb-6" />
      ) : null}

      {isLoading ? (
        <LoadingSpinner fullPage label="Loading active rentals..." />
      ) : activeBookings.length === 0 ? (
        <EmptyState
          icon={RotateCcw}
          title="No active rentals awaiting return"
          description="Vehicles currently rented by customers will appear here when ready for return check-in."
        />
      ) : (
        <div className="space-y-6">
          <div className="max-w-md">
            <Select
              label="Select Active Booking to Process Return"
              placeholder=""
              value={selectedBookingId}
              onChange={(e) => setSelectedBookingId(e.target.value)}
              options={activeBookings.map((b) => ({
                value: String(b.id),
                label: `${b.bookingNumber} — ${b.vehicle?.vehicleName || b.vehicle?.model} (${b.customer?.fullName || 'Customer'})`,
              }))}
            />
          </div>

          {selectedBooking ? (
            <div className="grid gap-6 lg:grid-cols-12">
              {/* Left: Booking & After-Return Photos */}
              <div className="space-y-6 lg:col-span-5">
                <section className="editorial-card space-y-3 p-5 text-xs">
                  <div className="flex items-start justify-between gap-2 border-b border-border pb-3">
                    <div>
                      <p className="font-medium text-text-dark">{selectedBooking.bookingNumber}</p>
                      <p className="text-text-muted">
                        {selectedBooking.vehicle?.vehicleName} (
                        {selectedBooking.vehicle?.registrationNumber})
                      </p>
                    </div>
                    <Link to={`/shopkeeper/damage-inspection/${selectedBooking.id}`}>
                      <Button variant="outline" size="sm">
                        <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        Before/After View
                      </Button>
                    </Link>
                  </div>
                  <p className="text-text-muted">
                    Customer: <strong className="text-text-dark">{selectedBooking.customer?.fullName}</strong>
                  </p>
                  <p className="text-text-muted">
                    Pickup: {formatShopDateTime(selectedBooking.actualPickupDateTime || selectedBooking.pickupDateTime)}
                  </p>
                  <p className="text-text-muted">
                    Scheduled Return: <strong>{formatShopDateTime(selectedBooking.returnDateTime)}</strong>
                  </p>
                </section>

                <section className="editorial-card space-y-4 p-5">
                  <h2 className="font-serif text-lg text-text-dark">
                    Step 1: After-Return Inspection Photos
                  </h2>
                  {inspectionErr ? <ErrorMessage title="Upload Error" message={inspectionErr} /> : null}
                  {inspectionMsg ? <SuccessMessage title="Saved" message={inspectionMsg} /> : null}

                  <form className="space-y-3" onSubmit={handleSaveReturnPhotos}>
                    <Input
                      label="Overall Return Condition"
                      value={overallCondition}
                      onChange={(e) => setOverallCondition(e.target.value)}
                      required
                    />
                    <Select
                      label="Photo Angle Category"
                      placeholder=""
                      value={imageCategory}
                      onChange={(e) => setImageCategory(e.target.value)}
                      options={[
                        { value: 'FRONT', label: 'Front' },
                        { value: 'REAR', label: 'Rear' },
                        { value: 'LEFT', label: 'Left Side' },
                        { value: 'RIGHT', label: 'Right Side' },
                        { value: 'GENERAL', label: 'General' },
                      ]}
                    />
                    <input
                      type="file"
                      multiple
                      accept=".jpg,.jpeg,.png,.webp"
                      onChange={(e) => setAfterFiles(Array.from(e.target.files || []))}
                      className="block w-full text-xs text-text-muted file:mr-3 file:rounded-sm file:border file:border-border file:bg-background file:px-3 file:py-1.5"
                    />
                    <Button type="submit" variant="outline" size="sm" loading={isSavingInspection}>
                      Save Return Inspection &amp; Photos
                    </Button>
                  </form>
                </section>
              </div>

              {/* Right: Return Approval Form */}
              <section className="editorial-card space-y-4 p-6 lg:col-span-7">
                <h2 className="border-b border-border pb-3 font-serif text-xl text-text-dark">
                  Step 2: Approve Vehicle Return
                </h2>

                {returnError ? <ErrorMessage title="Return Failed" message={returnError} /> : null}

                <form className="space-y-4" onSubmit={handleCompleteReturn}>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Input
                      label="Verify Registration Number"
                      value={registrationNumber}
                      onChange={(e) => setRegistrationNumber(e.target.value.toUpperCase())}
                      required
                    />
                    <Select
                      label="Return Fuel Level"
                      placeholder=""
                      required
                      value={returnFuelLevel}
                      onChange={(e) => setReturnFuelLevel(e.target.value)}
                      options={[
                        { value: 'FULL', label: 'Full Tank' },
                        { value: 'THREE_QUARTERS', label: '3/4 Tank' },
                        { value: 'HALF', label: '1/2 Tank' },
                        { value: 'QUARTER', label: '1/4 Tank' },
                        { value: 'LOW', label: 'Low / Reserve' },
                      ]}
                    />
                    <Input
                      label="Return Odometer Reading"
                      placeholder="e.g. 14,340 km"
                      value={odometerNotes}
                      onChange={(e) => setOdometerNotes(e.target.value)}
                    />
                    <Input
                      label="Approved Damage Deduction (₹)"
                      type="number"
                      min="0"
                      value={damageDeduction}
                      onChange={(e) => setDamageDeduction(e.target.value)}
                      helperText="Only enter verified major damage approved deduction (0 if clear)."
                    />
                  </div>

                  {Number(damageDeduction) > 0 ? (
                    <Input
                      label="Deduction Reason"
                      placeholder="Broken front mudguard / mirror replacement"
                      value={deductionReason}
                      onChange={(e) => setDeductionReason(e.target.value)}
                      required
                    />
                  ) : null}

                  <div className="grid gap-4 sm:grid-cols-2">
                    <Input
                      label="Fuel Adjustment Compensation (₹)"
                      type="number"
                      min="0"
                      value={fuelCompensation}
                      onChange={(e) => setFuelCompensation(e.target.value)}
                    />
                    <Input
                      label="Fuel Adjustment Reason"
                      placeholder="Excess retained fuel"
                      value={fuelReason}
                      onChange={(e) => setFuelReason(e.target.value)}
                    />
                  </div>

                  <Input
                    label="Return Condition Notes"
                    placeholder="Vehicle cleaned and keys returned"
                    value={returnNotes}
                    onChange={(e) => setReturnNotes(e.target.value)}
                  />

                  <label className="flex cursor-pointer items-center gap-2.5 text-xs text-text-dark">
                    <input
                      type="checkbox"
                      checked={inspectionConfirmed}
                      onChange={(e) => setInspectionConfirmed(e.target.checked)}
                      className="h-4 w-4 rounded-sm border-border accent-primary"
                    />
                    <span>
                      I confirm the physical return inspection is complete and all notes are
                      accurate.
                    </span>
                  </label>

                  <Button
                    type="submit"
                    variant="primary"
                    size="lg"
                    fullWidth
                    loading={isSubmittingReturn}
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    Approve Return &amp; Complete Booking
                  </Button>
                </form>
              </section>
            </div>
          ) : null}
        </div>
      )}
    </DashboardLayout>
  );
}
