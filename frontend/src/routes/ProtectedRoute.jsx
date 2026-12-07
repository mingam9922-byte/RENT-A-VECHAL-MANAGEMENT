import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { ROLE_HOME_ROUTES, ROLE_LOGIN_ROUTES, ROLES } from '../utils/constants';

/**
 * Shared route guard for authenticated and role-scoped portals.
 * - Unauthenticated users are redirected to the portal's designated login page.
 * - Authenticated users with a different role are redirected to their authorized dashboard.
 * Backend JWT authorization remains the authoritative security boundary.
 */
export default function ProtectedRoute({ allowedRoles = [], loginPath = '/login' }) {
  const { isAuthenticated, isLoading, role } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <LoadingSpinner fullPage label="Verifying your session..." />;
  }

  if (!isAuthenticated) {
    return <Navigate to={loginPath} replace state={{ from: location }} />;
  }

  if (Array.isArray(allowedRoles) && allowedRoles.length > 0 && !allowedRoles.includes(role)) {
    const authorizedHome = ROLE_HOME_ROUTES[role] || '/unauthorized';
    return <Navigate to={authorizedHome} replace />;
  }

  return <Outlet />;
}

export function CustomerProtectedRoute() {
  return (
    <ProtectedRoute
      allowedRoles={[ROLES.CUSTOMER]}
      loginPath={ROLE_LOGIN_ROUTES[ROLES.CUSTOMER]}
    />
  );
}

export function ShopkeeperProtectedRoute() {
  return (
    <ProtectedRoute
      allowedRoles={[ROLES.SHOPKEEPER]}
      loginPath={ROLE_LOGIN_ROUTES[ROLES.SHOPKEEPER]}
    />
  );
}

export function AdminProtectedRoute() {
  return (
    <ProtectedRoute
      allowedRoles={[ROLES.ADMIN]}
      loginPath={ROLE_LOGIN_ROUTES[ROLES.ADMIN]}
    />
  );
}
