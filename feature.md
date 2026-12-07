# Rent a Vehicle Management System
## Features and Technology Stack

**Project type:** B.Tech CSE Minor Project  
**Application:** Web-based vehicle rental management system  
**Business model:** One rental shop, one shopkeeper, one admin, and multiple customers  
**Vehicle scope:** Indian bikes and scooters only

> **Technology decision:** This document uses **React for the frontend** and **Python FastAPI for the backend**, as preferred. Other services listed below are proposed integrations; confirm the exact provider/library when implementing them.

---

## 1. Project Overview

The Rent a Vehicle Management System is a web application that allows customers to browse bikes and scooters, check availability, book vehicles, make payments, collect and return vehicles, and view rental history. The shopkeeper manages vehicles and day-to-day rental operations. The admin monitors users, bookings, payments, refunds, complaints, penalties, and reports.

The minor-project version supports a **single rental shop**. Multiple shops and live GPS tracking are outside the current scope.

## 2. User Roles

### Customer
- Register and log in.
- Browse available bikes and scooters.
- View vehicle images, details, rental charges, and availability.
- Select pickup and return dates/times.
- Book, pay for, cancel, or request an eligible booking extension.
- Receive a booking QR code and pickup OTP.
- View booking, payment, refund, and rental history.
- Raise complaints and dispute proposed deductions.

### Shopkeeper
- Add, update, and manage vehicle details, images, rental prices, and availability.
- View and manage bookings.
- Verify pickup using booking QR code and OTP.
- Record pickup and return condition with photographs.
- Record damage reports and propose evidence-based deductions.
- Manage vehicle maintenance and late-return records.

### Admin
- Manage and monitor customers, shopkeeper account, and vehicles.
- View bookings, payments, deposits, and refunds.
- Review complaints, disputes, damage reports, and proposed deductions.
- Monitor maintenance and penalties.
- View basic operational and revenue analytics.
- Review audit records for sensitive administrative actions.

---

## 3. Functional Features

### 3.1 Registration and Authentication
- Customer registration using name, mobile number, email, and password.
- Email OTP verification.
- Optional Google sign-in using Google OAuth 2.0.
- Secure password hashing; never store plain-text passwords.
- Aadhaar and driving-licence checks are simulated for the college demonstration unless an authorised verification provider is integrated.
- Capture a face reference for manual identity comparison at vehicle pickup.
- Do not expose passwords, full Aadhaar details, or payment credentials to staff.

### 3.2 Shop Location and Maps
- Display the single rental shop's address.
- Show the shop location on a map in customer, shopkeeper, and admin panels.
- Provide a link to open directions in Google Maps.
- This is shop-location display only; customer and vehicle live tracking are not included.

### 3.3 Vehicle Browsing and Management
- Display bikes and scooters with images, specifications, rental rates, and availability.
- Shopkeeper can add, update, and manage vehicle records.
- Vehicle states include available, pre-booked, rented, under maintenance, and unavailable.
- Vehicles under maintenance cannot be booked.
- Backend validates availability for the selected vehicle and requested time.
- Prevent overlapping confirmed bookings and simultaneous double-booking.

### 3.4 Booking Management
- Customer selects a vehicle and pickup/return date and time.
- System checks availability before confirming the booking.
- Show the complete price and disclosed charges before payment.
- Lock the confirmed booking price so later rate changes do not alter an existing booking.
- Generate a unique Booking ID for every booking.

### 3.5 Booking Extension
- Customer can request extra time before the booking ends.
- Check whether the same vehicle is available for the extended period.
- Do not allow an extension that conflicts with another confirmed booking.
- Collect the additional rental charge before updating the return time.
- Exact extension rate is pending finalisation.

### 3.6 Payments, GST, and Security Deposit
- Collect rental charges and refundable security deposit in one checkout.
- Store rental, tax, and deposit as separate ledger entries.
- Show applicable GST, deposit, and other disclosed charges clearly.
- Refund the full deposit after cancellation.
- Refund the full deposit after a clean return.
- For verified damage or another valid deduction, deduct only the approved, evidenced amount and refund the balance.
- Display refund states such as eligible, initiated, completed, or failed.
- Final GST and cancellation accounting rules must be checked against applicable requirements before deployment.

### 3.7 Cancellation
- Allow customers to cancel bookings subject to the published policy.
- Show the refund breakdown before confirming cancellation.
- Refund the security deposit according to the stated policy.
- Apply the final rental/GST cancellation treatment only after it has been validated.

### 3.8 Late Return and Penalties
- Keep late-return penalties separate from normal extension charges.
- Apply a disclosed late-return penalty when an extension is unavailable and the vehicle is returned late.
- Proposed penalty range: approximately ₹20–₹30 per late hour.
- Exact amount, grace period, partial-hour calculation, and collection method are pending decisions.
- Require a reason and maintain a record for each charge.

### 3.9 QR and Pickup Verification
- Generate a unique, hard-to-guess QR token for each confirmed booking.
- QR token must not contain sensitive personal information.
- Shopkeeper scans the QR code at pickup.
- Backend checks booking status, payment status, vehicle, and shopkeeper permissions.
- Send a pickup OTP to the customer's registered mobile number.
- Shopkeeper verifies the OTP and manually compares the customer with the registration face reference.
- Block handover and flag the case for admin review if identity verification fails.
- Mark the QR token as used after successful pickup.

### 3.10 Pickup and Return Inspection
- Record vehicle condition before handover.
- Capture consistent pickup photographs (front, rear, left, right, and relevant dashboard/accessory views).
- Capture corresponding return photographs.
- Compare before-and-after condition.
- Optional AI image comparison may flag possible damage, but must not make the final decision.
- Shopkeeper reviews evidence and proposes any deduction.
- Customer can view and dispute a proposed deduction.
- Admin reviews disputed cases and makes the final decision.

### 3.11 Fuel Policy
- Fuel is paid for separately by the customer and is not included in rental charges.
- Shopkeeper ensures at least 500 ml reserve fuel at pickup.
- First 500 ml at return is excluded from fuel reimbursement.
- Fuel above 500 ml may be measured manually and reimbursed at the agreed rate.

`Eligible fuel quantity = max(0, return fuel quantity - 500 ml)`

### 3.12 Maintenance
- Shopkeeper can mark a vehicle as under maintenance.
- Record maintenance reason, start date, and expected completion date.
- Block bookings while the vehicle is under maintenance.
- Shopkeeper manually marks the vehicle available after maintenance.
- Retain vehicle booking, inspection, damage, and maintenance history.

### 3.13 Customer History
- Upcoming, active, completed, and cancelled bookings.
- Payment history with rental, GST, and deposit shown separately.
- Refund status and history.
- Late penalties and damage deductions.
- Booking ID, vehicle, pickup/return time, and booking status.

### 3.14 Complaints and Support
- Customer can raise a complaint linked to a Booking ID.
- Allow a description and supporting evidence.
- Admin can review the complaint and request a shopkeeper response.
- Admin can resolve or reject a complaint, issue a warning, or approve a justified refund.
- Suggested statuses: Submitted, Under Review, Shopkeeper Response, Resolved, Rejected, Refund Approved.

### 3.15 Notifications
Planned notifications:
- Booking confirmation and payment confirmation.
- Pickup and return reminders.
- Extension result and cancellation confirmation.
- Refund status.
- Complaint status.
- Penalty or damage-deduction notice.

Choose the delivery channel (email, SMS, or in-app) during implementation.

### 3.16 Admin Dashboard and Analytics
- Total bookings.
- Completed and cancelled bookings.
- Available, rented, and maintenance vehicles.
- Rental revenue.
- Deposit and refund totals.
- Pending refunds.
- Pending complaints and disputes.
- Audit logs for sensitive admin actions.

### 3.17 Reviews and Ratings
**Optional / pending decision.** If approved, only customers with a completed booking can submit a review.

---

## 4. Technology Stack

### 4.1 Frontend — React

| Technology | Purpose |
|---|---|
| React | Build the customer, shopkeeper, and admin interfaces using reusable components |
| JavaScript (ES6+) or TypeScript | Frontend application logic; choose one |
| HTML5 | Page structure |
| CSS3 | Styling and responsive layouts |
| React Router | Navigation between pages and dashboards |
| Axios or Fetch API | Send HTTP requests to the FastAPI backend |
| Vite | React development server and build tooling |

**Frontend responsibilities**
- Display pages, forms, dashboards, vehicle listings, and booking details.
- Perform basic client-side form validation.
- Call backend API endpoints.
- Display loading, success, and error states.
- Never rely on frontend-only checks for booking availability, permissions, or payment status.

### 4.2 Backend — Python FastAPI

| Technology | Purpose |
|---|---|
| Python | Backend programming language |
| FastAPI | Build REST APIs and backend application logic |
| Pydantic | Validate and serialize API request/response data |
| Uvicorn | Run the FastAPI application during development/deployment |
| SQLAlchemy | Database ORM and database operations |
| Alembic | Manage database schema migrations |
| python-jose or PyJWT | JWT handling, if JWT authentication is selected |
| Passlib or pwdlib with bcrypt/Argon2 | Secure password hashing; select a currently supported configuration |

**Backend responsibilities**
- Registration, login, roles, and permissions.
- Vehicle and booking management.
- Server-side availability checks and double-booking prevention.
- Payment order creation and verified payment webhooks.
- QR token and OTP generation/validation.
- Refund, penalty, inspection, complaint, and maintenance workflows.
- Input validation, error handling, and audit logging.

### 4.3 Database

**Recommended database: MySQL** (PostgreSQL is also suitable; choose one and use it consistently).

Suggested tables/entities:
- Users and roles.
- Customer verification status.
- Shop details.
- Vehicles and vehicle images.
- Bookings and booking extensions.
- Payments and separate rental/tax/deposit ledger entries.
- Refunds.
- QR tokens and OTP verification records.
- Pickup/return inspection records and photographs.
- Damage reports and disputed deductions.
- Penalties.
- Maintenance records.
- Complaints and responses.
- Notifications.
- Audit logs.
- Reviews, if enabled.

### 4.4 External Services and Supporting Tools

| Service/tool | Proposed use |
|---|---|
| Google OAuth 2.0 | Optional Google sign-in |
| Email provider (SMTP or transactional email service) | Email OTP and notifications |
| SMS provider | Pickup OTP and SMS notifications, if enabled |
| Google Maps Embed API or Maps JavaScript API | Display the rental shop location |
| Google Maps directions URL | Open directions to the shop |
| QR-code Python library (for example, `qrcode`) | Create a QR image from a random booking token |
| Payment gateway sandbox | Demonstrate checkout and payment integration |
| Local file storage or cloud object storage | Store vehicle and inspection images |
| Optional image-comparison model/service | Assist with inspection-photo comparison; human review remains mandatory |

### 4.5 Development and Deployment Tools

| Tool | Purpose |
|---|---|
| Visual Studio Code | Code editor / IDE |
| Git | Version control |
| GitHub | Remote repository and team collaboration |
| Postman or FastAPI Swagger UI | Test backend API endpoints |
| Python virtual environment (`venv`) | Isolate backend dependencies |
| `pip` | Install Python packages |
| `npm` | Install and manage frontend packages |
| Hosting provider (to be selected) | Deploy frontend and backend |
| Database hosting (to be selected) | Host the production/demo database |

FastAPI automatically provides interactive API documentation, usually at `/docs` while the application is running.

---

## 5. Suggested Project Folder Structure

One possible structure for a React + FastAPI project:

```text
RENT-A-VEHICLE-MANAGEMENT/
│
├── frontend/                  # React application
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── layouts/
│   │   ├── services/           # API calls to FastAPI
│   │   ├── context/             # Shared application state, if needed
│   │   ├── hooks/
│   │   └── App.jsx
│   ├── package.json
│   └── vite.config.js
│
├── backend/                    # Python FastAPI application
│   ├── app/
│   │   ├── api/                 # API routes
│   │   ├── core/                # Configuration and security
│   │   ├── models/              # Database models
│   │   ├── schemas/             # Pydantic schemas
│   │   ├── services/            # Business logic
│   │   ├── db/                  # Database connection
│   │   └── main.py
│   ├── tests/
│   ├── requirements.txt
│   └── .env.example
│
├── docs/                       # Project documentation
├── .gitignore
└── README.md
```

This is a suggested layout; it can be adapted to the folders already present in the project.

---

## 6. Main Application Flow

1. Customer registers or signs in.
2. Customer browses vehicles and checks availability.
3. Customer selects a vehicle and rental period.
4. FastAPI validates availability on the backend.
5. Customer reviews rental price, applicable tax, and deposit.
6. Customer completes checkout through the payment gateway.
7. System confirms the booking and generates a Booking ID and QR token.
8. Customer visits the rental shop.
9. Shopkeeper scans the QR code, verifies the pickup OTP, and performs a manual identity comparison.
10. Shopkeeper records the vehicle's pickup condition and hands over the vehicle.
11. Customer returns the vehicle at the agreed time.
12. Shopkeeper records return condition and reviews any differences.
13. Any proposed deduction is evidenced and communicated to the customer; disputes go to the admin.
14. System processes the applicable deposit refund and updates rental history.

---

## 7. Security and Privacy Requirements

- Hash passwords; never store plain-text passwords.
- Use role-based access control for customer, shopkeeper, and admin.
- Validate booking, payment, and availability rules on the backend.
- Prevent double-booking using database transactions/locking or an equivalent safe mechanism.
- Protect API routes and validate user input.
- Configure CORS to allow only the required frontend origin(s).
- Keep secrets and API keys in environment variables; do not commit `.env` files to GitHub.
- Verify payment gateway webhook signatures on the backend.
- Do not expose full Aadhaar details, passwords, or payment credentials to staff.
- Use short-lived, single-use QR tokens where appropriate.
- Keep audit records for sensitive admin actions and financial adjustments.
- Use HTTPS in deployment.
- Store only the personal data required for the project and define suitable retention rules.
- Clearly label simulated identity checks and demo payment flows.

---

## 8. Out of Scope for the Minor Project

- Multiple rental shops or a rental marketplace.
- Live GPS tracking of customers or vehicles.
- Automatic AI decisions for damage deductions.
- Real Aadhaar authentication without an authorised integration.
- Blockchain or cryptocurrency features.
- Vehicle delivery to the customer's location.

---

## 9. Pending Decisions Before Final Submission

1. Confirm JavaScript or TypeScript for the React frontend.
2. Confirm MySQL or PostgreSQL for the database.
3. Select the payment gateway and sandbox workflow.
4. Select email and SMS providers.
5. Decide whether Google sign-in is included.
6. Finalise late penalty, grace period, and partial-hour rules.
7. Finalise the booking extension rate.
8. Finalise fuel-shortage handling.
9. Validate GST and cancellation/refund accounting.
10. Decide whether reviews and ratings are included.
11. Select hosting and image-storage providers.
12. Decide whether optional AI-assisted inspection is implemented or left as future scope.

---

## 10. Important Implementation Note

React is the frontend and FastAPI is the backend. They communicate through HTTP APIs, typically using JSON. The React app should not connect directly to the database. All database access, authentication checks, booking rules, payment verification, and sensitive operations must go through FastAPI.

The proposed stack should be updated to reflect the technologies actually implemented in the final project. Do not list a tool as “used” in the final report unless it is genuinely part of the codebase or deployed system.
