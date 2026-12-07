import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import bookingService from '../../services/booking.service';
import { Button, ErrorMessage } from '../common';
import DateTimeSelector from './DateTimeSelector';
import AvailabilityChecker from './AvailabilityChecker';
import RentalPriceBreakdown from './RentalPriceBreakdown';
import SecurityDepositCard from './SecurityDepositCard';
import {
  combineShopDateTimeIso,
  estimateRentalCharge,
  getTodayShopDateString,
} from '../../utils/formatters';
import { extractApiErrorMessage } from '../../utils/validators';
import { VEHICLE_STATUSES } from '../../utils/constants';

export default function BookingForm({ vehicle, onBookingCreated }) {
  const today = getTodayShopDateString();
  const [schedule, setSchedule] = useState({
    pickupDate: today,
    pickupTime: '10:00',
    returnDate: today,
    returnTime: '18:00',
  });

  const [availabilityState, setAvailabilityState] = useState({
    checked: false,
    checking: false,
    available: false,
    message: '',
    error: '',
  });

  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const pickupIso = combineShopDateTimeIso(schedule.pickupDate, schedule.pickupTime);
  const returnIso = combineShopDateTimeIso(schedule.returnDate, schedule.returnTime);

  const scheduleErrors = useMemo(() => {
    const errs = {};
    if (!schedule.pickupDate) errs.pickupDate = 'Pickup date is required';
    if (!schedule.pickupTime) errs.pickupTime = 'Pickup time is required';
    if (!schedule.returnDate) errs.returnDate = 'Return date is required';
    if (!schedule.returnTime) errs.returnTime = 'Return time is required';

    if (pickupIso && returnIso) {
      const start = new Date(pickupIso);
      const end = new Date(returnIso);
      const now = new Date();
      if (Number.isNaN(start.getTime())) {
        errs.pickupDate = 'Invalid pickup date/time';
      } else if (start <= now) {
        errs.range = 'Pickup date and time must be in the future.';
      } else if (Number.isNaN(end.getTime()) || end <= start) {
        errs.range = 'Return date and time must be strictly after pickup date and time.';
      }
    }

    return errs;
  }, [schedule, pickupIso, returnIso]);

  const isScheduleValid = Object.keys(scheduleErrors).length === 0;

  const estimate = useMemo(() => {
    if (!vehicle || !isScheduleValid) return null;
    return estimateRentalCharge({
      pickupIso,
      returnIso,
      rentalDuration: vehicle.rentalDuration,
      unitPrice: vehicle.rentalPrice,
    });
  }, [vehicle, pickupIso, returnIso, isScheduleValid]);

  const handleCheckAvailability = useCallback(async () => {
    if (!vehicle?.id || !isScheduleValid) return;

    setAvailabilityState({
      checked: false,
      checking: true,
      available: false,
      message: '',
      error: '',
    });

    try {
      const result = await bookingService.checkVehicleAvailability(vehicle.id, {
        pickupDateTime: pickupIso,
        returnDateTime: returnIso,
      });

      setAvailabilityState({
        checked: true,
        checking: false,
        available: Boolean(result?.available),
        message: result?.message || '',
        error: '',
      });
    } catch (error) {
      setAvailabilityState({
        checked: false,
        checking: false,
        available: false,
        message: '',
        error: extractApiErrorMessage(error, 'Unable to verify vehicle availability right now.'),
      });
    }
  }, [vehicle?.id, isScheduleValid, pickupIso, returnIso]);

  useEffect(() => {
    if (isScheduleValid && vehicle?.status === VEHICLE_STATUSES.AVAILABLE) {
      const timer = window.setTimeout(() => {
        handleCheckAvailability();
      }, 350);
      return () => window.clearTimeout(timer);
    }

    setAvailabilityState({
      checked: false,
      checking: false,
      available: false,
      message: '',
      error: '',
    });
    return undefined;
  }, [isScheduleValid, vehicle?.status, handleCheckAvailability]);

  const handleScheduleChange = (nextSchedule) => {
    setSchedule(nextSchedule);
    setSubmitError('');
  };

  const handleCreateBooking = async (event) => {
    event.preventDefault();
    if (!vehicle || !isScheduleValid || isSubmitting) return;

    if (vehicle.status !== VEHICLE_STATUSES.AVAILABLE) {
      setSubmitError('This vehicle is not currently available for booking.');
      return;
    }

    setSubmitError('');
    setIsSubmitting(true);

    try {
      // Recheck live availability right before creating reservation on backend
      const precheck = await bookingService.checkVehicleAvailability(vehicle.id, {
        pickupDateTime: pickupIso,
        returnDateTime: returnIso,
      });

      if (!precheck?.available) {
        setAvailabilityState({
          checked: true,
          checking: false,
          available: false,
          message: precheck?.message || '',
          error: '',
        });
        setSubmitError('Sorry! This vehicle is already reserved during your selected time.');
        setIsSubmitting(false);
        return;
      }

      const response = await bookingService.createBooking({
        vehicleId: vehicle.id,
        pickupDateTime: pickupIso,
        returnDateTime: returnIso,
      });

      const createdBooking = response?.data?.booking;
      if (createdBooking?.id) {
        onBookingCreated?.(createdBooking);
      } else {
        setSubmitError('Booking created response did not return a valid booking ID.');
      }
    } catch (error) {
      setSubmitError(
        extractApiErrorMessage(error, 'Could not reserve this vehicle. Please check your schedule.')
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const isVehicleBookable = vehicle?.status === VEHICLE_STATUSES.AVAILABLE;
  const canProceed =
    isVehicleBookable &&
    isScheduleValid &&
    availabilityState.checked &&
    availabilityState.available &&
    !availabilityState.checking &&
    !isSubmitting;

  return (
    <form className="space-y-6" onSubmit={handleCreateBooking} noValidate>
      <DateTimeSelector
        pickupDate={schedule.pickupDate}
        pickupTime={schedule.pickupTime}
        returnDate={schedule.returnDate}
        returnTime={schedule.returnTime}
        onChange={handleScheduleChange}
        errors={scheduleErrors}
        disabled={isSubmitting || !isVehicleBookable}
      />

      <AvailabilityChecker
        vehicle={vehicle}
        pickupIso={pickupIso}
        returnIso={returnIso}
        isScheduleValid={isScheduleValid}
        availabilityState={availabilityState}
        onCheckAvailability={handleCheckAvailability}
      />

      <RentalPriceBreakdown
        durationUnits={estimate?.durationUnits ?? 0}
        totalHours={estimate?.totalHours ?? 0}
        rentalDuration={vehicle?.rentalDuration}
        unitPrice={vehicle?.rentalPrice ?? 0}
        baseRentalAmount={estimate?.baseRentalAmount ?? 0}
        securityDeposit={vehicle?.securityDeposit ?? 0}
      />

      <SecurityDepositCard depositAmount={vehicle?.securityDeposit ?? 0} />

      {submitError ? <ErrorMessage title="Booking Could Not Proceed" message={submitError} /> : null}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-text-muted">
          Proceeding creates a temporary payment reservation and opens combined checkout (rental +
          GST + refundable deposit).
        </p>

        <Button
          type="submit"
          variant="primary"
          size="lg"
          loading={isSubmitting}
          disabled={!canProceed}
        >
          {isSubmitting ? 'Creating Reservation...' : 'Proceed to Checkout'}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
    </form>
  );
}
