import { Link } from 'react-router-dom';
import PublicLayout from '../layouts/PublicLayout';
import Button from '../components/common/Button';

export default function NotFoundPage() {
  return (
    <PublicLayout>
      <div className="editorial-container flex flex-col items-center justify-center py-20 text-center">
        <p className="text-xs font-medium uppercase tracking-wider text-primary">404</p>
        <h1 className="mt-2 font-serif text-3xl text-text-dark">Page Not Found</h1>
        <p className="mt-2 max-w-md text-sm text-text-muted">
          The page you requested does not exist in this application.
        </p>
        <div className="mt-6">
          <Link to="/">
            <Button variant="primary">Return Home</Button>
          </Link>
        </div>
      </div>
    </PublicLayout>
  );
}
