import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bike } from 'lucide-react';
import Button from '../common/Button';
import Modal from '../common/Modal';

export default function Footer() {
  const [activePolicy, setActivePolicy] = useState(null);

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
              Rent a Vehicle Management System for single-shop Indian bikes and scooters, featuring
              transparent deposits and QR-verified counter pickup.
            </p>
          </div>

          <div>
            <h3 className="mb-3 text-sm font-medium text-text-dark">Quick Links</h3>
            <ul className="space-y-2 text-sm text-text-muted">
              <li>
                <Link to="/" className="hover:text-text-dark">
                  Home
                </Link>
              </li>
              <li>
                <Link to="/vehicles" className="hover:text-text-dark">
                  Explore Vehicles
                </Link>
              </li>
              <li>
                <Link to="/#how-it-works" className="hover:text-text-dark">
                  How It Works
                </Link>
              </li>
              <li>
                <Link to="/#about" className="hover:text-text-dark">
                  About Us
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="mb-3 text-sm font-medium text-text-dark">Customer Support &amp; Portals</h3>
            <ul className="space-y-2 text-sm text-text-muted">
              <li>
                <Link to="/customer/support" className="hover:text-text-dark">
                  Customer Support Portal
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-text-dark">
                  Customer Login
                </Link>
              </li>
              <li>
                <Link to="/shopkeeper/login" className="hover:text-text-dark">
                  Shopkeeper Login
                </Link>
              </li>
              <li>
                <Link to="/admin/login" className="hover:text-text-dark">
                  Admin Login
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="mb-3 text-sm font-medium text-text-dark">Shop Contact &amp; Policies</h3>
            <p className="text-sm leading-relaxed text-text-muted">
              Pickup counter address and Google Maps directions are loaded live in the{' '}
              <Link to="/#shop-location" className="text-primary hover:underline">
                Shop Location
              </Link>{' '}
              section.
            </p>
            <div className="mt-3 flex flex-wrap gap-3 text-xs">
              <button
                type="button"
                onClick={() => setActivePolicy('terms')}
                className="font-medium text-text-dark underline hover:text-primary"
              >
                Terms &amp; Conditions
              </button>
              <button
                type="button"
                onClick={() => setActivePolicy('privacy')}
                className="font-medium text-text-dark underline hover:text-primary"
              >
                Privacy Policy
              </button>
            </div>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-start justify-between gap-3 border-t border-border pt-6 text-xs text-text-muted sm:flex-row sm:items-center">
          <p>&copy; {new Date().getFullYear()} VeloRent — Rent a Vehicle Management System.</p>
          <p>Step 3: Customer Website &amp; Vehicle Browsing</p>
        </div>
      </div>

      <Modal
        isOpen={Boolean(activePolicy)}
        onClose={() => setActivePolicy(null)}
        title={activePolicy === 'terms' ? 'Terms & Conditions' : 'Privacy Policy'}
        footer={
          <Button variant="primary" size="sm" onClick={() => setActivePolicy(null)}>
            Close
          </Button>
        }
      >
        {activePolicy === 'terms' ? (
          <div className="space-y-3 text-sm leading-relaxed text-text-muted">
            <p>
              Rentals are subject to backend vehicle availability, valid customer account
              verification, refundable security deposit terms, and QR-verified pickup and return at
              our single rental shop desk.
            </p>
            <p>
              Vehicles undergoing maintenance or currently rented cannot be reserved. Late returns,
              fuel adjustments, and post-return damage deductions follow shop inspection rules.
            </p>
          </div>
        ) : (
          <div className="space-y-3 text-sm leading-relaxed text-text-muted">
            <p>
              Account authentication details (name, email, phone) are used strictly to manage your
              vehicle rentals, booking notifications, and desk pickup verification.
            </p>
            <p>
              Aadhaar, driving licence, and face-capture modules shown in Customer Profile are
              educational UI demonstrations only and are not stored or sent to external agencies.
            </p>
          </div>
        )}
      </Modal>
    </footer>
  );
}
