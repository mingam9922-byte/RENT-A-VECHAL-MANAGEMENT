import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, Calendar, ChevronDown, LogOut, PanelLeft, UserCircle } from 'lucide-react';
import Navbar from './Navbar';
import Sidebar from './Sidebar';
import Footer from './Footer';
import { useAuth } from '../../context/AuthContext';
import notificationService from '../../services/notification.service';
import { ROLES } from '../../utils/constants';

export default function DashboardLayout({ role: explicitRole, children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const { user, role: authRole, isDemoAccount, logout } = useAuth();
  const navigate = useNavigate();
  const activeRole = explicitRole || authRole || ROLES.CUSTOMER;

  useEffect(() => {
    let isMounted = true;
    async function loadUnreadCount() {
      try {
        const res = await notificationService.getUnreadCount();
        const count = res?.data?.unreadCount ?? 0;
        if (isMounted) setUnreadCount(Number(count) || 0);
      } catch {
        // Non-blocking badge fetch
      }
    }

    loadUnreadCount();
    return () => {
      isMounted = false;
    };
  }, []);

  const currentDateText = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date());

  const initials = (user?.fullName || user?.email || activeRole || 'U')
    .trim()
    .split(/\s+/)
    .map((p) => p[0]?.toUpperCase())
    .slice(0, 2)
    .join('');

  const handleSignOut = async () => {
    setAccountMenuOpen(false);
    await logout();
    navigate('/');
  };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Navbar />

      <div className="flex flex-1">
        <Sidebar
          role={activeRole}
          isOpen={sidebarOpen}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
          onClose={() => setSidebarOpen(false)}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          {/* Portal Top Context Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface px-4 py-2.5 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="inline-flex items-center gap-2 rounded-sm border border-border bg-background px-3 py-1.5 text-xs font-medium text-text-dark lg:hidden"
              >
                <PanelLeft className="h-4 w-4 text-primary" aria-hidden="true" />
                Menu
              </button>

              <span className="inline-flex items-center gap-1.5 text-xs text-text-muted">
                <Calendar className="h-3.5 w-3.5 text-secondary" aria-hidden="true" />
                {currentDateText}
              </span>
              {isDemoAccount ? (
                <span className="inline-flex items-center rounded-sm border border-primary/40 bg-primary-soft px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-primary">
                  DEMO ACCOUNT · {activeRole}
                </span>
              ) : null}
            </div>

            <div className="flex items-center gap-3">
              {activeRole === ROLES.CUSTOMER ? (
                <Link
                  to="/customer/notifications"
                  aria-label={`Notifications (${unreadCount} unread)`}
                  className="relative inline-flex h-9 w-9 items-center justify-center rounded-sm border border-border bg-background text-text-dark transition-colors hover:border-primary"
                >
                  <Bell className="h-4 w-4" aria-hidden="true" />
                  {unreadCount > 0 ? (
                    <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-primary px-1 text-[10px] font-medium text-surface">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  ) : null}
                </Link>
              ) : null}

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setAccountMenuOpen((prev) => !prev)}
                  className="inline-flex items-center gap-2 rounded-sm border border-border bg-background px-2.5 py-1.5 text-xs font-medium text-text-dark hover:border-warm-grey"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary-soft font-serif text-[11px] text-primary">
                    {initials}
                  </span>
                  <span className="hidden max-w-[140px] truncate sm:inline">
                    {user?.fullName || user?.email || activeRole}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 text-text-muted" aria-hidden="true" />
                </button>

                {accountMenuOpen ? (
                  <div className="absolute right-0 z-30 mt-1.5 w-48 rounded-sm border border-border bg-surface py-1.5 shadow-sm">
                    {activeRole === ROLES.CUSTOMER ? (
                      <>
                        <Link
                          to="/customer/profile"
                          onClick={() => setAccountMenuOpen(false)}
                          className="flex items-center gap-2 px-3.5 py-2 text-xs text-text-dark hover:bg-background"
                        >
                          <UserCircle className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                          My Profile
                        </Link>
                        <Link
                          to="/customer/notifications"
                          onClick={() => setAccountMenuOpen(false)}
                          className="flex items-center gap-2 px-3.5 py-2 text-xs text-text-dark hover:bg-background"
                        >
                          <Bell className="h-3.5 w-3.5 text-secondary" aria-hidden="true" />
                          Notifications ({unreadCount})
                        </Link>
                      </>
                    ) : activeRole === ROLES.SHOPKEEPER ? (
                      <Link
                        to="/shopkeeper/profile"
                        onClick={() => setAccountMenuOpen(false)}
                        className="flex items-center gap-2 px-3.5 py-2 text-xs text-text-dark hover:bg-background"
                      >
                        <UserCircle className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                        Shopkeeper Profile
                      </Link>
                    ) : activeRole === ROLES.ADMIN ? (
                      <Link
                        to="/admin/profile"
                        onClick={() => setAccountMenuOpen(false)}
                        className="flex items-center gap-2 px-3.5 py-2 text-xs text-text-dark hover:bg-background"
                      >
                        <UserCircle className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                        Admin Profile
                      </Link>
                    ) : null}
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="flex w-full items-center gap-2 px-3.5 py-2 text-left text-xs text-primary hover:bg-primary-soft/50"
                    >
                      <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                      Logout
                    </button>
                  </div>
                ) : null}
              </div>
            </div>
          </div>

          <main className="flex-1 p-4 sm:p-6 lg:p-8">
            {isDemoAccount ? (
              <div
                role="status"
                className="mb-5 rounded-sm border border-primary/35 bg-primary-soft/60 px-4 py-2.5 text-xs text-text-dark"
              >
                <span className="mr-2 inline-block rounded-sm bg-primary px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-surface">
                  DEMO ACCOUNT
                </span>
                {activeRole === ROLES.ADMIN
                  ? 'Read-only evaluation access: production settings, user records, complaints, and fleet mutations are blocked by the backend.'
                  : activeRole === ROLES.SHOPKEEPER
                    ? 'Evaluation counter access: shop fleet definitions are protected and operational changes are restricted to isolated demo bookings.'
                    : 'Evaluation customer access: bookings use isolated demo records and checkout payments/refunds are simulated with no real charges.'}
              </div>
            ) : null}
            {children}
          </main>
        </div>
      </div>

      <Footer />
    </div>
  );
}
