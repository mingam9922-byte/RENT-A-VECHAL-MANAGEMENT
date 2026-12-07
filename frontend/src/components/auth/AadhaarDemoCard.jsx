import { useState } from 'react';
import { ShieldAlert, ShieldCheck } from 'lucide-react';
import { Button, Input, StatusBadge } from '../common';
import { maskAadhaarNumber } from '../../utils/validators';

/**
 * Educational DEMO ONLY interface for Aadhaar verification UI.
 * Never connects to UIDAI and never stores real Aadhaar numbers anywhere.
 */
export default function AadhaarDemoCard({ status, onStatusChange }) {
  const [aadhaarInput, setAadhaarInput] = useState('');
  const [error, setError] = useState('');

  const cleanedDigits = aadhaarInput.replace(/\D/g, '');
  const maskedDisplay = maskAadhaarNumber(cleanedDigits);
  const isVerified = status === 'VERIFIED';

  const handleSimulateVerify = (event) => {
    event.preventDefault();
    setError('');

    if (cleanedDigits.length !== 12) {
      setError('Enter any 12-digit sample number for this demonstration.');
      onStatusChange?.('NOT_VERIFIED');
      return;
    }

    onStatusChange?.('VERIFIED');
  };

  const handleReset = () => {
    setAadhaarInput('');
    setError('');
    onStatusChange?.('NOT_VERIFIED');
  };

  return (
    <section className="editorial-card space-y-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-sm border border-primary/35 bg-primary-soft px-2 py-0.5 text-[11px] font-medium uppercase tracking-wider text-primary">
              DEMO ONLY
            </span>
            <h3 className="text-base font-medium text-text-dark">Aadhaar Verification (Mock)</h3>
          </div>
          <p className="mt-1 text-xs text-text-muted">
            Visual demonstration only. Does not perform real UIDAI lookup or store Aadhaar data.
          </p>
        </div>

        <StatusBadge
          label={isVerified ? 'Verified (Demo)' : 'Not Verified'}
          tone={isVerified ? 'olive' : 'neutral'}
        />
      </div>

      <form className="space-y-4" onSubmit={handleSimulateVerify}>
        <Input
          label="Sample 12-Digit Number (Masked Preview)"
          type="password"
          inputMode="numeric"
          maxLength={12}
          value={aadhaarInput}
          onChange={(event) => setAadhaarInput(event.target.value.replace(/\D/g, '').slice(0, 12))}
          placeholder="Enter 12 demo digits (e.g. 999988887777)"
          error={error}
          helperText={`Masked interface display: ${maskedDisplay}`}
        />

        <div className="flex flex-wrap items-center gap-2.5">
          <Button type="submit" variant="secondary" size="sm">
            {isVerified ? (
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ShieldAlert className="h-4 w-4" aria-hidden="true" />
            )}
            Simulate Verification
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={handleReset}>
            Reset Demo
          </Button>
        </div>
      </form>
    </section>
  );
}
