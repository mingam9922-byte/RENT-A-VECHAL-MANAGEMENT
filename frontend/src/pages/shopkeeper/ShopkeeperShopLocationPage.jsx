import DashboardLayout from '../../components/layout/DashboardLayout';
import PageHeader from '../../components/layout/PageHeader';
import { ShopLocation } from '../../components/common';
import { ROLES } from '../../utils/constants';

export default function ShopkeeperShopLocationPage() {
  return (
    <DashboardLayout role={ROLES.SHOPKEEPER}>
      <PageHeader
        eyebrow="Single Rental Shop"
        title="Shop Location & Pickup Desk"
        subtitle="Configured single-shop address and Google Maps navigation link shared across customer confirmations."
      />
      <ShopLocation />
    </DashboardLayout>
  );
}
