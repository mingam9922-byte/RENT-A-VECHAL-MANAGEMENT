import { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import PageHeader from '../../components/layout/PageHeader';
import {
  Button,
  ErrorMessage,
  Input,
  ShopLocation,
  SuccessMessage,
} from '../../components/common';
import shopService from '../../services/shop.service';
import adminService from '../../services/admin.service';
import { ROLES } from '../../utils/constants';
import { extractApiErrorMessage } from '../../utils/validators';

export default function AdminShopLocationPage() {
  const [shopName, setShopName] = useState('');
  const [address, setAddress] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    async function loadCurrent() {
      try {
        const res = await shopService.getShopLocation();
        const loc = res?.data?.location;
        if (loc) {
          setShopName(loc.shopName || '');
          setAddress(loc.address || '');
          setLatitude(String(loc.latitude ?? ''));
          setLongitude(String(loc.longitude ?? ''));
        }
      } catch {
        // Handled by ShopLocation card
      }
    }
    loadCurrent();
  }, []);

  const handleUpdateLocation = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');
    setIsSaving(true);
    try {
      const res = await adminService.updateShopLocation({
        shopName: shopName.trim(),
        address: address.trim(),
        latitude: Number(latitude),
        longitude: Number(longitude),
      });
      setSuccessMessage(res?.message || 'Single rental shop location updated and audited.');
      setRefreshKey((k) => k + 1);
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Unable to update shop location.'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <DashboardLayout role={ROLES.ADMIN}>
      <PageHeader
        eyebrow="Single Rental Shop"
        title="Shop Location Management"
        subtitle="Update the single rental shop name, full street address (including city/PIN), and Google Maps coordinates."
      />

      <div className="space-y-8">
        <section className="editorial-card space-y-4 p-6">
          <h2 className="font-serif text-lg text-text-dark">Edit Shop Location</h2>
          {errorMessage ? <ErrorMessage title="Update Error" message={errorMessage} /> : null}
          {successMessage ? <SuccessMessage title="Saved" message={successMessage} /> : null}

          <form className="space-y-4" onSubmit={handleUpdateLocation}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Shop Name"
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                required
              />
              <Input
                label="Full Address (Street, City, State, PIN)"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                required
              />
              <Input
                label="Latitude"
                type="number"
                step="any"
                value={latitude}
                onChange={(e) => setLatitude(e.target.value)}
                required
              />
              <Input
                label="Longitude"
                type="number"
                step="any"
                value={longitude}
                onChange={(e) => setLongitude(e.target.value)}
                required
              />
            </div>
            <Button type="submit" variant="primary" size="sm" loading={isSaving}>
              <Save className="h-4 w-4" aria-hidden="true" />
              Save Shop Location
            </Button>
          </form>
        </section>

        <ShopLocation key={refreshKey} />
      </div>
    </DashboardLayout>
  );
}
