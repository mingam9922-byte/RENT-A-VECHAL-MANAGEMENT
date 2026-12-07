import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import PublicLayout from '../layouts/PublicLayout';
import Button from '../components/common/Button';
import { useAuth } from '../context/AuthContext';
import { ROLE_HOME_ROUTES } from '../utils/constants';

export default function UnauthorizedPage() {
  const { isAuthenticated, role } = useAuth();
  const safeHome = isAuthenticated && role ? ROLE_HOME_ROUTES[role] || '/' : '/';

  return (
    <PublicLayout>
      <div className="editorial-container flex flex-col items-center justify-center py-20 text-center">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-sm border border-primary/30 bg-primary-soft text-primary">
          <ShieldAlert className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="font-serif text-3xl text-text-dark">Access Restricted</h1>
        <p className="mt-2 max-w-md text-sm text-text-muted">
          Your current account role does not have access to view this portal section.
        </p>
        <div className="mt-6 flex gap-3">
          <Link to={safeHome}>
            <Button variant="primary">Go to Allowed Home</Button>
          </Link>
          <Link to="/">
            <Button variant="outline">Public Homepage</Button>
          </Link>
        </div>
      </div>
    </PublicLayout>
  );
}
