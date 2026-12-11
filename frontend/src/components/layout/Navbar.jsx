import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Bike, LogOut, Menu, UserCircle, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ROLE_HOME_ROUTES, ROLES } from '../../utils/constants';
import Button from '../common/Button';

export default function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { isAuthenticated, isDemoAccount, user, role, logout } = useAuth();
  const navigate = useNavigate();

  const dashboardPath = role ? ROLE_HOME_ROUTES[role] || '/' : '/';

  const handleLogout = async () => {
    await logout();
    setMobileOpen(false);
    navigate('/');
  };

  const navLinkClass = ({ isActive }) =>
    [
      'text-sm font-medium transition-colors duration-150',
      isActive ? 'text-primary' : 'text-text-muted hover:text-text-dark',
    ].join(' ');

  const hashLinkClass =
    'text-sm font-medium text-text-muted transition-colors duration-150 hover:text-text-dark';

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur-sm">
      <div className="editorial-container flex h-16 items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-2.5 text-text-dark">
          <span className="flex h-9 w-9 items-center justify-center rounded-sm border border-border bg-surface text-primary">
            <Bike className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="leading-tight">
            <span className="block font-serif text-lg font-normal text-text-dark">VeloRent</span>
            <span className="hidden text-[11px] text-text-muted sm:block">Two-Wheeler Rentals</span>
          </div>
        </Link>

        <nav className="hidden items-center gap-6 lg:flex" aria-label="Primary navigation">
          <NavLink to="/" end className={navLinkClass}>
            Home
          </NavLink>
          <NavLink to="/vehicles" className={navLinkClass}>
            Explore Vehicles
          </NavLink>
          <Link to="/#about" className={hashLinkClass}>
            About Us
          </Link>
          <Link to="/#shop-location" className={hashLinkClass}>
            Contact
          </Link>
          {isAuthenticated ? (
            <NavLink to={dashboardPath} className={navLinkClass}>
              Dashboard
            </NavLink>
          ) : null}
          {isAuthenticated && role === ROLES.CUSTOMER ? (
            <NavLink to="/customer/profile" className={navLinkClass}>
              Profile
            </NavLink>
          ) : null}
        </nav>

        <div className="hidden items-center gap-3 lg:flex">
          {isAuthenticated ? (
            <>
              {isDemoAccount ? (
                <span className="inline-flex items-center rounded-sm border border-primary/40 bg-primary-soft px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-primary">
                  DEMO ACCOUNT
                </span>
              ) : null}
              <Link
                to={role === ROLES.CUSTOMER ? '/customer/profile' : dashboardPath}
                className="inline-flex items-center gap-1.5 text-sm text-text-muted hover:text-text-dark"
              >
                <UserCircle className="h-4 w-4 text-primary" aria-hidden="true" />
                {user?.fullName || user?.email || role}
              </Link>
              <Button variant="outline" size="sm" onClick={handleLogout}>
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Sign out
              </Button>
            </>
          ) : (
            <>
              <Link to="/login">
                <Button variant="ghost" size="sm">
                  Login
                </Button>
              </Link>
              <Link to="/register">
                <Button variant="primary" size="sm">
                  Register
                </Button>
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-label="Toggle navigation menu"
          className="inline-flex h-10 w-10 items-center justify-center rounded-sm border border-border bg-surface text-text-dark lg:hidden"
        >
          {mobileOpen ? (
            <X className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Menu className="h-5 w-5" aria-hidden="true" />
          )}
        </button>
      </div>

      {mobileOpen ? (
        <div className="border-t border-border bg-surface px-4 py-4 lg:hidden">
          <nav className="flex flex-col gap-3" aria-label="Mobile navigation">
            <NavLink to="/" end onClick={() => setMobileOpen(false)} className={navLinkClass}>
              Home
            </NavLink>
            <NavLink to="/vehicles" onClick={() => setMobileOpen(false)} className={navLinkClass}>
              Explore Vehicles
            </NavLink>
            <Link to="/#about" onClick={() => setMobileOpen(false)} className={hashLinkClass}>
              About Us
            </Link>
            <Link
              to="/#shop-location"
              onClick={() => setMobileOpen(false)}
              className={hashLinkClass}
            >
              Contact
            </Link>
            {isAuthenticated ? (
              <>
                {isDemoAccount ? (
                  <span className="inline-flex w-fit items-center rounded-sm border border-primary/40 bg-primary-soft px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-primary">
                    DEMO ACCOUNT
                  </span>
                ) : null}
                <NavLink
                  to={dashboardPath}
                  onClick={() => setMobileOpen(false)}
                  className={navLinkClass}
                >
                  Dashboard
                </NavLink>
                {role === ROLES.CUSTOMER ? (
                  <NavLink
                    to="/customer/profile"
                    onClick={() => setMobileOpen(false)}
                    className={navLinkClass}
                  >
                    Profile
                  </NavLink>
                ) : null}
                <Button variant="outline" size="sm" fullWidth onClick={handleLogout}>
                  Sign out
                </Button>
              </>
            ) : (
              <div className="flex flex-col gap-2 pt-2">
                <Link to="/login" onClick={() => setMobileOpen(false)}>
                  <Button variant="outline" size="sm" fullWidth>
                    Login
                  </Button>
                </Link>
                <Link to="/register" onClick={() => setMobileOpen(false)}>
                  <Button variant="primary" size="sm" fullWidth>
                    Register
                  </Button>
                </Link>
              </div>
            )}
          </nav>
        </div>
      ) : null}
    </header>
  );
}
