# Project Architecture — Rent a Vehicle Management System

## 1. High-Level System Overview

The system follows a clean three-tier client-server architecture tailored to a single-shop Indian two-wheeler (bikes and scooters) rental business operating in `Asia/Kolkata` timezone:

```
┌───────────────────────────────┐        HTTPS / REST (JSON + Multipart)        ┌─────────────────────────────────────┐
│   React 18 + Vite Frontend    │ ────────────────────────────────────────────► │     Node.js + Express REST API      │
│  (Tailwind CSS, Recharts)     │ ◄──────────────────────────────────────────── │   (JWT Auth + RBAC + Zod + Cron)    │
└───────────────────────────────┘        Bearer JWT / Static /uploads/*         └──────────────────┬──────────────────┘
                                                                                                   │ Prisma ORM
                                                                                                   ▼
                                                                                ┌─────────────────────────────────────┐
                                                                                │            MySQL Database           │
                                                                                │  (22 Models · ACID Transactions)    │
                                                                                └─────────────────────────────────────┘
```

---

## 2. Backend Directory Structure (`backend/`)

- `backend/src/server.js` — Process entry point (`http` listener, cron job startup, graceful DB disconnect).
- `backend/src/app.js` — Express configuration (`helmet`, `cors`, raw-body Razorpay webhook route handling, JSON parsing, `/uploads` static serving, `/api` router mount, centralized error handler).
- `backend/src/config/` — `environment.js` (env parsing + validation), `database.js` (`PrismaClient` + health check).
- `backend/src/routes/` — Express routers mounted under `/api` (`auth`, `customer`, `shopkeeper`, `admin`, `vehicles`, `bookings`, `payments`, `notifications`, `shop`, `health`, plus feature sub-routers).
- `backend/src/controllers/` — HTTP request/response adapters (31 controllers across auth, fleet, bookings, payments, QR/pickup/return, damage inspection/reports, complaints, maintenance, analytics, reports, audit logs).
- `backend/src/services/` — Business logic & transactional services (`booking.service.js`, `payment.service.js`, `payment-calculation.service.js`, `payment-gateway.service.js`, `refund.service.js`, `deposit.service.js`, `qr.service.js`, `pickup.service.js`, `return.service.js`, `fuel-adjustment.service.js`, `damage-inspection.service.js`, `damage-ai.service.js`, `damage-report.service.js`, `late-penalty.service.js`, `complaint.service.js`, `dispute-resolution.service.js`, `dashboard.service.js`, `report.service.js`, `maintenance.service.js`, `notification.service.js`, `reminder.service.js`, `shop-location.service.js`, `audit-log.service.js`).
- `backend/src/middleware/` — `auth.middleware.js` (JWT verification + optional auth), `role.middleware.js` (`CUSTOMER` / `SHOPKEEPER` / `ADMIN`), `validate.middleware.js` (Zod validation), `rateLimit.middleware.js`, `upload.middleware.js` (Multer + file filters), `payment-webhook.middleware.js`, `error.middleware.js`.
- `backend/src/validators/` — Zod validation schemas for params, queries, and bodies across Steps 1–8.
- `backend/src/jobs/` — Scheduled jobs: `expire-pending-bookings.js`, `booking-reminder.job.js`, `return-reminder.job.js`.
- `backend/prisma/` — `schema.prisma` (22 models, 21 enums) and `seed.js` (env-driven staff/demo user seeding + idempotent demo vehicles & single shop location).
- `backend/tests/` — 8 automated Node.js (`node --test`) suites covering Health, Auth, Vehicles, Bookings, Payments/Refunds, Pickup/Return, Damage/Complaints, and Admin Analytics/Reports.

---

## 3. Frontend Directory Structure (`frontend/`)

- `frontend/vite.config.js` — Vite build config with `manualChunks` splitting (`react-vendor`, `charts-vendor`, `ui-vendor`).
- `frontend/tailwind.config.js` — Tailwind theme tokens mapping the 4-colour palette (`primary: #C96A4D`, `secondary: #6E99B0`, `border: #D8D5CF`, `olive: #55521F`, `background: #F7F5F1`, `text: #242424`).
- `frontend/src/context/AuthContext.jsx` — Authoritative session hydration (`localStorage` / `sessionStorage` JWT token -> backend `/<role>/profile` check), unauthorized session handler, login/register/OTP/Google helpers.
- `frontend/src/routes/` — `AppRoutes.jsx` (route-based `React.lazy()` + `Suspense` wrapping all secondary public, auth, customer, shopkeeper, and admin routes) and `ProtectedRoute.jsx` (`CustomerProtectedRoute`, `ShopkeeperProtectedRoute`, `AdminProtectedRoute`).
- `frontend/src/services/` — 20 domain service modules on top of `api.js` (Axios instance with Bearer JWT request interceptor, `401` session clearing, and friendly network-offline error reporting).
- `frontend/src/layouts/` — `PublicLayout.jsx`, `DashboardLayout.jsx` (wrapping `components/layout/DashboardLayout.jsx`, `Navbar.jsx`, `Sidebar.jsx`, `Footer.jsx`, `PageHeader.jsx`).
- `frontend/src/components/` — Reusable UI primitives (`common/`), vehicle cards/filters/specs (`vehicles/`), booking & QR & price breakdown widgets (`bookings/`), payment checkout widgets (`payments/`), and read-only verification demo cards (`auth/`).
- `frontend/src/pages/`:
  - `public/` (3 pages): `HomePage`, `VehiclesPage`, `VehicleDetailPage`
  - `auth/` (6 pages): `LoginPage`, `ShopkeeperLoginPage`, `AdminLoginPage`, `RegisterPage`, `VerifyEmailPage`, `ForgotPasswordPage`
  - `customer/` (13 pages): `CustomerDashboardPage`, `CustomerBookingsPage`, `BookingDetailsPage`, `ActiveRentalPage`, `CustomerHistoryPage`, `PaymentHistoryPage`, `SecurityDepositPage`, `CustomerSupportPage`, `NotificationsPage`, `CustomerProfilePage`, `BookingPage`, `CheckoutPage`, `BookingConfirmationPage`
  - `shopkeeper/` (16 pages): `ShopkeeperDashboardPage`, `ShopkeeperVehiclesPage`, `ShopkeeperMaintenancePage`, `ShopkeeperAvailabilityPage`, `ShopkeeperBookingsPage`, `ShopkeeperQrScannerPage`, `ShopkeeperPickupPage`, `ShopkeeperActiveRentalsPage`, `ShopkeeperReturnsPage`, `ShopkeeperDamageInspectionPage`, `ShopkeeperLateReturnsPage`, `ShopkeeperDepositsPage`, `ShopkeeperComplaintsPage`, `ShopkeeperVehicleHistoryPage`, `ShopkeeperShopLocationPage`, `ShopkeeperProfilePage`
  - `admin/` (22 pages): `AdminDashboardPage`, `AdminCustomersPage`, `AdminCustomerDetailPage`, `AdminShopkeepersPage`, `AdminVehiclesPage`, `AdminAvailabilityPage`, `AdminBookingsPage`, `AdminActiveRentalsPage`, `AdminReturnsPage`, `AdminInspectionsPage`, `AdminPaymentsPage`, `AdminDepositsPage`, `AdminRefundsPage`, `AdminPenaltiesPage`, `AdminComplaintsPage`, `AdminMaintenancePage`, `AdminVehicleHistoryPage`, `AdminShopLocationPage`, `AdminReportsPage`, `AdminSettingsPage`, `AdminAuditLogsPage`, `AdminProfilePage`
  - Utility pages: `UnauthorizedPage`, `NotFoundPage`

---

## 4. Key Architectural Design Decisions

1. **Integer Paise Arithmetic (`payment-calculation.service.js`):** Rental totals, configurable GST, and refundable security deposits are calculated server-side in integer paise to prevent floating-point rounding drift and client price tampering.
2. **Double-Booking Prevention (`vehicleLock.js` + `booking.service.js`):** Reservations acquire per-vehicle locks and MySQL row locks (`FOR UPDATE`) inside Prisma transactions, checking overlapping `PENDING_PAYMENT`, `CONFIRMED`, and `ACTIVE` windows.
3. **Human-in-the-Loop Damage & Deposit Deductions:** `damage-ai.service.js` compares `BEFORE` and `AFTER` photos and produces **advisory findings** (`PENDING_SHOPKEEPER_REVIEW`) only; Shopkeeper/Admin must explicitly review and approve deductions before deposit release.
4. **Refund Webhook Truthfulness:** Cancellations and deposit releases mark refunds as `INITIATED` / `PROCESSING` until verified gateway confirmation (`refund.processed` webhook or test verification) settles `SUCCESS`.
5. **Immutable Audit Logging (`AdminAuditLog` & `FinancialAuditLog`):** Sensitive operational and financial state transitions are persisted for compliance and dispute resolution.
