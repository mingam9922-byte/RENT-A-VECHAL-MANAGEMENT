import { useEffect, useState } from 'react';
import { RefreshCw, UserCircle } from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import PageHeader from '../../components/layout/PageHeader';
import {
  Button,
  ErrorMessage,
  LoadingSpinner,
  StatusBadge,
} from '../../components/common';
import shopkeeperService from '../../services/shopkeeper.service';
import { ROLES } from '../../utils/constants';
import { extractApiErrorMessage } from '../../utils/validators';

export default function ShopkeeperProfilePage() {
  const [profile, setProfile] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const loadProfile = async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const res = await shopkeeperService.getProfile();
      setProfile(res?.data?.user ?? null);
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Unable to load shopkeeper profile.'));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadProfile();
  }, []);

  return (
    <DashboardLayout role={ROLES.SHOPKEEPER}>
      <PageHeader
        eyebrow="Authorized Staff Account"
        title="Shopkeeper Profile"
        subtitle="Single-shop desk operator credentials verified via backend JWT session."
        actions={
          <Button variant="outline" size="sm" onClick={loadProfile} disabled={isLoading}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </Button>
        }
      />

      {errorMessage ? <ErrorMessage title="Load Error" message={errorMessage} /> : null}

      {isLoading ? (
        <LoadingSpinner fullPage label="Loading profile..." />
      ) : profile ? (
        <section className="editorial-card max-w-2xl space-y-5 p-6">
          <div className="flex items-center gap-4 border-b border-border pb-4">
            <span className="flex h-14 w-14 items-center justify-center rounded-full border border-border bg-primary-soft text-primary">
              <UserCircle className="h-8 w-8" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-serif text-xl text-text-dark">{profile.fullName}</h2>
              <p className="text-sm text-text-muted">{profile.email}</p>
            </div>
          </div>

          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-text-muted">Role</dt>
              <dd className="mt-1">
                <StatusBadge label={profile.role} tone="olive" />
              </dd>
            </div>
            <div>
              <dt className="text-xs text-text-muted">Account Status</dt>
              <dd className="mt-1">
                <StatusBadge
                  label={profile.isActive ? 'Active Operator' : 'Inactive'}
                  tone={profile.isActive ? 'olive' : 'primary'}
                />
              </dd>
            </div>
            <div>
              <dt className="text-xs text-text-muted">Mobile Number</dt>
              <dd className="mt-1 font-medium text-text-dark">{profile.phone || 'Not provided'}</dd>
            </div>
            <div>
              <dt className="text-xs text-text-muted">Email Verification</dt>
              <dd className="mt-1 font-medium text-text-dark">
                {profile.isEmailVerified ? 'Verified' : 'Pending'}
              </dd>
            </div>
          </dl>
        </section>
      ) : null}
    </DashboardLayout>
  );
}
