# Setup Guide — Rent a Vehicle Management System

## 1. Prerequisites

1. **Node.js** `v18+` (LTS recommended) and **npm** `v9+`
2. **MySQL Server** `8.0+` running locally or remotely

---

## 2. Database Setup

Create the MySQL schema before running Prisma migrations:

```sql
CREATE DATABASE IF NOT EXISTS rent_vehicle_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
```

---

## 3. Backend Setup (`backend/`)

1. Copy the environment template:
   ```bash
   cd backend
   cp .env.example .env
   ```
2. Update `backend/.env` with your local values:
   - `DATABASE_URL="mysql://root:YOUR_PASSWORD@localhost:3306/rent_vehicle_db"`
   - `JWT_SECRET` (minimum 32 random characters)
   - `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USER`, `EMAIL_PASS`, `EMAIL_FROM` (for Gmail App Password / SMTP)
   - `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` (Razorpay test keys)
   - `GOOGLE_CLIENT_ID` & optional `GOOGLE_MAPS_API_KEY`
   - Dev-friendly defaults already in `.env.example`: `SMS_PROVIDER="MOCK"`, `AI_DAMAGE_PROVIDER="MOCK"`, `MIN_RETAINED_FUEL_ML=500`, `SHOP_TIMEZONE="Asia/Kolkata"`.
3. Install dependencies, apply Prisma schema, and generate Prisma Client:
   ```bash
   npm install
   npx prisma migrate deploy
   npm run prisma:generate
   ```
   *(If pulling the `isDemo` user field update onto an existing local database, run `npx prisma migrate dev --name add_demo_account_flag` before generating.)*
4. Seed initial accounts (via environment variables — never hardcoded), single-shop location, the **6 agreed Indian vehicles** (`Royal Enfield Classic 350`, `Bajaj Pulsar 150`, `Hero Splendor Plus`, `TVS Apache RTR 160`, `Honda Activa 6G`, `TVS Jupiter 125`), and isolated synthetic demo accounts (`DEMO_LOGIN_ENABLED=true`):
   ```powershell
   $env:SEED_ADMIN_EMAIL="admin@rentvehicle.local"
   $env:SEED_ADMIN_PASSWORD="StrongAdmin@Password1"
   $env:SEED_ADMIN_PHONE="+919000000001"
   $env:SEED_SHOPKEEPER_EMAIL="shop@rentvehicle.local"
   $env:SEED_SHOPKEEPER_PASSWORD="StrongShop@Password1"
   $env:SEED_SHOPKEEPER_PHONE="+919000000002"
   npm run prisma:seed
   ```
   - Evaluators access demo roles via the **Explore Demo** panel on `/login` (`Customer`, `Shopkeeper`, `Admin`) — no hardcoded passwords exist in frontend code.
   - To reset all isolated demo sample bookings/payments/deposits/handovers back to defaults, run:
     ```bash
     npm run prisma:seed:reset-demo
     ```
   - Set `DEMO_LOGIN_ENABLED=false` in `backend/.env` before live production deployment to disable demo sign-in.
   *(Set `SEED_DEMO_VEHICLES="false"` if you prefer an empty fleet instead of the 6 Indian bikes & scooters.)*
5. Start the backend API server:
   ```bash
   npm run dev
   ```
   Verify health at `GET http://localhost:5000/api/health`.

---

## 4. Frontend Setup (`frontend/`)

1. Copy the frontend environment template:
   ```bash
   cd frontend
   cp .env.example .env
   ```
2. Ensure `frontend/.env` points to the running Express backend:
   ```env
   VITE_API_BASE_URL=http://localhost:5000/api
   ```
3. Install packages and start Vite dev server:
   ```bash
   npm install
   npm run dev
   ```
4. Open `http://localhost:5173`.

---

## 5. Production Build

```bash
cd frontend
npm run build
npm run preview
```

Vite outputs optimized code-split bundles (`react-vendor`, `charts-vendor`, `ui-vendor`, and per-route chunks) into `frontend/dist/`.
