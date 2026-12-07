import { BrowserRouter, Route, Routes } from 'react-router-dom';
import {
  AdminProtectedRoute,
  CustomerProtectedRoute,
  ShopkeeperProtectedRoute,
} from './ProtectedRoute';

// Public pages
import HomePage from '../pages/public/HomePage';
import VehiclesPage from '../pages/public/VehiclesPage';
import VehicleDetailPage from '../pages/public/VehicleDetailPage';

// Auth pages
import LoginPage from '../pages/auth/LoginPage';
import ShopkeeperLoginPage from '../pages/auth/ShopkeeperLoginPage';
import AdminLoginPage from '../pages/auth/AdminLoginPage';
import RegisterPage from '../pages/auth/RegisterPage';
import VerifyEmailPage from '../pages/auth/VerifyEmailPage';
import ForgotPasswordPage from '../pages/auth/ForgotPasswordPage';

// Customer pages
import CustomerDashboardPage from '../pages/customer/CustomerDashboardPage';
import CustomerBookingsPage from '../pages/customer/CustomerBookingsPage';
import BookingDetailsPage from '../pages/customer/BookingDetailsPage';
import ActiveRentalPage from '../pages/customer/ActiveRentalPage';
import CustomerHistoryPage from '../pages/customer/CustomerHistoryPage';
import PaymentHistoryPage from '../pages/customer/PaymentHistoryPage';
import SecurityDepositPage from '../pages/customer/SecurityDepositPage';
import CustomerSupportPage from '../pages/customer/CustomerSupportPage';
import NotificationsPage from '../pages/customer/NotificationsPage';
import CustomerProfilePage from '../pages/customer/CustomerProfilePage';
import BookingPage from '../pages/customer/BookingPage';
import CheckoutPage from '../pages/customer/CheckoutPage';
import BookingConfirmationPage from '../pages/customer/BookingConfirmationPage';

// Shopkeeper pages
import ShopkeeperDashboardPage from '../pages/shopkeeper/ShopkeeperDashboardPage';
import ShopkeeperVehiclesPage from '../pages/shopkeeper/ShopkeeperVehiclesPage';
import ShopkeeperAvailabilityPage from '../pages/shopkeeper/ShopkeeperAvailabilityPage';
import ShopkeeperBookingsPage from '../pages/shopkeeper/ShopkeeperBookingsPage';
import ShopkeeperQrScannerPage from '../pages/shopkeeper/ShopkeeperQrScannerPage';
import ShopkeeperPickupPage from '../pages/shopkeeper/ShopkeeperPickupPage';
import ShopkeeperActiveRentalsPage from '../pages/shopkeeper/ShopkeeperActiveRentalsPage';
import ShopkeeperReturnsPage from '../pages/shopkeeper/ShopkeeperReturnsPage';
import ShopkeeperDamageInspectionPage from '../pages/shopkeeper/ShopkeeperDamageInspectionPage';
import ShopkeeperLateReturnsPage from '../pages/shopkeeper/ShopkeeperLateReturnsPage';
import ShopkeeperDepositsPage from '../pages/shopkeeper/ShopkeeperDepositsPage';
import ShopkeeperComplaintsPage from '../pages/shopkeeper/ShopkeeperComplaintsPage';
import ShopkeeperVehicleHistoryPage from '../pages/shopkeeper/ShopkeeperVehicleHistoryPage';
import ShopkeeperShopLocationPage from '../pages/shopkeeper/ShopkeeperShopLocationPage';
import ShopkeeperProfilePage from '../pages/shopkeeper/ShopkeeperProfilePage';
import ShopkeeperMaintenancePage from '../pages/shopkeeper/ShopkeeperMaintenancePage';

// Admin pages
import AdminDashboardPage from '../pages/admin/AdminDashboardPage';
import AdminCustomersPage from '../pages/admin/AdminCustomersPage';
import AdminCustomerDetailPage from '../pages/admin/AdminCustomerDetailPage';
import AdminShopkeepersPage from '../pages/admin/AdminShopkeepersPage';
import AdminVehiclesPage from '../pages/admin/AdminVehiclesPage';
import AdminAvailabilityPage from '../pages/admin/AdminAvailabilityPage';
import AdminBookingsPage from '../pages/admin/AdminBookingsPage';
import AdminActiveRentalsPage from '../pages/admin/AdminActiveRentalsPage';
import AdminReturnsPage from '../pages/admin/AdminReturnsPage';
import AdminInspectionsPage from '../pages/admin/AdminInspectionsPage';
import AdminPaymentsPage from '../pages/admin/AdminPaymentsPage';
import AdminDepositsPage from '../pages/admin/AdminDepositsPage';
import AdminRefundsPage from '../pages/admin/AdminRefundsPage';
import AdminPenaltiesPage from '../pages/admin/AdminPenaltiesPage';
import AdminComplaintsPage from '../pages/admin/AdminComplaintsPage';
import AdminMaintenancePage from '../pages/admin/AdminMaintenancePage';
import AdminVehicleHistoryPage from '../pages/admin/AdminVehicleHistoryPage';
import AdminShopLocationPage from '../pages/admin/AdminShopLocationPage';
import AdminReportsPage from '../pages/admin/AdminReportsPage';
import AdminSettingsPage from '../pages/admin/AdminSettingsPage';
import AdminAuditLogsPage from '../pages/admin/AdminAuditLogsPage';
import AdminProfilePage from '../pages/admin/AdminProfilePage';

// Utility pages
import UnauthorizedPage from '../pages/UnauthorizedPage';
import NotFoundPage from '../pages/NotFoundPage';

export default function AppRoutes() {
  return (
    <BrowserRouter>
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
    </BrowserRouter>
  );
}
