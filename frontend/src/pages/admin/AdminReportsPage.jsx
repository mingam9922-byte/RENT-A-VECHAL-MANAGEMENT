import { useCallback, useEffect, useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import PageHeader from '../../components/layout/PageHeader';
import {
  Button,
  ErrorMessage,
  Input,
  LoadingSpinner,
  Select,
} from '../../components/common';
import reportService from '../../services/report.service';
import { ROLES } from '../../utils/constants';
import { formatCurrencyExact } from '../../utils/formatters';
import { extractApiErrorMessage } from '../../utils/validators';

const REPORT_TYPES = [
  { key: 'bookings', label: 'Bookings Report' },
  { key: 'revenue', label: 'Revenue & GST Report' },
  { key: 'vehicles', label: 'Vehicles & Utilization' },
  { key: 'customers', label: 'Customer Registrations' },
  { key: 'maintenance', label: 'Maintenance Costs' },
];

export default function AdminReportsPage() {
  const [reportType, setReportType] = useState('bookings');
  const [preset, setPreset] = useState('last_30_days');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [reportData, setReportData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const dateParams =
    preset === 'custom'
      ? { preset: 'custom', startDate: startDate || undefined, endDate: endDate || undefined }
      : { preset };

  const loadReport = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const res = await reportService.getReport(reportType, dateParams);
      setReportData(res?.data || null);
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Unable to load report data.'));
      setReportData(null);
    } finally {
      setIsLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reportType, preset, startDate, endDate]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const handleExport = async (format) => {
    setIsExporting(true);
    setErrorMessage('');
    try {
      await reportService.downloadExportedReport(reportType, format, dateParams);
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, `Failed to export ${format.toUpperCase()} report.`));
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <DashboardLayout role={ROLES.ADMIN}>
      <PageHeader
        eyebrow="Operational & Financial Exports"
        title="Reports & Analytics"
        subtitle="Generate date-filtered booking, revenue, utilization, customer, and maintenance reports with native CSV/PDF exports."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              loading={isExporting}
              onClick={() => handleExport('csv')}
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export CSV
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={isExporting}
              onClick={() => handleExport('pdf')}
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export PDF
            </Button>
          </div>
        }
      />

      <div className="mb-6 space-y-4">
        <div className="flex flex-wrap gap-2">
          {REPORT_TYPES.map((t) => (
            <Button
              key={t.key}
              variant={reportType === t.key ? 'primary' : 'outline'}
              size="sm"
              onClick={() => setReportType(t.key)}
            >
              {t.label}
            </Button>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-4">
          <Select
            label="Date Preset"
            placeholder=""
            value={preset}
            onChange={(e) => setPreset(e.target.value)}
            options={[
              { value: 'today', label: 'Today' },
              { value: 'yesterday', label: 'Yesterday' },
              { value: 'last_7_days', label: 'Last 7 Days' },
              { value: 'last_30_days', label: 'Last 30 Days' },
              { value: 'this_month', label: 'This Month' },
              { value: 'custom', label: 'Custom Range' },
            ]}
          />
          {preset === 'custom' ? (
            <>
              <Input label="Start Date" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
              <Input label="End Date" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </>
          ) : null}
          <div className="flex items-end">
            <Button variant="outline" size="md" onClick={loadReport}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Run Report
            </Button>
          </div>
        </div>
      </div>

      {errorMessage ? <ErrorMessage title="Report Error" message={errorMessage} className="mb-6" /> : null}

      {isLoading ? (
        <LoadingSpinner fullPage label="Generating backend report..." />
      ) : !reportData ? null : (
        <section className="editorial-card space-y-4 p-6 text-xs">
          {reportType === 'revenue' && reportData.report ? (
            <dl className="grid gap-4 sm:grid-cols-3">
              {[
                ['Base Rental Revenue', formatCurrencyExact(reportData.report.totalRentalBaseAmount)],
                ['GST Collected', formatCurrencyExact(reportData.report.totalGstCollected)],
                ['Net Rental Receipts', formatCurrencyExact(reportData.report.netRentalReceipts)],
                ['Deposits Collected', formatCurrencyExact(reportData.report.securityDepositsCollected)],
                ['Deposits Refunded', formatCurrencyExact(reportData.report.securityDepositsRefunded)],
                ['Damage Deductions', formatCurrencyExact(reportData.report.approvedDamageDeductions)],
                ['Late Penalties Collected', formatCurrencyExact(reportData.report.latePenaltiesCollected)],
                ['Pending Refunds', formatCurrencyExact(reportData.report.pendingRefunds)],
                ['Successful Refunds', formatCurrencyExact(reportData.report.successfulRefunds)],
              ].map(([label, val]) => (
                <div key={label} className="rounded-sm border border-border bg-background p-3.5">
                  <dt className="text-text-muted">{label}</dt>
                  <dd className="mt-1 font-serif text-xl text-text-dark">{val}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <div className="space-y-3">
              <p className="text-sm font-medium text-text-dark">
                Records returned:{' '}
                {reportData.totalCount ??
                  reportData.bookings?.length ??
                  reportData.vehicles?.length ??
                  reportData.customers?.length ??
                  reportData.maintenances?.length ??
                  0}
              </p>
              <pre className="max-h-96 overflow-auto rounded-sm border border-border bg-background p-4 text-[11px] text-text-dark">
                {JSON.stringify(reportData, null, 2)}
              </pre>
            </div>
          )}
        </section>
      )}
    </DashboardLayout>
  );
}
