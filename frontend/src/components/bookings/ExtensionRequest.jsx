import { useMemo, useState } from 'react';
import { Clock } from 'lucide-react';
import bookingService from '../../services/booking.service';
import {
  Button,
  ErrorMessage,
  Input,
  Modal,
  SuccessMessage,
} from '../common';
import {
  combineShopDateTimeIso,
  estimateRentalCharge,
  formatCurrencyExact,
  formatShopDateTime,
  getTodayShopDateString,
} from '../../utils/formatters';
import { extractApiErrorMessage } from '../../utils/validators';

export default function ExtensionRequest({ isOpen, onClose, booking, onExtended }) {
  const [newReturnDate, setNewReturnDate] = useState(getTodayShopDateString());
  const [newReturnTime, setNewReturnTime] = useState('21:00');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [createdExtension, setCreatedExtension] = useState(null);

  const requestedIso = combineShopDateTimeIso(newReturnDate, newReturnTime);

  const validationError = useMemo(() => {
    if (!booking || !newReturnDate || !newReturnTime) {
      return 'Select both date and time for your extension.';
    }
    const oldReturn = new Date(booking.returnDateTime);
    const requested = new Date(requestedIso);
    if (Number.isNaN(requested.getTime())) {
      return 'Invalid date or time.';
    }
    if (requested <= oldReturn) {
      return 'New return time must be strictly after your current scheduled return time.';
    }
    return '';
  }, [booking, newReturnDate, newReturnTime, requestedIso]);

  const estimate = useMemo(() => {
    if (!booking || validationError) return null;
    return estimateRentalCharge({
      pickupIso: booking.returnDateTime,
      returnIso: requestedIso,
      rentalDuration: booking.rentalDuration,
      unitPrice: booking.rentalPriceSnapshot,
    });
  }, [booking, requestedIso, validationError]);

  if (!booking) return null;

  const handleSubmitExtension = async (event) => {
    event.preventDefault();
    if (validationError || isSubmitting) return;

    setErrorMessage('');
    setIsSubmitting(true);

    try {
      const response = await bookingService.requestBookingExtension(booking.id, {
        requestedReturnDateTime: requestedIso,
      });
      const extension = response?.data?.extension || null;
      setCreatedExtension(extension);
      onExtended?.(extension);
    } catch (error) {
      setErrorMessage(
        extractApiErrorMessage(
          error,
          'Unable to request extension. Another customer may have reserved this vehicle.'
        )
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={isSubmitting ? undefined : onClose}
      title={`Extend Booking ${booking.bookingNumber}`}
      description="Extend return time only if no overlapping reservation or maintenance exists."
      footer={
        createdExtension ? (
          <Button variant="primary" onClick={onClose}>
            Close
          </Button>
        ) : (
          <>
            <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button
              variant="primary"
              disabled={Boolean(validationError) || isSubmitting}
              loading={isSubmitting}
              onClick={handleSubmitExtension}
            >
              {isSubmitting ? 'Checking & Requesting...' : 'Request Extension'}
            </Button>
          </>
        )
      }
    >
      <div className="space-y-4">
        <div className="flex items-start gap-2.5 rounded-sm border border-border bg-background p-3.5 text-xs">
          <Clock className="mt-0.5 h-4 w-4 shrink-0 text-secondary" aria-hidden="true" />
          <div>
            <p className="font-medium text-text-dark">Current Scheduled Return</p>
            <p className="text-text-muted">{formatShopDateTime(booking.returnDateTime)}</p>
          </div>
        </div>

        {errorMessage ? <ErrorMessage title="Extension Unavailable" message={errorMessage} /> : null}

        {createdExtension ? (
          <SuccessMessage
            title="Extension Slot Available (Pending Payment)"
            message={`New return time ${formatShopDateTime(createdExtension.requestedReturnDateTime)} recorded with additional rental amount ${formatCurrencyExact(createdExtension.additionalRentalAmount)}. Note: standalone extension checkout payment requires a dedicated backend extension payment endpoint.`}
          />
        ) : (
          <form className="space-y-4" onSubmit={handleSubmitExtension}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="New Return Date"
                type="date"
                min={getTodayShopDateString()}
                value={newReturnDate}
                onChange={(event) => {
                  setNewReturnDate(event.target.value);
                  setErrorMessage('');
                }}
                required
                disabled={isSubmitting}
              />
              <Input
                label="New Return Time"
                type="time"
                value={newReturnTime}
                onChange={(event) => {
                  setNewReturnTime(event.target.value);
                  setErrorMessage('');
                }}
                required
                disabled={isSubmitting}
              />
            </div>

            {validationError ? (
              <p className="text-xs text-primary">{validationError}</p>
            ) : estimate ? (
              <div className="space-y-1 rounded-sm border border-olive/35 bg-olive-soft p-3.5 text-xs text-text-dark">
                <p>
                  <strong>Updated Return:</strong> {formatShopDateTime(requestedIso)}
                </p>
                <p>
                  <strong>Estimated Additional Rental ({estimate.durationUnits} unit{estimate.durationUnits === 1 ? '' : 's'}):</strong>{' '}
                  {formatCurrencyExact(estimate.baseRentalAmount)}
                </p>
              </div>
            ) : null}
          </form>
        )}
      </div>
    </Modal>
  );
}
