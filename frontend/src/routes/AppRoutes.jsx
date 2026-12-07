import { Suspense, lazy } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import LoadingSpinner from '../components/common/LoadingSpinner';
import {
  AdminProtectedRoute,
  CustomerProtectedRoute,
  ShopkeeperProtectedRoute,
} from './ProtectedRoute';

// Eager primary landing route for fast initial paint
import HomePage from '../pages/public/HomePage';

// Lazy-loaded Public pages
const VehiclesPage = lazy(() => import('../pages/public/VehiclesPage'));
const VehicleDetailPage = lazy(() => import('../pages/public/VehicleDetailPage'));

// Lazy-loaded Auth pages
const LoginPage = lazy(() => import('../pages/auth/LoginPage'));
const ShopkeeperLoginPage = lazy(() => import('../pages/auth/ShopkeeperLoginPage'));
const AdminLoginPage = lazy(() => import('../pages/auth/AdminLoginPage'));
const RegisterPage = lazy(() => import('../pages/auth/RegisterPage'));
const VerifyEmailPage = lazy(() => import('../pages/auth/VerifyEmailPage'));
const ForgotPasswordPage = lazy(() => import('../pages/auth/ForgotPasswordPage'));

// Lazy-loaded Customer pages
const CustomerDashboardPage = lazy(() => import('../pages/customer/CustomerDashboardPage'));
const CustomerBookingsPage = lazy(() => import('../pages/customer/CustomerBookingsPage'));
const BookingDetailsPage = lazy(() => import('../pages/customer/BookingDetailsPage'));
const ActiveRentalPage = lazy(() => import('../pages/customer/ActiveRentalPage'));
const CustomerHistoryPage = lazy(() => import('../pages/customer/CustomerHistoryPage'));
const PaymentHistoryPage = lazy(() => import('../pages/customer/PaymentHistoryPage'));
const SecurityDepositPage = lazy(() => import('../pages/customer/SecurityDepositPage'));
const CustomerSupportPage = lazy(() => import('../pages/customer/CustomerSupportPage'));
const NotificationsPage = lazy(() => import('../pages/customer/NotificationsPage'));
const CustomerProfilePage = lazy(() => import('../pages/customer/CustomerProfilePage'));
const BookingPage = lazy(() => import('../pages/customer/BookingPage'));
const CheckoutPage = lazy(() => import('../pages/customer/CheckoutPage'));
const BookingConfirmationPage = lazy(() => import('../pages/customer/BookingConfirmationPage'));

// Lazy-loaded Shopkeeper pages
const ShopkeeperDashboardPage = lazy(() => import('../pages/shopkeeper/ShopkeeperDashboardPage'));
const ShopkeeperVehiclesPage = lazy(() => import('../pages/shopkeeper/ShopkeeperVehiclesPage'));
const ShopkeeperAvailabilityPage = lazy(() => import('../pages/shopkeeper/ShopkeeperAvailabilityPage'));
const ShopkeeperBookingsPage = lazy(() => import('../pages/shopkeeper/ShopkeeperBookingsPage'));
const ShopkeeperQrScannerPage = lazy(() => import('../pages/shopkeeper/ShopkeeperQrScannerPage'));
const ShopkeeperPickupPage = lazy(() => import('../pages/shopkeeper/ShopkeeperPickupPage'));
const ShopkeeperActiveRentalsPage = lazy(() => import('../pages/shopkeeper/ShopkeeperActiveRentalsPage'));
const ShopkeeperReturnsPage = lazy(() => import('../pages/shopkeeper/ShopkeeperReturnsPage'));
const ShopkeeperDamageInspectionPage = lazy(() =>
  import('../pages/shopkeeper/ShopkeeperDamageInspectionPage')
);
const ShopkeeperLateReturnsPage = lazy(() => import('../pages/shopkeeper/ShopkeeperLateReturnsPage'));
const ShopkeeperDepositsPage = lazy(() => import('../pages/shopkeeper/ShopkeeperDepositsPage'));
const ShopkeeperComplaintsPage = lazy(() => import('../pages/shopkeeper/ShopkeeperComplaintsPage'));
const ShopkeeperVehicleHistoryPage = lazy(() =>
  import('../pages/shopkeeper/ShopkeeperVehicleHistoryPage')
);
const ShopkeeperShopLocationPage = lazy(() => import('../pages/shopkeeper/ShopkeeperShopLocationPage'));
const ShopkeeperProfilePage = lazy(() => import('../pages/shopkeeper/ShopkeeperProfilePage'));
const ShopkeeperMaintenancePage = lazy(() => import('../pages/shopkeeper/ShopkeeperMaintenancePage'));

// Lazy-loaded Admin pages
const AdminDashboardPage = lazy(() => import('../pages/admin/AdminDashboardPage'));
const AdminCustomersPage = lazy(() => import('../pages/admin/AdminCustomersPage'));
const AdminCustomerDetailPage = lazy(() => import('../pages/admin/AdminCustomerDetailPage'));
const AdminShopkeepersPage = lazy(() => import('../pages/admin/AdminShopkeepersPage'));
const AdminVehiclesPage = lazy(() => import('../pages/admin/AdminVehiclesPage'));
const AdminAvailabilityPage = lazy(() => import('../pages/admin/AdminAvailabilityPage'));
const AdminBookingsPage = lazy(() => import('../pages/admin/AdminBookingsPage'));
const AdminActiveRentalsPage = lazy(() => import('../pages/admin/AdminActiveRentalsPage'));
const AdminReturnsPage = lazy(() => import('../pages/admin/AdminReturnsPage'));
const AdminInspectionsPage = lazy(() => import('../pages/admin/AdminInspectionsPage'));
const AdminPaymentsPage = lazy(() => import('../pages/admin/AdminPaymentsPage'));
const AdminDepositsPage = lazy(() => import('../pages/admin/AdminDepositsPage'));
const AdminRefundsPage = lazy(() => import('../pages/admin/AdminRefundsPage'));
const AdminPenaltiesPage = lazy(() => import('../pages/admin/AdminPenaltiesPage'));
const AdminComplaintsPage = lazy(() => import('../pages/admin/AdminComplaintsPage'));
const AdminMaintenancePage = lazy(() => import('../pages/admin/AdminMaintenancePage'));
const AdminVehicleHistoryPage = lazy(() => import('../pages/admin/AdminVehicleHistoryPage'));
const AdminShopLocationPage = lazy(() => import('../pages/admin/AdminShopLocationPage'));
const AdminReportsPage = lazy(() => import('../pages/admin/AdminReportsPage'));
const AdminSettingsPage = lazy(() => import('../pages/admin/AdminSettingsPage'));
const AdminAuditLogsPage = lazy(() => import('../pages/admin/AdminAuditLogsPage'));
const AdminProfilePage = lazy(() => import('../pages/admin/AdminProfilePage'));

// Utility pages
const UnauthorizedPage = lazy(() => import('../pages/UnauthorizedPage'));
const NotFoundPage = lazy(() => import('../pages/NotFoundPage'));

export default function AppRoutes() {
  return (
    <BrowserRouter>
      <Suspense fallback={<LoadingSpinner fullPage label="Loading module..." />}>
        <Routes>
          {/* Public Routes */}
          <Route path="/" element={<HomePage />} />
          <Route path="/vehicles" element={<VehiclesPage />} />
          <Route path="/vehicles/:id" element={<VehicleDetailPage />} />

          {/* Auth Routes */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/shopkeeper/login" element={<ShopkeeperLoginPage />} />
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/unauthorized" element={<UnauthorizedPage />} />

          {/* Customer Protected Routes */}
          <Route element={<CustomerProtectedRoute />}>
            <Route path="/booking/:vehicleId" element={<BookingPage />} />
            <Route path="/checkout/:bookingId" element={<CheckoutPage />} />
            <Route path="/booking/confirmation/:bookingId" element={<BookingConfirmationPage />} />
            <Route path="/customer/dashboard" element={<CustomerDashboardPage />} />
            <Route path="/customer/bookings" element={<CustomerBookingsPage />} />
            <Route path="/customer/bookings/:bookingId" element={<BookingDetailsPage />} />
            <Route path="/customer/active-rental" element={<ActiveRentalPage />} />
            <Route path="/customer/history" element={<CustomerHistoryPage />} />
            <Route path="/customer/payment-history" element={<PaymentHistoryPage />} />
            <Route path="/customer/security-deposit" element={<SecurityDepositPage />} />
            <Route path="/customer/support" element={<CustomerSupportPage />} />
            <Route path="/customer/notifications" element={<NotificationsPage />} />
            <Route path="/customer/profile" element={<CustomerProfilePage />} />
          </Route>

          {/* Shopkeeper Protected Routes */}
          <Route element={<ShopkeeperProtectedRoute />}>
            <Route path="/shopkeeper/dashboard" element={<ShopkeeperDashboardPage />} />
            <Route path="/shopkeeper/vehicles" element={<ShopkeeperVehiclesPage />} />
            <Route path="/shopkeeper/availability" element={<ShopkeeperAvailabilityPage />} />
            <Route path="/shopkeeper/bookings" element={<ShopkeeperBookingsPage />} />
            <Route path="/shopkeeper/qr-scanner" element={<ShopkeeperQrScannerPage />} />
            <Route path="/shopkeeper/pickup" element={<ShopkeeperPickupPage />} />
            <Route path="/shopkeeper/pickup/:bookingId" element={<ShopkeeperPickupPage />} />
            <Route path="/shopkeeper/active-rentals" element={<ShopkeeperActiveRentalsPage />} />
            <Route path="/shopkeeper/returns" element={<ShopkeeperReturnsPage />} />
            <Route path="/shopkeeper/damage-inspection" element={<ShopkeeperDamageInspectionPage />} />
            <Route
              path="/shopkeeper/damage-inspection/:bookingId"
              element={<ShopkeeperDamageInspectionPage />}
            />
            <Route path="/shopkeeper/late-returns" element={<ShopkeeperLateReturnsPage />} />
            <Route path="/shopkeeper/deposits" element={<ShopkeeperDepositsPage />} />
            <Route path="/shopkeeper/complaints" element={<ShopkeeperComplaintsPage />} />
            <Route path="/shopkeeper/vehicle-history" element={<ShopkeeperVehicleHistoryPage />} />
            <Route path="/shopkeeper/shop-location" element={<ShopkeeperShopLocationPage />} />
            <Route path="/shopkeeper/profile" element={<ShopkeeperProfilePage />} />
            <Route path="/shopkeeper/maintenance" element={<ShopkeeperMaintenancePage />} />
          </Route>

          {/* Admin Protected Routes */}
          <Route element={<AdminProtectedRoute />}>
            <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
            <Route path="/admin/customers" element={<AdminCustomersPage />} />
            <Route path="/admin/customers/:customerId" element={<AdminCustomerDetailPage />} />
            <Route path="/admin/shopkeepers" element={<AdminShopkeepersPage />} />
            <Route path="/admin/vehicles" element={<AdminVehiclesPage />} />
            <Route path="/admin/availability" element={<AdminAvailabilityPage />} />
            <Route path="/admin/bookings" element={<AdminBookingsPage />} />
            <Route path="/admin/active-rentals" element={<AdminActiveRentalsPage />} />
            <Route path="/admin/returns" element={<AdminReturnsPage />} />
            <Route path="/admin/inspections" element={<AdminInspectionsPage />} />
            <Route path="/admin/payments" element={<AdminPaymentsPage />} />
            <Route path="/admin/deposits" element={<AdminDepositsPage />} />
            <Route path="/admin/refunds" element={<AdminRefundsPage />} />
            <Route path="/admin/penalties" element={<AdminPenaltiesPage />} />
            <Route path="/admin/complaints" element={<AdminComplaintsPage />} />
            <Route path="/admin/maintenance" element={<AdminMaintenancePage />} />
            <Route path="/admin/vehicle-history" element={<AdminVehicleHistoryPage />} />
            <Route path="/admin/shop-location" element={<AdminShopLocationPage />} />
            <Route path="/admin/reports" element={<AdminReportsPage />} />
            <Route path="/admin/settings" element={<AdminSettingsPage />} />
            <Route path="/admin/audit-logs" element={<AdminAuditLogsPage />} />
            <Route path="/admin/profile" element={<AdminProfilePage />} />
          </Route>

          {/* Fallback */}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
