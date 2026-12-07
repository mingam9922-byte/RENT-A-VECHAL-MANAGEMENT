import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, RefreshCw, Save, Settings } from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import PageHeader from '../../components/layout/PageHeader';
import {
  Button,
  ConfirmationDialog,
  ErrorMessage,
  Input,
  LoadingSpinner,
  Select,
  SuccessMessage,
} from '../../components/common';
import settingsService from '../../services/settings.service';
import auditService from '../../services/audit.service';
import { ROLES } from '../../utils/constants';
import { formatShopDateTime } from '../../utils/formatters';
import { extractApiErrorMessage } from '../../utils/validators';

export default function AdminSettingsPage() {
  const [formState, setFormState] = useState({
    hourlyPenaltyRupees: '',
    graceMinutes: '',
    minRetainedFuelMl: '',
    minRefundableDepositRupees: '',
    minorDamageDeductionPolicy: 'NO_DEDUCTION',
    requireDamageInspectionImages: true,
    complaintResponseSlaHours: '',
  });

  const [recentAudits, setRecentAudits] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showConfirm, setShowConfirm] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const loadSettings = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const [settingsRes, auditsRes] = await Promise.all([
        settingsService.getOperationalSettings(),
        auditService.listAuditLogs({ page: 1, limit: 8 }).catch(() => null),
      ]);
      const data = settingsRes?.data || {};
      setFormState({
        hourlyPenaltyRupees: String(data.hourlyPenaltyRupees ?? ''),
        graceMinutes: String(data.graceMinutes ?? ''),
        minRetainedFuelMl: String(data.minRetainedFuelMl ?? ''),
        minRefundableDepositRupees: String(data.minRefundableDepositRupees ?? ''),
        minorDamageDeductionPolicy: data.minorDamageDeductionPolicy || 'NO_DEDUCTION',
        requireDamageInspectionImages: Boolean(data.requireDamageInspectionImages),
        complaintResponseSlaHours: String(data.complaintResponseSlaHours ?? ''),
      });
      setRecentAudits(auditsRes?.data?.logs || auditsRes?.data?.activities || []);
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Unable to load operational settings.'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const handleConfirmSave = async () => {
    setShowConfirm(false);
    setErrorMessage('');
    setSuccessMessage('');
    setIsSaving(true);
    try {
      const res = await settingsService.updateOperationalSettings({
        hourlyPenaltyRupees: Number(formState.hourlyPenaltyRupees),
        graceMinutes: Number(formState.graceMinutes),
        minRetainedFuelMl: Number(formState.minRetainedFuelMl),
      });
      setSuccessMessage(res?.message || 'Operational settings updated and recorded in audit logs.');
      loadSettings();
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Unable to update settings.'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <DashboardLayout role={ROLES.ADMIN}>
      <PageHeader
        eyebrow="Platform Rules"
        title="System Settings & Audit"
        subtitle="Configure permitted backend operational parameters. All configuration mutations require confirmation and are written to audit logs."
        actions={
          <Button variant="outline" size="sm" onClick={loadSettings}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </Button>
        }
      />

      {errorMessage ? <ErrorMessage title="Settings Error" message={errorMessage} className="mb-4" /> : null}
      {successMessage ? <SuccessMessage title="Saved" message={successMessage} className="mb-4" /> : null}

      {isLoading ? (
        <LoadingSpinner fullPage label="Loading backend settings..." />
      ) : (
        <div className="space-y-8">
          <div className="flex items-start gap-2.5 rounded-sm border border-secondary/40 bg-secondary-soft px-4 py-3 text-xs text-text-dark">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-secondary" aria-hidden="true" />
            <p>
              <strong>Configuration Scope:</strong> Backend <code>PUT /api/admin/settings/operations</code>{' '}
              permits runtime updates to <code>hourlyPenaltyRupees</code>, <code>graceMinutes</code>, and{' '}
              <code>minRetainedFuelMl</code>. Legal GST rate and cancellation refund policies are read
              from backend environment settings rather than hardcoded or mutated client-side.
            </p>
          </div>

          <section className="editorial-card space-y-5 p-6">
            <div className="flex items-center gap-2 border-b border-border pb-3">
              <Settings className="h-4 w-4 text-primary" aria-hidden="true" />
              <h2 className="font-serif text-lg text-text-dark">Operational Parameters</h2>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Input
                label="Late Penalty Rate (₹ / hour)"
                type="number"
                value={formState.hourlyPenaltyRupees}
                onChange={(e) =>
                  setFormState((s) => ({ ...s, hourlyPenaltyRupees: e.target.value }))
                }
              />
              <Input
                label="Return Grace Period (minutes)"
                type="number"
                value={formState.graceMinutes}
                onChange={(e) => setFormState((s) => ({ ...s, graceMinutes: e.target.value }))}
              />
              <Input
                label="Min Retained Fuel Threshold (ml)"
                type="number"
                value={formState.minRetainedFuelMl}
                onChange={(e) =>
                  setFormState((s) => ({ ...s, minRetainedFuelMl: e.target.value }))
                }
              />
              <Input
                label="Standard Refundable Deposit Floor (₹)"
                value={formState.minRefundableDepositRupees}
                disabled
                helperText="Read-only server policy"
              />
              <Select
                label="Minor Damage Deduction Policy"
                placeholder=""
                value={formState.minorDamageDeductionPolicy}
                disabled
                options={[
                  { value: 'NO_DEDUCTION', label: 'No Deduction on Minor Wear' },
                  { value: 'ALLOW_DEDUCTION', label: 'Allow Deduction' },
                ]}
              />
              <Input
                label="Complaint SLA (hours)"
                value={formState.complaintResponseSlaHours}
                disabled
                helperText="Configured via backend env"
              />
            </div>

            <Button
              type="button"
              variant="primary"
              size="sm"
              loading={isSaving}
              onClick={() => setShowConfirm(true)}
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              Save Operational Changes
            </Button>
          </section>

          <section className="editorial-card space-y-3 p-6">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="font-serif text-lg text-text-dark">Recent Admin Audit Logs</h2>
              <Link to="/admin/audit-logs" className="text-xs font-medium text-primary hover:underline">
                Open Full Audit Trail
              </Link>
            </div>

            {recentAudits.length === 0 ? (
              <p className="text-xs text-text-muted">No audit logs recorded yet.</p>
            ) : (
              <div className="divide-y divide-border text-xs">
                {recentAudits.map((log) => (
                  <div key={log.id} className="flex flex-wrap justify-between gap-2 py-2.5">
                    <span>
                      <strong>{log.action}</strong> ({log.module}) &mdash; {log.description}
                    </span>
                    <span className="text-text-muted">{formatShopDateTime(log.createdAt)}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      <ConfirmationDialog
        isOpen={showConfirm}
        onClose={() => setShowConfirm(false)}
        onConfirm={handleConfirmSave}
        title="Confirm System Configuration Change"
        message="Updating late penalty rate or fuel threshold changes future backend calculations and writes a permanent audit log entry. Proceed?"
        confirmLabel="Confirm Update"
      />
    </DashboardLayout>
  );
}
