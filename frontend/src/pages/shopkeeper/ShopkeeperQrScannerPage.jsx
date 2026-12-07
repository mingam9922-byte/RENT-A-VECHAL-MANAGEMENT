import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  QrCode,
  ShieldCheck,
  VideoOff,
} from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import PageHeader from '../../components/layout/PageHeader';
import {
  Button,
  ErrorMessage,
  Input,
  LoadingSpinner,
  StatusBadge,
} from '../../components/common';
import pickupService from '../../services/pickup.service';
import { ROLES } from '../../utils/constants';
import { formatShopDateTime } from '../../utils/formatters';
import { extractApiErrorMessage } from '../../utils/validators';

export default function ShopkeeperQrScannerPage() {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const scanTimerRef = useRef(null);

  const [isCameraActive, setIsCameraActive] = useState(false);
  const [isStartingCamera, setIsStartingCamera] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [barcodeSupportNote, setBarcodeSupportNote] = useState('');

  const [manualToken, setManualToken] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState('');
  const [verifiedData, setVerifiedData] = useState(null);

  const stopCamera = useCallback(() => {
    if (scanTimerRef.current) {
      window.clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCameraActive(false);
  }, []);

  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  const submitQrToken = useCallback(
    async (rawToken) => {
      const token = (rawToken || '').trim();
      if (token.length < 16) {
        setVerifyError('QR token must be at least 16 characters.');
        return;
      }

      setVerifyError('');
      setVerifiedData(null);
      setIsVerifying(true);
      try {
        const res = await pickupService.verifyQrToken(token);
        setVerifiedData(res?.data || null);
        stopCamera();
      } catch (error) {
        setVerifyError(
          extractApiErrorMessage(
            error,
            'QR verification failed. The QR may be invalid, expired, used, or from a cancelled booking.'
          )
        );
      } finally {
        setIsVerifying(false);
      }
    },
    [stopCamera]
  );

  useEffect(() => {
    if (!isCameraActive || !videoRef.current || !streamRef.current) return undefined;
    videoRef.current.srcObject = streamRef.current;

    if (typeof window.BarcodeDetector !== 'function') {
      setBarcodeSupportNote(
        'Browser automatic QR decoding (BarcodeDetector) is unavailable here. Use the token fallback below after inspecting the pass.'
      );
      return undefined;
    }

    setBarcodeSupportNote('');
    const detector = new window.BarcodeDetector({ formats: ['qr_code'] });

    scanTimerRef.current = window.setInterval(async () => {
      if (!videoRef.current || videoRef.current.readyState < 2 || isVerifying) return;
      try {
        const codes = await detector.detect(videoRef.current);
        if (Array.isArray(codes) && codes.length > 0 && codes[0].rawValue) {
          setManualToken(codes[0].rawValue);
          await submitQrToken(codes[0].rawValue);
        }
      } catch {
        // Ignore single frame detection misses
      }
    }, 600);

    return () => {
      if (scanTimerRef.current) {
        window.clearInterval(scanTimerRef.current);
        scanTimerRef.current = null;
      }
    };
  }, [isCameraActive, isVerifying, submitQrToken]);

  const handleStartCamera = async () => {
    setCameraError('');
    setVerifyError('');

    if (!navigator?.mediaDevices?.getUserMedia) {
      setCameraError('Camera API is unavailable in this browser or requires HTTPS / localhost.');
      return;
    }

    setIsStartingCamera(true);
    try {
      stopCamera();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      setIsCameraActive(true);
    } catch (error) {
      const name = error?.name || '';
      if (name === 'NotAllowedError') {
        setCameraError('Camera permission denied. Allow camera access or paste the QR token manually.');
      } else if (name === 'NotFoundError') {
        setCameraError('No camera hardware detected. Use manual QR token verification below.');
      } else {
        setCameraError(error?.message || 'Unable to access camera.');
      }
      stopCamera();
    } finally {
      setIsStartingCamera(false);
    }
  };

  return (
    <DashboardLayout role={ROLES.SHOPKEEPER}>
      <PageHeader
        eyebrow="Pickup Gatekeeper"
        title="QR Code Scanner & Verification"
        subtitle="Scan a customer's pickup QR or verify their booking QR token directly against the backend to unlock pickup handover."
      />

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Camera & Manual Entry Panel */}
        <section className="editorial-card space-y-5 p-6 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <div>
              <h2 className="font-serif text-lg text-text-dark">Live Camera Scanner</h2>
              <p className="text-xs text-text-muted">
                All QR tokens are validated server-side with anti-replay &amp; window checks.
              </p>
            </div>

            {!isCameraActive ? (
              <Button
                type="button"
                variant="primary"
                size="sm"
                loading={isStartingCamera}
                onClick={handleStartCamera}
              >
                <Camera className="h-4 w-4" aria-hidden="true" />
                Start Camera
              </Button>
            ) : (
              <Button type="button" variant="outline" size="sm" onClick={stopCamera}>
                <VideoOff className="h-4 w-4" aria-hidden="true" />
                Stop Camera
              </Button>
            )}
          </div>

          {cameraError ? <ErrorMessage title="Camera Issue" message={cameraError} /> : null}
          {barcodeSupportNote ? (
            <p className="rounded-sm border border-secondary/35 bg-secondary-soft px-3 py-2 text-xs text-text-dark">
              {barcodeSupportNote}
            </p>
          ) : null}

          <div className="overflow-hidden rounded-sm border border-border bg-warm-grey/40">
            {isCameraActive ? (
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="aspect-video w-full bg-text-dark object-cover"
              />
            ) : (
              <div className="flex aspect-video w-full flex-col items-center justify-center gap-2 px-4 text-center">
                <QrCode className="h-8 w-8 text-text-muted" aria-hidden="true" />
                <p className="text-sm font-medium text-text-dark">Scanner Camera Standby</p>
                <p className="max-w-xs text-xs text-text-muted">
                  Click &ldquo;Start Camera&rdquo; to request camera access, or paste a token below.
                </p>
              </div>
            )}
          </div>

          <form
            className="space-y-3 border-t border-border pt-4"
            onSubmit={(e) => {
              e.preventDefault();
              submitQrToken(manualToken);
            }}
          >
            <Input
              label="Manual QR Token / Fallback Input"
              placeholder="Paste raw 64-char booking QR token..."
              value={manualToken}
              onChange={(e) => setManualToken(e.target.value)}
              disabled={isVerifying}
              helperText="Validates against POST /api/shopkeeper/qr/verify (minimum 16 characters)."
            />
            <Button type="submit" variant="secondary" fullWidth loading={isVerifying}>
              Verify QR Token on Backend
            </Button>
          </form>
        </section>

        {/* Verification Output */}
        <section className="space-y-5 lg:col-span-6">
          {isVerifying ? (
            <div className="editorial-card flex justify-center p-10">
              <LoadingSpinner label="Validating QR token with backend..." />
            </div>
          ) : null}

          {verifyError ? <ErrorMessage title="QR Rejected" message={verifyError} /> : null}

          {verifiedData ? (
            <article className="editorial-card space-y-5 p-6">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-olive" aria-hidden="true" />
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wider text-olive">
                      QR Verified Successfully
                    </p>
                    <h2 className="mt-0.5 font-serif text-xl text-text-dark">
                      {verifiedData.bookingNumber}
                    </h2>
                  </div>
                </div>
                <StatusBadge label={`Payment ${verifiedData.paymentStatus}`} tone="olive" />
              </div>

              <dl className="grid gap-3 text-xs sm:grid-cols-2">
                <div className="rounded-sm border border-border bg-background p-3">
                  <dt className="text-text-muted">Customer Name</dt>
                  <dd className="mt-1 font-medium text-text-dark">
                    {verifiedData.customer?.fullName}
                  </dd>
                </div>
                <div className="rounded-sm border border-border bg-background p-3">
                  <dt className="text-text-muted">Registered Mobile</dt>
                  <dd className="mt-1 font-medium text-text-dark">
                    {verifiedData.customer?.maskedPhone || 'N/A'}
                  </dd>
                </div>
                <div className="rounded-sm border border-border bg-background p-3">
                  <dt className="text-text-muted">Vehicle</dt>
                  <dd className="mt-1 font-medium text-text-dark">
                    {verifiedData.vehicle?.vehicleName} ({verifiedData.vehicle?.registrationNumber})
                  </dd>
                </div>
                <div className="rounded-sm border border-border bg-background p-3">
                  <dt className="text-text-muted">Pickup Window</dt>
                  <dd className="mt-1 font-medium text-text-dark">
                    {formatShopDateTime(verifiedData.pickupDateTime)}
                  </dd>
                </div>
              </dl>

              <div className="flex items-start gap-2 rounded-sm border border-olive/30 bg-olive-soft p-3 text-xs text-text-dark">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-olive" aria-hidden="true" />
                <p>
                  {verifiedData.identityConfirmationPrompt ||
                    'Proceed to verify customer identity, pickup OTP, and before-pickup inspection.'}
                </p>
              </div>

              <Link
                to={`/shopkeeper/pickup/${verifiedData.bookingId}`}
                state={{ verifiedQrResult: verifiedData }}
                className="block"
              >
                <Button variant="primary" size="lg" fullWidth>
                  Proceed to Customer Pickup Verification
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </Link>
            </article>
          ) : !verifyError && !isVerifying ? (
            <div className="editorial-card space-y-3 p-6 text-xs text-text-muted">
              <h3 className="text-sm font-medium text-text-dark">Security Validation Rules</h3>
              <ul className="space-y-1.5 leading-relaxed">
                <li>&bull; Expired or cancelled booking QR codes are automatically rejected.</li>
                <li>&bull; Already-used QR codes cannot be replayed for duplicate pickup.</li>
                <li>&bull; Pickup OTP verification and manual identity check are mandatory next steps.</li>
              </ul>
            </div>
          ) : null}
        </section>
      </div>
    </DashboardLayout>
  );
}
