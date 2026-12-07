import { NavLink } from 'react-router-dom';
import {
  BarChart3,
  Bike,
  CalendarCheck,
  CreditCard,
  History,
  LayoutDashboard,
  LifeBuoy,
  MessageSquareWarning,
  QrCode,
  Settings,
  UserCircle,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { ROLES } from '../../utils/constants';

const SIDEBAR_ITEMS_BY_ROLE = {
  [ROLES.CUSTOMER]: [
    { to: '/customer/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/customer/bookings', label: 'My Bookings', icon: CalendarCheck },
    { to: '/customer/history', label: 'Rental History', icon: History },
    { to: '/customer/profile', label: 'Profile', icon: UserCircle },
    { to: '/customer/support', label: 'Support', icon: LifeBuoy },
  ],
  [ROLES.SHOPKEEPER]: [
    { to: '/shopkeeper/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/shopkeeper/bookings', label: 'Bookings', icon: CalendarCheck },
    { to: '/shopkeeper/qr-scanner', label: 'QR Scanner', icon: QrCode },
    { to: '/shopkeeper/vehicles', label: 'Vehicles', icon: Bike },
    { to: '/shopkeeper/maintenance', label: 'Maintenance', icon: Wrench },
  ],
  [ROLES.ADMIN]: [
    { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/admin/customers', label: 'Customers', icon: Users },
    { to: '/admin/vehicles', label: 'Vehicles', icon: Bike },
    { to: '/admin/bookings', label: 'Bookings', icon: CalendarCheck },
    { to: '/admin/payments', label: 'Payments', icon: CreditCard },
    { to: '/admin/complaints', label: 'Complaints', icon: MessageSquareWarning },
    { to: '/admin/reports', label: 'Reports', icon: BarChart3 },
    { to: '/admin/settings', label: 'Settings', icon: Settings },
  ],
};

export default function Sidebar({ role = ROLES.CUSTOMER, isOpen = false, onClose }) {
  const items = SIDEBAR_ITEMS_BY_ROLE[role] || SIDEBAR_ITEMS_BY_ROLE[ROLES.CUSTOMER];

  const linkClass = ({ isActive }) =>
    [
      'flex items-center gap-3 rounded-sm px-3 py-2.5 text-sm font-medium transition-colors duration-150',
      isActive
        ? 'bg-primary-soft text-primary border border-primary/20'
        : 'text-text-muted hover:bg-background hover:text-text-dark border border-transparent',
    ].join(' ');

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="space-y-6">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-text-muted">Workspace</p>
            <p className="text-sm font-medium text-text-dark">{role} Portal</p>
          </div>
          {onClose ? (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close sidebar"
              className="rounded-sm p-1 text-text-muted hover:bg-background lg:hidden"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : null}
        </div>

        <nav className="flex flex-col gap-1" aria-label="Sidebar navigation">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink key={item.to} to={item.to} className={linkClass} onClick={onClose}>
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="rounded-sm border border-border bg-background p-3 text-xs text-text-muted">
        Single-shop operations console. Navigation previews role routes from Step 1.
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden w-64 shrink-0 border-r border-border bg-surface lg:block">
        {sidebarContent}
      </aside>

      {isOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-text-dark/40" onClick={onClose} aria-hidden="true" />
          <aside className="relative z-10 w-64 max-w-[85vw] border-r border-border bg-surface">
            {sidebarContent}
          </aside>
        </div>
      ) : null}
    </>
  );
}
