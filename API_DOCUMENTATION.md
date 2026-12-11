# API Documentation — Rent a Vehicle Management System

Base URL (local development): `http://localhost:5000/api`
Authentication: Bearer JWT in `Authorization: Bearer <token>` header.
Response Envelope: `{ success: boolean, message: string, data?: object, error?: string }`

---

## 1. Health & Public Shop Endpoints

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Verify backend process and MySQL database readiness |
| `GET` | `/api/shop/location` | Public | Fetch single-shop name, address, latitude, longitude, and directions data |

---

## 2. Authentication & Profile (`/api/auth`, `/api/<role>/profile`)

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Register `CUSTOMER` account and send 6-digit email verification OTP |
| `POST` | `/api/auth/verify-email` | Public | Verify customer email using OTP |
| `POST` | `/api/auth/resend-otp` | Public | Resend verification OTP (enforces cooldown & rate limiting) |
| `POST` | `/api/auth/login` | Public | Authenticate `CUSTOMER`, `SHOPKEEPER`, or `ADMIN` and issue Bearer JWT |
| `POST` | `/api/auth/google` | Public | Verify Google ID token (`CUSTOMER` login/registration) |
| `GET` | `/api/auth/demo-status` | Public | Report whether evaluation demo login is active (`DEMO_LOGIN_ENABLED`) and seeded demo roles |
| `POST` | `/api/auth/demo-login` | Public (if `DEMO_LOGIN_ENABLED=true`) | Sign in to an isolated synthetic `isDemo=true` account (`CUSTOMER`, `SHOPKEEPER`, `ADMIN`) |
| `POST` | `/api/auth/logout` | Authenticated | Stateless JWT logout acknowledgment |
| `GET` | `/api/customer/profile` | `CUSTOMER` | Fetch authenticated customer profile |
| `GET` | `/api/shopkeeper/profile` | `SHOPKEEPER` | Fetch authenticated shopkeeper profile |
| `GET` | `/api/admin/profile` | `ADMIN` | Fetch authenticated admin profile |

---

## 3. Vehicles & Availability

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/vehicles` | Public / Optional Auth | Paginated vehicle search/filter/sort (`AVAILABLE` fleet for public/customers) |
| `GET` | `/api/vehicles/:id` | Public / Optional Auth | Fetch single vehicle details & image gallery |
| `GET` | `/api/vehicles/:id/availability` | Public | Check overlap-free pickup/return window (`pickupDateTime`, `returnDateTime`) |
| `GET` | `/api/shopkeeper/vehicles` | `SHOPKEEPER`, `ADMIN` | List all non-deleted shop vehicles across statuses |
| `POST` | `/api/shopkeeper/vehicles` | `SHOPKEEPER`, `ADMIN` | Create vehicle (JSON or `multipart/form-data` with up to 5 images) |
| `GET` | `/api/shopkeeper/vehicles/:id` | `SHOPKEEPER`, `ADMIN` | Fetch vehicle details for fleet management |
| `PUT` | `/api/shopkeeper/vehicles/:id` | `SHOPKEEPER`, `ADMIN` | Update vehicle details and optional images |
| `POST` | `/api/shopkeeper/vehicles/:id/images` | `SHOPKEEPER`, `ADMIN` | Upload up to 5 vehicle images (`JPG`/`JPEG`/`PNG`/`WEBP`, max 5 MB) |
| `PATCH` | `/api/shopkeeper/vehicles/:id/status` | `SHOPKEEPER`, `ADMIN` | Update vehicle status (`AVAILABLE`, `RENTED`, `MAINTENANCE`, `INACTIVE`) |
| `DELETE` | `/api/shopkeeper/vehicles/:id` | `SHOPKEEPER`, `ADMIN` | Safe delete (soft delete if historical bookings/maintenance exist) |
| `PATCH` | `/api/shopkeeper/vehicles/:id/maintenance` | `SHOPKEEPER`, `ADMIN` | `START` or `COMPLETE` vehicle maintenance |
| `GET` | `/api/shopkeeper/vehicles/:id/maintenance` | `SHOPKEEPER`, `ADMIN` | View `VehicleMaintenance` history for a vehicle |

---

## 4. Bookings & Handover QR

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/bookings` | `CUSTOMER` | Create `PENDING_PAYMENT` reservation with row-level availability lock |
| `GET` | `/api/bookings/my` | `CUSTOMER` | Customer bookings (`category=UPCOMING\|ACTIVE\|COMPLETED\|CANCELLED`, pagination) |
| `GET` | `/api/bookings/:id` | Owner `CUSTOMER`, `SHOPKEEPER`, `ADMIN` | Detailed booking view |
| `POST` | `/api/bookings/:id/extend` | Owner `CUSTOMER` | Request return time extension on `ACTIVE` booking |
| `POST` | `/api/bookings/:id/cancel` | Owner `CUSTOMER`, `ADMIN` | Cancel eligible pre-pickup booking |
| `POST` | `/api/bookings/:id/generate-qr` | Owner `CUSTOMER` | Generate SHA-256-hashed pickup QR code (`CONFIRMED` & `PAID` only) |
| `GET` | `/api/bookings/:id/qr` | Owner `CUSTOMER` | View active booking QR code & expiry metadata |
| `GET` | `/api/customer/bookings/:id/qr` | Owner `CUSTOMER` | Customer-scoped QR status endpoint |
| `GET` | `/api/customer/bookings/:id/handover` | Owner `CUSTOMER` | Customer pickup handover summary |
| `GET` | `/api/customer/bookings/:id/return-status` | Owner `CUSTOMER` | Customer return, fuel, and deposit settlement summary |
| `GET` | `/api/customer/bookings/:id/late-penalty` | Owner `CUSTOMER` | Customer late penalty status |
| `GET` | `/api/shopkeeper/bookings` | `SHOPKEEPER`, `ADMIN` | Shopkeeper booking schedule list |

---

## 5. Payments, GST, Deposits & Refunds

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/payments/create-order` | `CUSTOMER` | Create Razorpay order (base rental + GST + security deposit) |
| `POST` | `/api/payments/verify` | `CUSTOMER` | Verify Razorpay HMAC signature, confirm booking, create held `SecurityDeposit` |
| `POST` | `/api/payments/refund/cancellation/:bookingId` | Owner `CUSTOMER`, `ADMIN` | Initiate cancellation refund via gateway |
| `POST` | `/api/payments/deposit/refund/:bookingId` | `SHOPKEEPER`, `ADMIN` | Release full/partial security deposit after `COMPLETED` return |
| `GET` | `/api/payments/my` | `CUSTOMER` | Paginated customer payment history |
| `GET` | `/api/payments/:id` | Owner `CUSTOMER`, `ADMIN` | Single payment + refund record detail |
| `POST` | `/api/payments/webhook` | Payment Gateway HMAC | Verified webhook handler (`payment.captured`, `payment.failed`, `refund.processed`, `refund.failed`) |

---

## 6. Pickup, Return, Damage Inspections & Late Penalties

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/shopkeeper/qr/verify` | `SHOPKEEPER`, `ADMIN` | Verify scanned QR token within pickup window |
| `POST` | `/api/shopkeeper/qr/send-pickup-otp` | `SHOPKEEPER`, `ADMIN` | Send 6-digit pickup OTP (Twilio or `MOCK`) |
| `POST` | `/api/shopkeeper/qr/verify-pickup-otp` | `SHOPKEEPER`, `ADMIN` | Verify customer pickup OTP |
| `POST` | `/api/shopkeeper/bookings/:id/identity-confirmation` | `SHOPKEEPER`, `ADMIN` | Record manual customer identity check confirmation |
| `POST` | `/api/shopkeeper/bookings/:id/pickup` | `SHOPKEEPER`, `ADMIN` | Complete vehicle pickup (`ACTIVE`, vehicle `RENTED`, `VehicleHandover` created) |
| `POST` | `/api/shopkeeper/bookings/:id/return` | `SHOPKEEPER`, `ADMIN` | Approve vehicle return, fuel adjustment (`500 ml`), late penalty & deposit release |
| `POST` | `/api/shopkeeper/bookings/:id/calculate-late-penalty` | `SHOPKEEPER`, `ADMIN` | Compute late fee beyond grace minutes |
| `POST` | `/api/shopkeeper/damage-inspections` | `SHOPKEEPER`, `ADMIN` | Create `PICKUP` or `RETURN` inspection record |
| `POST` | `/api/shopkeeper/damage-inspections/:id/images` | `SHOPKEEPER`, `ADMIN` | Upload `BEFORE` / `AFTER` photos (SHA-256 deduplicated) |
| `POST` | `/api/shopkeeper/damage-inspections/:id/analyze` | `SHOPKEEPER`, `ADMIN` | Run AI/mock `BEFORE` vs `AFTER` damage comparison |
| `GET` | `/api/shopkeeper/damage-reports` | `SHOPKEEPER`, `ADMIN` | List damage reports |
| `PATCH` | `/api/shopkeeper/damage-reports/:id/decision` | `SHOPKEEPER`, `ADMIN` | Approve/reject damage report & set deduction amount |

---

## 7. Complaints & Notifications

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/customer/complaints` | `CUSTOMER` | Submit complaint/dispute with optional evidence images |
| `GET` | `/api/customer/complaints` | `CUSTOMER` | List customer's complaints |
| `GET` | `/api/customer/complaints/:id` | `CUSTOMER` | View complaint thread & admin resolution details |
| `POST` | `/api/customer/complaints/:id/reply` | `CUSTOMER` | Append message/images to complaint thread |
| `GET` | `/api/notifications` | Authenticated | List notifications scoped to authenticated user/role |
| `GET` | `/api/notifications/unread-count` | Authenticated | Unread badge count |
| `PATCH` | `/api/notifications/:id/read` | Authenticated | Mark single notification read |
| `PATCH` | `/api/notifications/read-all` | Authenticated | Mark all user notifications read |

---

## 8. Admin Monitoring, Analytics, Reports, Settings & Audit

All routes under `/api/admin/*` require `ADMIN` JWT role.

- **Fleet & Ops Monitoring:** `GET /api/admin/vehicles`, `GET /api/admin/vehicles/:id`, `GET /api/admin/bookings`, `GET /api/admin/payments`, `GET /api/admin/refunds`, `GET /api/admin/deposits`, `GET /api/admin/handovers`, `GET /api/admin/pickup-verifications`, `GET /api/admin/vehicle-returns`
- **Penalties & Complaints:** `GET /api/admin/late-penalties`, `POST /api/admin/late-penalties/:id/waive`, `GET /api/admin/complaints`, `GET /api/admin/complaints/:id`, `PATCH /api/admin/complaints/:id/status`, `POST /api/admin/complaints/:id/resolve`
- **Support & Shopkeeper Oversight:** `GET /api/admin/support/dashboard`, `GET /api/admin/support/complaints`, `PATCH /api/admin/support/complaints/:id`, `GET /api/admin/shopkeeper/{profile,activity,performance}`
- **Dashboard & Analytics:** `GET /api/admin/dashboard/{overview,customers,vehicles,bookings,finance,recent-activities}`, `GET /api/admin/analytics/{bookings,revenue,vehicles,customers}`
- **Reports (JSON / CSV / PDF):** `GET /api/admin/reports/{bookings,revenue,vehicles,customers,maintenance}` (supports `?export=csv` and `?export=pdf`)
- **Maintenance, Location, Settings & Audit:** `POST /api/admin/maintenance`, `GET /api/admin/maintenance`, `GET /api/admin/maintenance/vehicle/:vehicleId`, `PATCH /api/admin/maintenance/:id`, `PATCH /api/admin/shop/location`, `GET/PUT /api/admin/settings/late-return`, `GET/PUT /api/admin/settings/operations`, `GET /api/admin/audit-logs`

---

## 9. Optional Future Backend Extensions (Frontend-Ready UI States Handled)

The frontend gracefully surfaces informational guidance where future backend endpoints are intentionally outside current backend Steps 1–8:
- Self-service forgot/reset password (`POST /api/auth/forgot-password` etc.)
- Self-service `PUT /api/customer/profile` & `PUT /api/admin/profile`
- Admin user activation toggle & multi-shopkeeper CRUD (`PATCH /api/admin/customers/:id/status`)
- Pre-booking standalone quote preview & booking extension Razorpay order routes
- Dedicated shopkeeper complaint reply route (Shopkeeper dashboard reads via bookings/complaints view or directs dispute escalation to Admin Support)
