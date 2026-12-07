import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { AlertTriangle, RefreshCw, Upload, UserCircle } from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import PageHeader from '../../components/layout/PageHeader';
import {
  Button,
  ErrorMessage,
  Input,
  LoadingSpinner,
  StatusBadge,
  SuccessMessage,
} from '../../components/common';
import AadhaarDemoCard from '../../components/auth/AadhaarDemoCard';
import DrivingLicenceDemoCard from '../../components/auth/DrivingLicenceDemoCard';
import FaceVerificationDemoCard from '../../components/auth/FaceVerificationDemoCard';
import { useAuth } from '../../context/AuthContext';
import authService from '../../services/auth.service';
import { ROLES } from '../../utils/constants';
import { PHONE_REGEX, extractApiErrorMessage } from '../../utils/validators';

export default function CustomerProfilePage() {
  const { user, refreshUserProfile } = useAuth();

  const [profileUser, setProfileUser] = useState(user);
  const [isLoadingProfile, setIsLoadingProfile] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [updateError, setUpdateError] = useState('');
  const [updateSuccess, setUpdateSuccess] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Ephemeral local avatar preview only (backend User schema currently has no profilePicture field).
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState('');

  // Educational DEMO ONLY verification states (ephemeral React state only, never stored).
  const [aadhaarDemoStatus, setAadhaarDemoStatus] = useState('NOT_VERIFIED');
  const [licenceDemoStatus, setLicenceDemoStatus] = useState('NOT_VERIFIED');
  const [faceDemoStatus, setFaceDemoStatus] = useState('NOT_VERIFIED');

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    defaultValues: {
      fullName: user?.fullName || '',
      phone: user?.phone || '',
    },
  });

  const loadCustomerProfile = async () => {
    setLoadError('');
    setIsLoadingProfile(true);
    try {
      const freshUser = await authService.getCurrentUserProfile(ROLES.CUSTOMER);
      setProfileUser(freshUser);
      reset({
        fullName: freshUser?.fullName || '',
        phone: freshUser?.phone || '',
      });
    } catch (error) {
      setLoadError(extractApiErrorMessage(error, 'Unable to load customer profile.'));
    } finally {
      setIsLoadingProfile(false);
    }
  };

  useEffect(() => {
    loadCustomerProfile();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    return () => {
      if (avatarPreviewUrl) {
        URL.revokeObjectURL(avatarPreviewUrl);
      }
    };
  }, [avatarPreviewUrl]);

  const handleAvatarFileChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (avatarPreviewUrl) {
      URL.revokeObjectURL(avatarPreviewUrl);
    }
    setAvatarPreviewUrl(URL.createObjectURL(file));
  };

  const onUpdateProfileSubmit = async (formData) => {
    setUpdateError('');
    setUpdateSuccess('');
    setIsSaving(true);

    try {
      const result = await authService.updateCustomerProfile({
        fullName: formData.fullName.trim(),
        phone: formData.phone.trim(),
      });
      await refreshUserProfile(ROLES.CUSTOMER);
      setUpdateSuccess(result?.message || 'Profile updated successfully.');
    } catch (error) {
      setUpdateError(extractApiErrorMessage(error));
    } finally {
      setIsSaving(false);
    }
  };

  const displayUser = profileUser || user;
  const initials = (displayUser?.fullName || displayUser?.email || 'C')
    .trim()
    .split(/\s+/)
    .map((part) => part[0]?.toUpperCase())
    .slice(0, 2)
    .join('');

  return (
    <DashboardLayout role={ROLES.CUSTOMER}>
      <PageHeader
        eyebrow="Customer Account"
        title="Profile & Identity Verification"
        subtitle="Manage your verified account profile and review educational demo identity verification interfaces."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={loadCustomerProfile}
            disabled={isLoadingProfile}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Refresh Profile
          </Button>
        }
      />

      {isLoadingProfile && !displayUser ? (
        <LoadingSpinner fullPage label="Loading your customer profile..." />
      ) : (
        <div className="space-y-8">
          {loadError ? <ErrorMessage title="Profile Load Issue" message={loadError} /> : null}

          {/* Account Overview & Verification Badges */}
          <section className="editorial-card p-6">
            <div className="flex flex-col justify-between gap-6 border-b border-border pb-6 md:flex-row md:items-center">
              <div className="flex items-center gap-4">
                {avatarPreviewUrl ? (
                  <img
                    src={avatarPreviewUrl}
                    alt={displayUser?.fullName || 'Customer profile'}
                    className="h-16 w-16 rounded-full border border-border object-cover"
                  />
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-full border border-border bg-primary-soft font-serif text-xl text-primary">
                    {initials || <UserCircle className="h-7 w-7" aria-hidden="true" />}
                  </div>
                )}

                <div>
                  <h2 className="font-serif text-xl text-text-dark">
                    {displayUser?.fullName || 'Customer Account'}
                  </h2>
                  <p className="text-sm text-text-muted">{displayUser?.email}</p>
                  <p className="mt-0.5 text-xs text-text-muted">
                    Mobile: {displayUser?.phone || 'Not set'} &middot; Role: {displayUser?.role}
                  </p>
                </div>
              </div>

              <div>
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-sm border border-border bg-background px-3.5 py-2 text-xs font-medium text-text-dark transition-colors hover:bg-warm-grey/40">
                  <Upload className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  <span>Preview Photo</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={handleAvatarFileChange}
                  />
                </label>
                <p className="mt-1 text-[11px] text-text-muted">
                  Local preview only (no backend upload route yet)
                </p>
              </div>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-sm border border-border bg-background p-3.5">
                <p className="text-[11px] uppercase tracking-wider text-text-muted">Email Status</p>
                <div className="mt-2">
                  <StatusBadge
                    label={displayUser?.isEmailVerified ? 'Email Verified' : 'Unverified'}
                    tone={displayUser?.isEmailVerified ? 'olive' : 'primary'}
                  />
                </div>
              </div>

              <div className="rounded-sm border border-border bg-background p-3.5">
                <p className="text-[11px] uppercase tracking-wider text-text-muted">
                  Aadhaar (Demo)
                </p>
                <div className="mt-2">
                  <StatusBadge
                    label={aadhaarDemoStatus === 'VERIFIED' ? 'Verified (Demo)' : 'Not Verified'}
                    tone={aadhaarDemoStatus === 'VERIFIED' ? 'olive' : 'neutral'}
                  />
                </div>
              </div>

              <div className="rounded-sm border border-border bg-background p-3.5">
                <p className="text-[11px] uppercase tracking-wider text-text-muted">
                  Driving Licence (Demo)
                </p>
                <div className="mt-2">
                  <StatusBadge
                    label={licenceDemoStatus === 'VERIFIED' ? 'Verified (Demo)' : 'Not Verified'}
                    tone={licenceDemoStatus === 'VERIFIED' ? 'olive' : 'neutral'}
                  />
                </div>
              </div>

              <div className="rounded-sm border border-border bg-background p-3.5">
                <p className="text-[11px] uppercase tracking-wider text-text-muted">
                  Face Capture (Demo)
                </p>
                <div className="mt-2">
                  <StatusBadge
                    label={faceDemoStatus === 'VERIFIED' ? 'Captured (Demo)' : 'Not Verified'}
                    tone={faceDemoStatus === 'VERIFIED' ? 'olive' : 'neutral'}
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Permitted Profile Updates */}
          <section className="editorial-card space-y-5 p-6">
            <div className="border-b border-border pb-3">
              <h2 className="font-serif text-xl text-text-dark">Account Details</h2>
              <p className="mt-1 text-sm text-text-muted">
                Live details loaded from <code>GET /api/customer/profile</code>.
              </p>
            </div>

            <div
              role="note"
              className="flex items-start gap-2.5 rounded-sm border border-secondary/40 bg-secondary-soft px-3.5 py-3 text-xs text-text-dark"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-secondary" aria-hidden="true" />
              <div>
                <p className="font-medium">Profile Update Backend Dependency</p>
                <p className="mt-0.5 text-text-muted">
                  <code>GET /api/customer/profile</code> is live and authoritative, while{' '}
                  <code>PUT /api/customer/profile</code> and persistent avatar uploads are not yet
                  implemented in the backend. Submitting edits below honestly surfaces that missing
                  endpoint rather than faking saved changes.
                </p>
              </div>
            </div>

            {updateError ? <ErrorMessage title="Update Blocked" message={updateError} /> : null}
            {updateSuccess ? <SuccessMessage title="Saved" message={updateSuccess} /> : null}

            <form className="space-y-4" onSubmit={handleSubmit(onUpdateProfileSubmit)} noValidate>
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Full Name"
                  type="text"
                  required
                  error={errors.fullName?.message}
                  disabled={isSaving}
                  {...register('fullName', {
                    required: 'Full name is required',
                    minLength: { value: 2, message: 'Minimum 2 characters required' },
                  })}
                />

                <Input
                  label="Mobile Number"
                  type="tel"
                  required
                  error={errors.phone?.message}
                  disabled={isSaving}
                  {...register('phone', {
                    required: 'Mobile number is required',
                    pattern: {
                      value: PHONE_REGEX,
                      message: 'Phone number must be 10 to 15 digits with an optional +',
                    },
                  })}
                />
              </div>

              <Input
                label="Email Address"
                type="email"
                value={displayUser?.email || ''}
                disabled
                helperText="Verified login email cannot be edited directly here."
              />

              <div className="flex justify-end">
                <Button type="submit" variant="primary" loading={isSaving}>
                  Save Profile Changes
                </Button>
              </div>
            </form>
          </section>

          {/* Educational DEMO ONLY Identity Verification Section */}
          <div className="space-y-4">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-primary">
                Educational College Project Module
              </p>
              <h2 className="mt-1 font-serif text-2xl text-text-dark">
                Identity Verification Interfaces (Demo Only)
              </h2>
              <p className="mt-1 text-sm text-text-muted">
                All three verification widgets below are visual demonstrations only. No Aadhaar,
                driving licence, or face capture image is sent to external government/biometric
                services or permanently saved.
              </p>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <AadhaarDemoCard status={aadhaarDemoStatus} onStatusChange={setAadhaarDemoStatus} />
              <DrivingLicenceDemoCard
                status={licenceDemoStatus}
                onStatusChange={setLicenceDemoStatus}
              />
            </div>

            <FaceVerificationDemoCard status={faceDemoStatus} onStatusChange={setFaceDemoStatus} />
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
