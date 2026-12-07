import { useState } from 'react';
import { FileBadge2, ShieldCheck } from 'lucide-react';
import { Button, Input, StatusBadge } from '../common';
import { maskDrivingLicence } from '../../utils/validators';

/**
 * Educational DEMO ONLY interface for Driving Licence verification UI.
 * Never integrates with any government RTO/Parivahan API and never stores licence numbers.
 */
export default function DrivingLicenceDemoCard({ status, onStatusChange }) {
  const [licenceInput, setLicenceInput] = useState('');
  const [error, setError] = useState('');

  const trimmed = licenceInput.trim().toUpperCase();
  const maskedDisplay = maskDrivingLicence(trimmed);
  const isVerified = status === 'VERIFIED';

  const handleSimulateVerify = (event) => {
    event.preventDefault();
    setError('');

    if (trimmed.length < 8) {
      setError('Enter a sample licence code (at least 8 characters) to test demo validation.');
      onStatusChange?.('NOT_VERIFIED');
      return;
    }

    onStatusChange?.('VERIFIED');
  };

  const handleReset = () => {
    setLicenceInput('');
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
            <h3 className="text-base font-medium text-text-dark">
              Driving Licence Verification (Mock)
            </h3>
          </div>
          <p className="mt-1 text-xs text-text-muted">
            Simulated UI state only. No government database integration or licence storage occurs.
          </p>
        </div>

        <StatusBadge
          label={isVerified ? 'Verified (Demo)' : 'Not Verified'}
          tone={isVerified ? 'olive' : 'neutral'}
        />
      </div>

      <form className="space-y-4" onSubmit={handleSimulateVerify}>
        <Input
          label="Sample Driving Licence Number"
          type="text"
          maxLength={20}
          value={licenceInput}
          onChange={(event) => setLicenceInput(event.target.value.toUpperCase())}
          placeholder="e.g. DL0120220012345"
          error={error}
          helperText={`Masked display: ${maskedDisplay}`}
        />

        <div className="flex flex-wrap items-center gap-2.5">
          <Button type="submit" variant="secondary" size="sm">
            {isVerified ? (
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            ) : (
              <FileBadge2 className="h-4 w-4" aria-hidden="true" />
            )}
            Simulate Licence Check
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={handleReset}>
            Reset Demo
          </Button>
        </div>
      </form>
    </section>
  );
}
