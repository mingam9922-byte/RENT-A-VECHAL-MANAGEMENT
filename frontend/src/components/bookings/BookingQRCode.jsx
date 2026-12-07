import { useCallback, useEffect, useState } from 'react';
import { Download, QrCode, RefreshCw, ShieldCheck } from 'lucide-react';
import bookingService from '../../services/booking.service';
import { Button, ErrorMessage, LoadingSpinner, StatusBadge } from '../common';
import { formatShopDateTime } from '../../utils/formatters';
import { extractApiErrorMessage } from '../../utils/validators';

export default function BookingQRCode({
  bookingId,
  bookingStatus,
  paymentStatus,
  autoGenerateIfMissing = false,
}) {
  const [qrStatus, setQrStatus] = useState(null);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const isConfirmedAndPaid =
    bookingStatus === 'CONFIRMED' && paymentStatus === 'PAID';

  const handleGenerateQr = useCallback(async () => {
    if (!bookingId || !isConfirmedAndPaid) return;
    setErrorMessage('');
    setIsGenerating(true);

    try {
      const response = await bookingService.generateBookingQr(bookingId);
      const data = response?.data || {};
      setQrDataUrl(data.qrImageDataUrl || '');
      setExpiresAt(data.expiresAtLocal || data.expiresAt || '');
      setQrStatus({
        hasQr: true,
        isUsed: Boolean(data.isUsed),
        isExpired: false,
      });
    } catch (error) {
      setErrorMessage(
        extractApiErrorMessage(error, 'Unable to generate pickup QR code for this booking.')
      );
    } finally {
      setIsGenerating(false);
    }
  }, [bookingId, isConfirmedAndPaid]);

  useEffect(() => {
    let isMounted = true;

    async function fetchQrState() {
      if (!bookingId || !isConfirmedAndPaid) {
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setErrorMessage('');
      try {
        const response = await bookingService.getBookingQrStatus(bookingId);
        const statusData = response?.data || {};
        if (!isMounted) return;

        setQrStatus(statusData);
        setExpiresAt(statusData.expiresAtLocal || statusData.expiresAt || '');

        if (!statusData.hasQr && !statusData.isUsed && autoGenerateIfMissing) {
          await handleGenerateQr();
        }
      } catch (error) {
        if (isMounted) {
          setErrorMessage(extractApiErrorMessage(error, 'Unable to check pickup QR status.'));
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    fetchQrState();
    return () => {
      isMounted = false;
    };
  }, [bookingId, isConfirmedAndPaid, autoGenerateIfMissing, handleGenerateQr]);

  if (!isConfirmedAndPaid) {
    return (
      <section className="editorial-card space-y-3 p-5">
        <div className="flex items-center gap-2 text-sm font-medium text-text-dark">
          <QrCode className="h-4 w-4 text-text-muted" aria-hidden="true" />
          <span>Pickup Verification QR Code</span>
        </div>
        <p className="text-xs leading-relaxed text-text-muted">
          A unique pickup QR code is generated only after payment verification confirms the
          booking. Expired, unpaid, or cancelled bookings cannot use pickup QR verification.
        </p>
      </section>
    );
  }

  return (
    <section className="editorial-card space-y-4 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-olive">
            Shop Counter Pickup Pass
          </p>
          <h3 className="mt-0.5 font-serif text-lg text-text-dark">Unique Booking QR Code</h3>
        </div>

        <StatusBadge
          label={
            qrStatus?.isUsed
              ? 'QR Used at Pickup'
              : qrStatus?.isExpired
                ? 'QR Expired'
                : qrDataUrl || qrStatus?.hasQr
                  ? 'Active QR Pass'
                  : 'Ready to Generate'
          }
          tone={qrStatus?.isUsed ? 'secondary' : qrStatus?.isExpired ? 'primary' : 'olive'}
        />
      </div>

      {errorMessage ? <ErrorMessage title="QR Code Notice" message={errorMessage} /> : null}

      {isLoading || isGenerating ? (
        <div className="flex justify-center py-8">
          <LoadingSpinner label={isGenerating ? 'Generating secure QR...' : 'Loading QR status...'} />
        </div>
      ) : qrStatus?.isUsed ? (
        <div className="rounded-sm border border-secondary/35 bg-secondary-soft p-4 text-xs text-text-dark">
          This pickup QR code has already been scanned and verified at pickup.
        </div>
      ) : qrDataUrl ? (
        <div className="flex flex-col items-center space-y-4 text-center">
          <div className="rounded-md border border-border bg-surface p-3">
            <img
              src={qrDataUrl}
              alt="Booking pickup QR verification code"
              className="h-52 w-52 object-contain"
            />
          </div>

          <div className="space-y-1 text-xs text-text-muted">
            {expiresAt ? (
              <p>
                Valid until: <strong className="text-text-dark">{formatShopDateTime(expiresAt)}</strong>
              </p>
            ) : null}
            <p className="inline-flex items-center gap-1 text-[11px]">
              <ShieldCheck className="h-3.5 w-3.5 text-olive" aria-hidden="true" />
              Contains only an opaque verification token—zero Aadhaar, phone, or personal secrets.
            </p>
          </div>

          <div className="flex flex-wrap justify-center gap-2.5">
            <a
              href={qrDataUrl}
              download={`pickup-qr-booking-${bookingId}.png`}
              className="inline-flex h-9 items-center justify-center gap-2 rounded-sm bg-primary px-3.5 text-sm font-medium text-surface transition-colors hover:bg-primary-hover"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Save / Download QR
            </a>

            <Button type="button" variant="outline" size="sm" onClick={handleGenerateQr}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Refresh QR Code
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-3 rounded-sm border border-border bg-background p-4 text-center">
          <p className="text-xs text-text-muted">
            {qrStatus?.hasQr
              ? 'For security, raw QR tokens are hashed on the server and not stored. Click below to display a fresh QR pass for pickup.'
              : 'Generate your secure pickup QR pass before visiting the rental shop desk.'}
          </p>
          <Button type="button" variant="primary" size="sm" onClick={handleGenerateQr}>
            <QrCode className="h-4 w-4" aria-hidden="true" />
            {qrStatus?.hasQr ? 'Display Fresh Pickup QR' : 'Generate Pickup QR'}
          </Button>
        </div>
      )}
    </section>
  );
}
