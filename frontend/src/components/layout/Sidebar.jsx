import { NavLink, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  BarChart3,
  Bell,
  Bike,
  CalendarCheck,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock3,
  CreditCard,
  History,
  KeyRound,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  MapPin,
  MessageSquareWarning,
  QrCode,
  RefreshCw,
  RotateCcw,
  Settings,
  ShieldCheck,
  UserCircle,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ROLES } from '../../utils/constants';

const SIDEBAR_ITEMS_BY_ROLE = {
  [ROLES.CUSTOMER]: [
    { to: '/customer/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/customer/bookings', label: 'My Bookings', icon: CalendarCheck },
    { to: '/customer/active-rental', label: 'Active Rental', icon: Bike },
    { to: '/customer/history', label: 'Booking History', icon: History },
    { to: '/customer/payment-history', label: 'Payment History', icon: CreditCard },
    { to: '/customer/security-deposit', label: 'Security Deposit', icon: ShieldCheck },
    { to: '/customer/support', label: 'Complaints & Support', icon: LifeBuoy },
    { to: '/customer/notifications', label: 'Notifications', icon: Bell },
    { to: '/customer/profile', label: 'My Profile', icon: UserCircle },
  ],
  [ROLES.SHOPKEEPER]: [
    { to: '/shopkeeper/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/shopkeeper/vehicles', label: 'Vehicle Management', icon: Bike },
    { to: '/shopkeeper/maintenance', label: 'Vehicle Maintenance', icon: Wrench },
    { to: '/shopkeeper/availability', label: 'Vehicle Availability', icon: CalendarClock },
    { to: '/shopkeeper/bookings', label: 'Upcoming Bookings', icon: CalendarCheck },
    { to: '/shopkeeper/qr-scanner', label: 'QR Code Scanner', icon: QrCode },
    { to: '/shopkeeper/pickup', label: 'Pickup Management', icon: KeyRound },
    { to: '/shopkeeper/active-rentals', label: 'Active Rentals', icon: Clock3 },
    { to: '/shopkeeper/returns', label: 'Return Management', icon: RotateCcw },
    { to: '/shopkeeper/damage-inspection', label: 'Damage Inspection', icon: ClipboardCheck },
    { to: '/shopkeeper/late-returns', label: 'Late Return & Penalties', icon: AlertTriangle },
    { to: '/shopkeeper/deposits', label: 'Security Deposit', icon: ShieldCheck },
    { to: '/shopkeeper/complaints', label: 'Customer Complaints', icon: MessageSquareWarning },
    { to: '/shopkeeper/vehicle-history', label: 'Vehicle History', icon: History },
    { to: '/shopkeeper/shop-location', label: 'Shop Location', icon: MapPin },
    { to: '/shopkeeper/profile', label: 'Profile', icon: UserCircle },
  ],
  [ROLES.ADMIN]: [
    { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/admin/customers', label: 'Customer Management', icon: Users },
    { to: '/admin/shopkeepers', label: 'Shopkeeper Management', icon: KeyRound },
    { to: '/admin/vehicles', label: 'Vehicle Management', icon: Bike },
    { to: '/admin/availability', label: 'Vehicle Availability', icon: CalendarClock },
    { to: '/admin/bookings', label: 'Booking Management', icon: CalendarCheck },
    { to: '/admin/active-rentals', label: 'Active Rentals', icon: Clock3 },
    { to: '/admin/returns', label: 'Return Management', icon: RotateCcw },
    { to: '/admin/inspections', label: 'Damage & Inspection', icon: ClipboardCheck },
    { to: '/admin/payments', label: 'Payment Management', icon: CreditCard },
    { to: '/admin/deposits', label: 'Security Deposit', icon: ShieldCheck },
    { to: '/admin/refunds', label: 'Refund Management', icon: RefreshCw },
    { to: '/admin/penalties', label: 'Late Penalties', icon: AlertTriangle },
    { to: '/admin/complaints', label: 'Complaints & Support', icon: MessageSquareWarning },
    { to: '/admin/maintenance', label: 'Vehicle Maintenance', icon: Wrench },
    { to: '/admin/vehicle-history', label: 'Vehicle History', icon: History },
    { to: '/admin/shop-location', label: 'Shop Location', icon: MapPin },
    { to: '/admin/reports', label: 'Reports & Analytics', icon: BarChart3 },
    { to: '/admin/settings', label: 'System Settings', icon: Settings },
    { to: '/admin/audit-logs', label: 'Audit Logs', icon: ShieldCheck },
    { to: '/admin/profile', label: 'Admin Profile', icon: UserCircle },
  ],
};

export default function Sidebar({
  role = ROLES.CUSTOMER,
  isOpen = false,
  collapsed = false,
  onToggleCollapse,
  onClose,
}) {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const items = SIDEBAR_ITEMS_BY_ROLE[role] || SIDEBAR_ITEMS_BY_ROLE[ROLES.CUSTOMER];

  const handleLogout = async () => {
    await logout();
    onClose?.();
    navigate('/');
  };

  const linkClass = ({ isActive }) =>
    [
      'flex items-center gap-3 rounded-sm px-3 py-2 text-sm font-medium transition-colors duration-150',
      collapsed ? 'justify-center px-2' : '',
      isActive
        ? 'bg-primary-soft text-primary border border-primary/20'
        : 'text-text-muted hover:bg-background hover:text-text-dark border border-transparent',
    ]
      .filter(Boolean)
      .join(' ');

  const renderSidebarContent = (isMobile = false) => {
    const showText = isMobile || !collapsed;

    return (
      <div className="flex h-full flex-col justify-between p-4">
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-3">
            {showText ? (
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-wider text-text-muted">Portal</p>
                <p className="truncate text-sm font-medium text-text-dark">{role} Workspace</p>
              </div>
            ) : null}

            {isMobile ? (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close sidebar"
                className="rounded-sm p-1 text-text-muted hover:bg-background"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : onToggleCollapse ? (
              <button
                type="button"
                onClick={onToggleCollapse}
                aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                className="rounded-sm border border-border bg-background p-1.5 text-text-muted hover:text-text-dark"
              >
                {collapsed ? (
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            ) : null}
          </div>

          <nav className="flex flex-col gap-1" aria-label="Portal navigation">
            {items.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  title={!showText ? item.label : undefined}
                  className={linkClass}
                  onClick={isMobile ? onClose : undefined}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {showText ? <span className="truncate">{item.label}</span> : null}
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div className="mt-4 border-t border-border pt-3">
          <button
            type="button"
            onClick={handleLogout}
            title={!showText ? 'Logout' : undefined}
            className={[
              'flex w-full items-center gap-3 rounded-sm border border-transparent px-3 py-2 text-sm font-medium text-text-muted transition-colors hover:bg-primary-soft/60 hover:text-primary',
              !showText ? 'justify-center px-2' : '',
            ].join(' ')}
          >
            <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
            {showText ? <span>Logout</span> : null}
          </button>
        </div>
      </div>
    );
  };

  return (
    <>
      <aside
        className={`hidden shrink-0 border-r border-border bg-surface transition-[width] duration-200 lg:block ${
          collapsed ? 'w-20' : 'w-64'
        }`}
      >
        {renderSidebarContent(false)}
      </aside>

      {isOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-text-dark/40" onClick={onClose} aria-hidden="true" />
          <aside className="relative z-10 w-64 max-w-[85vw] overflow-y-auto border-r border-border bg-surface">
            {renderSidebarContent(true)}
          </aside>
        </div>
      ) : null}
    </>
  );
}
