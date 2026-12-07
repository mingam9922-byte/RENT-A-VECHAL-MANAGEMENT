import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  Bike,
  CalendarCheck,
  CheckCircle2,
  Clock3,
  IndianRupee,
  MessageSquareWarning,
  RefreshCw,
  Users,
  Wrench,
  XCircle,
} from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import PageHeader from '../../components/layout/PageHeader';
import {
  Button,
  ErrorMessage,
  LoadingSpinner,
  Select,
  StatusBadge,
} from '../../components/common';
import adminService from '../../services/admin.service';
import reportService from '../../services/report.service';
import paymentService from '../../services/payment.service';
import { ROLES } from '../../utils/constants';
import { formatCurrencyExact, formatShopDateTime } from '../../utils/formatters';
import { extractApiErrorMessage } from '../../utils/validators';

const PIE_COLORS = ['#55521F', '#6E99B0', '#C96A4D', '#D8D5CF'];

function EmptyChartBox({ message }) {
  return (
    <div className="flex h-60 items-center justify-center rounded-sm border border-dashed border-border bg-background px-4 text-center text-xs text-text-muted">
      {message}
    </div>
  );
}

export default function AdminDashboardPage() {
  const [preset, setPreset] = useState('');
  const [overview, setOverview] = useState(null);
  const [activities, setActivities] = useState([]);
  const [bookingRows, setBookingRows] = useState([]);
  const [customerRows, setCustomerRows] = useState([]);
  const [paymentRows, setPaymentRows] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const loadDashboard = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const dateParam = preset ? { preset } : {};
      const [overviewRes, activityRes, bookingsRepRes, customersRepRes, paymentsRes] =
        await Promise.all([
          adminService.getDashboardOverview(dateParam),
          adminService.getRecentActivities({ page: 1, limit: 10 }).catch(() => null),
          reportService.getReport('bookings', dateParam).catch(() => null),
          reportService.getReport('customers').catch(() => null),
          paymentService.listAdminPayments({ limit: 100 }).catch(() => null),
        ]);

      setOverview(overviewRes?.data || null);
      setActivities(activityRes?.data?.activities || []);
      setBookingRows(bookingsRepRes?.data?.bookings || []);
      setCustomerRows(customersRepRes?.data?.customers || []);
      setPaymentRows(paymentsRes?.data?.payments || []);
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Unable to load admin dashboard analytics.'));
    } finally {
      setIsLoading(false);
    }
  }, [preset]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const customers = overview?.customers || {};
  const vehicles = overview?.vehicles || {};
  const bookings = overview?.bookings || {};
  const finance = overview?.finance || {};
  const support = overview?.support || {};

  const kpis = [
    { label: 'Total Customers', value: customers.totalCustomers ?? 0, icon: Users },
    { label: 'Total Vehicles', value: vehicles.totalVehicles ?? 0, icon: Bike },
    { label: 'Available Vehicles', value: vehicles.availableVehicles ?? 0, icon: CheckCircle2 },
    { label: 'Reserved Vehicles', value: vehicles.reservedVehicles ?? 0, icon: Clock3 },
    { label: 'Rented Vehicles', value: vehicles.rentedVehicles ?? 0, icon: Bike },
    { label: 'Under Maintenance', value: vehicles.maintenanceVehicles ?? 0, icon: Wrench },
    { label: 'Total Bookings', value: bookings.totalBookings ?? 0, icon: CalendarCheck },
    { label: 'Active Rentals', value: bookings.activeBookings ?? 0, icon: Activity },
    { label: 'Completed Rentals', value: bookings.completedBookings ?? 0, icon: CheckCircle2 },
    { label: 'Cancelled Bookings', value: bookings.cancelledBookings ?? 0, icon: XCircle },
    {
      label: 'Rental Revenue (Net)',
      value: formatCurrencyExact(finance.netRentalReceipts ?? 0),
      icon: IndianRupee,
    },
    {
      label: 'Pending Refunds',
      value: formatCurrencyExact(finance.pendingRefunds ?? 0),
      icon: RefreshCw,
    },
    { label: 'Pending Complaints', value: support.openComplaints ?? 0, icon: MessageSquareWarning },
  ];

  const monthlyBookingsData = useMemo(() => {
    const map = {};
    bookingRows.forEach((b) => {
      const month = (b.bookingDate || '').slice(0, 7);
      if (!month) return;
      map[month] = (map[month] || 0) + 1;
    });
    return Object.entries(map)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, count]) => ({ month, bookings: count }));
  }, [bookingRows]);

  const monthlyRevenueData = useMemo(() => {
    const map = {};
    paymentRows
      .filter((p) => ['SUCCESS', 'PARTIALLY_REFUNDED', 'REFUND_PENDING'].includes(p.paymentStatus))
      .forEach((p) => {
        const month = (p.paidAt || p.createdAt || '').slice(0, 7);
        if (!month) return;
        map[month] = (map[month] || 0) + Number(p.rentalAmount || 0);
      });
    return Object.entries(map)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, revenue]) => ({ month, revenue: Number(revenue.toFixed(2)) }));
  }, [paymentRows]);

  const vehicleDistributionData = useMemo(() => {
    const raw = [
      { name: 'Available', value: vehicles.availableVehicles ?? 0 },
      { name: 'Rented', value: vehicles.rentedVehicles ?? 0 },
      { name: 'Maintenance', value: vehicles.maintenanceVehicles ?? 0 },
      { name: 'Unavailable', value: vehicles.unavailableVehicles ?? 0 },
    ].filter((item) => item.value > 0);
    return raw;
  }, [vehicles]);

  const bookingStatusData = useMemo(
    () => [
      { status: 'Pending', count: bookings.pendingBookings ?? 0 },
      { status: 'Confirmed', count: bookings.confirmedBookings ?? 0 },
      { status: 'Active', count: bookings.activeBookings ?? 0 },
      { status: 'Completed', count: bookings.completedBookings ?? 0 },
      { status: 'Cancelled', count: bookings.cancelledBookings ?? 0 },
      { status: 'Expired', count: bookings.expiredBookings ?? 0 },
    ],
    [bookings]
  );

  const registrationTrendsData = useMemo(() => {
    const map = {};
    customerRows.forEach((c) => {
      const month = (c.joinedAt || c.createdAt || '').slice(0, 7);
      if (!month) return;
      map[month] = (map[month] || 0) + 1;
    });
    return Object.entries(map)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, registrations]) => ({ month, registrations }));
  }, [customerRows]);

  return (
    <DashboardLayout role={ROLES.ADMIN}>
      <PageHeader
        eyebrow="System Control Center"
        title="Admin Dashboard"
        subtitle="Single-shop operational overview, revenue & GST telemetry, fleet readiness, and recent admin audit events."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-40">
              <Select
                aria-label="Date range filter"
                placeholder="All Time"
                value={preset}
                onChange={(e) => setPreset(e.target.value)}
                options={[
                  { value: 'today', label: 'Today' },
                  { value: 'yesterday', label: 'Yesterday' },
                  { value: 'last_7_days', label: 'Last 7 Days' },
                  { value: 'last_30_days', label: 'Last 30 Days' },
                  { value: 'this_month', label: 'This Month' },
                ]}
              />
            </div>
            <Button variant="outline" size="sm" onClick={loadDashboard} disabled={isLoading}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Refresh
            </Button>
          </div>
        }
      />

      {errorMessage ? <ErrorMessage title="Load Error" message={errorMessage} className="mb-6" /> : null}

      {isLoading ? (
        <LoadingSpinner fullPage label="Loading system telemetry..." />
      ) : (
        <div className="space-y-8">
          {/* KPI Grid */}
          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5">
            {kpis.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.label} className="editorial-card flex items-start justify-between p-4">
                  <div>
                    <p className="text-[11px] font-medium text-text-muted">{item.label}</p>
                    <p className="mt-1.5 font-serif text-2xl text-text-dark">{item.value}</p>
                  </div>
                  <Icon className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                </div>
              );
            })}
          </section>

          {/* 5 Analytics Charts */}
          <section className="grid gap-6 lg:grid-cols-2">
            {/* 1. Monthly Booking Statistics */}
            <div className="editorial-card space-y-3 p-5">
              <h2 className="font-serif text-lg text-text-dark">Monthly Booking Statistics</h2>
              {monthlyBookingsData.length === 0 ? (
                <EmptyChartBox message="Insufficient booking history for monthly chart." />
              ) : (
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={monthlyBookingsData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E6E2DB" />
                      <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#686760' }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#686760' }} />
                      <Tooltip />
                      <Bar dataKey="bookings" fill="#C96A4D" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* 2. Monthly Rental Revenue */}
            <div className="editorial-card space-y-3 p-5">
              <h2 className="font-serif text-lg text-text-dark">Monthly Rental Revenue (₹)</h2>
              {monthlyRevenueData.length === 0 ? (
                <EmptyChartBox message="No settled rental payments yet to plot revenue." />
              ) : (
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={monthlyRevenueData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E6E2DB" />
                      <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#686760' }} />
                      <YAxis tick={{ fontSize: 11, fill: '#686760' }} />
                      <Tooltip />
                      <Bar dataKey="revenue" fill="#55521F" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* 3. Vehicle Availability Distribution */}
            <div className="editorial-card space-y-3 p-5">
              <h2 className="font-serif text-lg text-text-dark">
                Vehicle Availability Distribution
              </h2>
              {vehicleDistributionData.length === 0 ? (
                <EmptyChartBox message="No vehicles registered in the shop fleet yet." />
              ) : (
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={vehicleDistributionData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        outerRadius={78}
                        label={({ name, value }) => `${name}: ${value}`}
                      >
                        {vehicleDistributionData.map((entry, idx) => (
                          <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* 4. Booking Status Distribution */}
            <div className="editorial-card space-y-3 p-5">
              <h2 className="font-serif text-lg text-text-dark">Booking Status Distribution</h2>
              {bookings.totalBookings === 0 ? (
                <EmptyChartBox message="No booking records exist yet." />
              ) : (
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={bookingStatusData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E6E2DB" />
                      <XAxis dataKey="status" tick={{ fontSize: 11, fill: '#686760' }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#686760' }} />
                      <Tooltip />
                      <Bar dataKey="count" fill="#6E99B0" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* 5. Customer Registration Trends */}
            <div className="editorial-card space-y-3 p-5 lg:col-span-2">
              <h2 className="font-serif text-lg text-text-dark">Customer Registration Trends</h2>
              {registrationTrendsData.length === 0 ? (
                <EmptyChartBox message="Insufficient customer registration data yet." />
              ) : (
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={registrationTrendsData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E6E2DB" />
                      <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#686760' }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#686760' }} />
                      <Tooltip />
                      <Line
                        type="monotone"
                        dataKey="registrations"
                        stroke="#C96A4D"
                        strokeWidth={2.5}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </section>

          {/* Recent Admin Activities */}
          <section className="editorial-card space-y-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div>
                <h2 className="font-serif text-lg text-text-dark">Recent System Activities</h2>
                <p className="text-xs text-text-muted">
                  Read-only events recorded in backend AdminAuditLog.
                </p>
              </div>
              <Link to="/admin/audit-logs" className="text-xs font-medium text-primary hover:underline">
                View Full Audit Logs
              </Link>
            </div>

            {activities.length === 0 ? (
              <p className="text-xs text-text-muted">No recent audit activities recorded.</p>
            ) : (
              <div className="divide-y divide-border text-xs">
                {activities.map((log) => (
                  <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <div>
                      <span className="font-medium text-text-dark">{log.action}</span>{' '}
                      <span className="text-text-muted">
                        ({log.module}) &mdash; {log.description}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-text-muted">
                      <StatusBadge label={log.user?.role || log.userRole || 'SYSTEM'} tone="neutral" />
                      <span>{formatShopDateTime(log.createdAt)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </DashboardLayout>
  );
}
