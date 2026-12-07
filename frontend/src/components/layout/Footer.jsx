import { Link } from 'react-router-dom';
import { Bike } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="border-t border-border bg-surface">
      <div className="editorial-container py-10">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-text-dark">
              <Bike className="h-5 w-5 text-primary" aria-hidden="true" />
              <span className="font-serif text-lg">VeloRent</span>
            </div>
            <p className="text-sm leading-relaxed text-text-muted">
              Single-shop two-wheeler rental platform for curated city scooters and commuter bikes,
              with transparent deposits and QR-verified handover.
            </p>
          </div>

          <div>
            <h3 className="mb-3 text-sm font-medium text-text-dark">Explore</h3>
            <ul className="space-y-2 text-sm text-text-muted">
              <li>
                <Link to="/" className="hover:text-text-dark">
                  Home
                </Link>
              </li>
              <li>
                <Link to="/vehicles" className="hover:text-text-dark">
                  Browse Vehicles
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-text-dark">
                  Customer Login
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="mb-3 text-sm font-medium text-text-dark">Rental Portals</h3>
            <ul className="space-y-2 text-sm text-text-muted">
              <li>
                <Link to="/customer/dashboard" className="hover:text-text-dark">
                  Customer Portal
                </Link>
              </li>
              <li>
                <Link to="/shopkeeper/dashboard" className="hover:text-text-dark">
                  Shopkeeper Desk
                </Link>
              </li>
              <li>
                <Link to="/admin/dashboard" className="hover:text-text-dark">
                  Admin Console
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="mb-3 text-sm font-medium text-text-dark">Rental Desk</h3>
            <p className="text-sm leading-relaxed text-text-muted">
              Daily pickup hours: 8:00 AM – 8:00 PM
              <br />
              Single-location city fleet pickup &amp; drop-off.
            </p>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-start justify-between gap-3 border-t border-border pt-6 text-xs text-text-muted sm:flex-row sm:items-center">
          <p>&copy; {new Date().getFullYear()} VeloRent — Rent a Vehicle Management System.</p>
          <p>Frontend Step 1 Design System Preview</p>
        </div>
      </div>
    </footer>
  );
}
