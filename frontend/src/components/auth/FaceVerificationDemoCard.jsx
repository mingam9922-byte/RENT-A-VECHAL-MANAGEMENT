import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, RefreshCw, ShieldCheck, VideoOff } from 'lucide-react';
import { Button, ErrorMessage, StatusBadge } from '../common';

function mapCameraError(error) {
  const name = error?.name || '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return 'Camera permission was denied. Allow camera access in your browser settings to test the live preview.';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'No camera device was detected on this system.';
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return 'Your camera is currently being used by another application.';
  }
  return error?.message || 'Unable to start camera preview in this browser.';
}

/**
 * Educational DEMO ONLY camera capture interface.
 * Requests camera permission strictly on explicit user action, keeps captured frames
 * purely in transient React state, and never claims real AI/biometric face matching.
 */
export default function FaceVerificationDemoCard({ status, onStatusChange }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const [isCameraActive, setIsCameraActive] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [capturedImageUrl, setCapturedImageUrl] = useState('');
  const [cameraError, setCameraError] = useState('');

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCameraActive(false);
  }, []);

  useEffect(() => {
    return () => {
      stopCameraStream();
    };
  }, [stopCameraStream]);

  useEffect(() => {
    if (isCameraActive && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
    }
  }, [isCameraActive]);

  const startCamera = async () => {
    setCameraError('');
    setCapturedImageUrl('');
    onStatusChange?.('NOT_VERIFIED');

    if (!navigator?.mediaDevices?.getUserMedia) {
      setCameraError('Camera capture is not supported in this browser or requires HTTPS / localhost.');
      return;
    }

    setIsStarting(true);
    try {
      stopCameraStream();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      setIsCameraActive(true);
    } catch (error) {
      setCameraError(mapCameraError(error));
      stopCameraStream();
    } finally {
      setIsStarting(false);
    }
  };

  const handleCapture = () => {
    const videoEl = videoRef.current;
    if (!videoEl || videoEl.readyState < 2) {
      setCameraError('Camera feed is still initializing. Wait a moment and try capturing again.');
      return;
    }

    const canvas = document.createElement('canvas');
    canvas.width = videoEl.videoWidth || 640;
    canvas.height = videoEl.videoHeight || 480;
    const context = canvas.getContext('2d');
    if (!context) {
      setCameraError('Unable to capture frame from browser canvas.');
      return;
    }

    context.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    setCapturedImageUrl(dataUrl);
    stopCameraStream();
    onStatusChange?.('VERIFIED');
  };

  const handleRetake = () => {
    setCapturedImageUrl('');
    onStatusChange?.('NOT_VERIFIED');
    startCamera();
  };

  const handleReset = () => {
    stopCameraStream();
    setCapturedImageUrl('');
    setCameraError('');
    onStatusChange?.('NOT_VERIFIED');
  };

  const isDemoVerified = status === 'VERIFIED';

  return (
    <section className="editorial-card space-y-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-sm border border-primary/35 bg-primary-soft px-2 py-0.5 text-[11px] font-medium uppercase tracking-wider text-primary">
              DEMO ONLY
            </span>
            <h3 className="text-base font-medium text-text-dark">Face Capture Preview (Demo)</h3>
          </div>
          <p className="mt-1 text-xs text-text-muted">
            Camera preview demonstration only. This is not real biometric or AI face matching, and
            captured images are never uploaded or permanently stored.
          </p>
        </div>

        <StatusBadge
          label={isDemoVerified ? 'Captured (Demo Status)' : 'Not Verified'}
          tone={isDemoVerified ? 'olive' : 'neutral'}
        />
      </div>

      {cameraError ? <ErrorMessage title="Camera Error" message={cameraError} /> : null}

      <div className="overflow-hidden rounded-sm border border-border bg-warm-grey/40">
        {isCameraActive ? (
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="aspect-video w-full bg-text-dark object-cover"
          />
        ) : capturedImageUrl ? (
          <img
            src={capturedImageUrl}
            alt="Captured face verification demo preview"
            className="aspect-video w-full object-cover"
          />
        ) : (
          <div className="flex aspect-video w-full flex-col items-center justify-center gap-2 px-4 text-center">
            <Camera className="h-7 w-7 text-text-muted" aria-hidden="true" />
            <p className="text-sm font-medium text-text-dark">Camera is currently off</p>
            <p className="max-w-sm text-xs text-text-muted">
              Permission is requested only after you click &ldquo;Start Camera Verification&rdquo;.
            </p>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        {!isCameraActive && !capturedImageUrl ? (
          <Button type="button" variant="primary" size="sm" loading={isStarting} onClick={startCamera}>
            <Camera className="h-4 w-4" aria-hidden="true" />
            Start Camera Verification
          </Button>
        ) : null}

        {isCameraActive ? (
          <>
            <Button type="button" variant="primary" size="sm" onClick={handleCapture}>
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              Capture Photo
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={stopCameraStream}>
              <VideoOff className="h-4 w-4" aria-hidden="true" />
              Stop Camera
            </Button>
          </>
        ) : null}

        {capturedImageUrl ? (
          <>
            <Button type="button" variant="secondary" size="sm" onClick={handleRetake}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Retake Photo
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={handleReset}>
              Clear Preview
            </Button>
          </>
        ) : null}
      </div>
    </section>
  );
}
