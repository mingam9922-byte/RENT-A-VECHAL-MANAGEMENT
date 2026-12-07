import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, RefreshCw, Users } from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import PageHeader from '../../components/layout/PageHeader';
import {
  Button,
  EmptyState,
  ErrorMessage,
  Input,
  LoadingSpinner,
  StatusBadge,
} from '../../components/common';
import customerService from '../../services/customer.service';
import { ROLES } from '../../utils/constants';
import { formatShopDateTime } from '../../utils/formatters';
import { extractApiErrorMessage } from '../../utils/validators';

export default function AdminCustomersPage() {
  const [search, setSearch] = useState('');
  const [customers, setCustomers] = useState([]);
  const [summary, setSummary] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const loadCustomers = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const { dashboard, reportCustomers } = await customerService.getAdminCustomersOverview();
      setSummary(dashboard.summary || null);

      const recent = dashboard.recentCustomers || [];
      const mergedMap = new Map();

      reportCustomers.forEach((c) => {
        mergedMap.set(c.id || c.email, {
          id: c.id,
          fullName: c.fullName,
          email: c.email,
          phone: c.phone || null,
          isEmailVerified: c.isEmailVerified,
          isActive: c.isActive ?? true,
          createdAt: c.joinedAt || c.createdAt,
          totalBookings: c.totalBookings ?? 0,
        });
      });

      recent.forEach((c) => {
        mergedMap.set(c.id || c.email, {
          ...(mergedMap.get(c.id || c.email) || {}),
          ...c,
        });
      });

      setCustomers(Array.from(mergedMap.values()));
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Unable to load customer records.'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter((c) =>
      `${c.id || ''} ${c.fullName || ''} ${c.email || ''}`.toLowerCase().includes(q)
    );
  }, [customers, search]);

  return (
    <DashboardLayout role={ROLES.ADMIN}>
      <PageHeader
        eyebrow="Account Oversight"
        title="Customer Management"
        subtitle="Inspect registered customer accounts, verification status, booking counts, and drill into customer activity."
        actions={
          <Button variant="outline" size="sm" onClick={loadCustomers} disabled={isLoading}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </Button>
        }
      />

      <div
        role="note"
        className="mb-6 flex items-start gap-2.5 rounded-sm border border-secondary/40 bg-secondary-soft px-4 py-3 text-xs text-text-dark"
      >
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-secondary" aria-hidden="true" />
        <p>
          <strong>Data Minimization &amp; Backend Dependency:</strong> Complete Aadhaar, driving
          licence numbers, and passwords are never exposed. Backend currently provides{' '}
          <code>GET /api/admin/dashboard/customers</code> and{' '}
          <code>GET /api/admin/reports/customers</code>; account activate/suspend mutations require
          a dedicated <code>PATCH /api/admin/customers/:id/status</code> backend endpoint.
        </p>
      </div>

      {summary ? (
        <div className="mb-6 grid gap-4 sm:grid-cols-4">
          <div className="editorial-card p-4">
            <p className="text-xs text-text-muted">Total Customers</p>
            <p className="mt-1 font-serif text-2xl text-text-dark">{summary.totalCustomers ?? 0}</p>
          </div>
          <div className="editorial-card p-4">
            <p className="text-xs text-text-muted">Email Verified</p>
            <p className="mt-1 font-serif text-2xl text-olive">{summary.verifiedCustomers ?? 0}</p>
          </div>
          <div className="editorial-card p-4">
            <p className="text-xs text-text-muted">Active Accounts</p>
            <p className="mt-1 font-serif text-2xl text-text-dark">{summary.activeCustomers ?? 0}</p>
          </div>
          <div className="editorial-card p-4">
            <p className="text-xs text-text-muted">Blocked / Inactive</p>
            <p className="mt-1 font-serif text-2xl text-primary">{summary.blockedCustomers ?? 0}</p>
          </div>
        </div>
      ) : null}

      <div className="mb-6 max-w-md">
        <Input
          type="search"
          aria-label="Search customers"
          placeholder="Search customer by ID, name, or email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {errorMessage ? <ErrorMessage title="Load Error" message={errorMessage} className="mb-6" /> : null}

      {isLoading ? (
        <LoadingSpinner fullPage label="Loading customer accounts..." />
      ) : filteredCustomers.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No customers found"
          description="Registered customers will appear here."
        />
      ) : (
        <div className="editorial-card overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-border bg-background text-text-muted">
                <th className="px-4 py-3 font-medium">ID</th>
                <th className="px-4 py-3 font-medium">Customer</th>
                <th className="px-4 py-3 font-medium">Email</th>
                <th className="px-4 py-3 font-medium">Registered</th>
                <th className="px-4 py-3 font-medium">Email Status</th>
                <th className="px-4 py-3 font-medium">Account</th>
                <th className="px-4 py-3 font-medium">Bookings</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredCustomers.map((c) => (
                <tr key={c.id || c.email} className="hover:bg-background/60">
                  <td className="px-4 py-3 font-medium text-text-dark">#{c.id ?? '—'}</td>
                  <td className="px-4 py-3 font-medium text-text-dark">{c.fullName}</td>
                  <td className="px-4 py-3 text-text-muted">{c.email}</td>
                  <td className="px-4 py-3 text-text-muted">{formatShopDateTime(c.createdAt)}</td>
                  <td className="px-4 py-3">
                    <StatusBadge
                      label={c.isEmailVerified ? 'Verified' : 'Unverified'}
                      tone={c.isEmailVerified ? 'olive' : 'secondary'}
                    />
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge
                      label={c.isActive ? 'Active' : 'Suspended'}
                      tone={c.isActive ? 'olive' : 'primary'}
                    />
                  </td>
                  <td className="px-4 py-3 font-medium text-text-dark">{c.totalBookings ?? 0}</td>
                  <td className="px-4 py-3 text-right">
                    {c.id ? (
                      <Link to={`/admin/customers/${c.id}`} state={{ customer: c }}>
                        <Button variant="outline" size="sm">
                          View Customer
                        </Button>
                      </Link>
                    ) : (
                      <span className="text-text-muted">Summary row</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </DashboardLayout>
  );
}
