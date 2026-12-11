# Frontend Upgrade: Real Indian Vehicle Photos + Demo Accounts

## Project

**Rent Vehicle Management System**\
Scope: Indian-market motorcycles and scooters only. Do not add cars or
Chinese brands/models.

This document is an implementation brief for the existing React frontend
and its connected backend. Follow the existing project structure and
design system; do not rebuild the application from scratch.

------------------------------------------------------------------------

## 1. Replace vehicle emojis with real vehicle photographs

### Current issue

Vehicle cards currently use motorcycle/scooter emojis or logo-like
placeholders. These are acceptable as temporary placeholders but should
not be the final vehicle presentation.

### Required result

-   Show a real photograph of the exact motorcycle or scooter on every
    vehicle card and vehicle-details page.
-   Use a consistent image style: clean product/studio photographs,
    preferably a three-quarter front-side view, with a neutral or
    uncluttered background.
-   Keep images properly cropped with `object-fit: contain` (preferred
    for product photos) or `cover` only when the full vehicle remains
    clearly visible.
-   Maintain consistent image dimensions/aspect ratio across cards.
-   Add a graceful fallback image if an image fails to load. Do not fall
    back to an emoji unless no image asset is available.
-   Add meaningful `alt` text, e.g. `TVS Jupiter scooter`.
-   Optimize images for web delivery (WebP/AVIF where supported),
    reasonable file sizes, and lazy-load images below the fold.
-   Ensure images work in local development and after deployment on
    Vercel/Render. Avoid temporary local computer paths.

### Vehicle catalogue scope

Use only the models already present in the project's vehicle
catalogue/database and the Indian brands agreed for this project, such
as: - Royal Enfield - Hero - Honda - TVS - Bajaj

Previously mentioned example models include Royal Enfield Classic 350,
Bajaj Pulsar 150, Hero Splendor Plus, TVS Apache RTR 160, Honda Activa
6G and TVS Jupiter. Treat these as examples to check against the actual
catalogue, not permission to add them if they are absent. Yamaha and
Suzuki models appeared in an earlier draft list, but they were not among
the explicitly named Indian brands for this project; do not add them
without the user's approval.

Do not invent additional models or silently change the catalogue. Do not
add Chinese brands, cars, or vehicles outside the agreed
bikes-and-scooters scope.

### Image sourcing and asset rules

1.  Prefer official manufacturer media/product pages or properly
    licensed image sources.
2.  Do not hotlink random Google Images thumbnails or use images with
    watermarks.
3.  Do not use an image of a different model just because it looks
    similar.
4.  Save approved images in the project's public asset directory, for
    example: `frontend/public/images/vehicles/`
5.  Use descriptive, stable filenames, for example:
    `royal-enfield-classic-350.webp` `honda-activa-6g.webp`
    `tvs-jupiter.webp`
6.  Keep a mapping between each vehicle record and its image path.
    Prefer a database/API `imageUrl` field if the current architecture
    already supports it; otherwise use a central frontend mapping keyed
    by a stable vehicle ID or slug.
7.  If a model has no verified image yet, show a neutral "Image coming
    soon" placeholder. Never show a wrong vehicle photo.

### Suggested data shape

Adapt this to the existing code instead of duplicating or replacing
current models:

``` js
{
  id: "stable-existing-id",
  name: "Existing vehicle model name",
  brand: "Existing brand",
  type: "bike", // or "scooter"
  imageUrl: "/images/vehicles/example-model.webp"
}
```

### UI acceptance checklist

-   [ ] Every listed bike/scooter has the correct model photo.
-   [ ] No emoji is used as the main vehicle image.
-   [ ] Card images have consistent sizing and alignment.
-   [ ] Images look correct on mobile, tablet, and desktop.
-   [ ] Broken/missing image URLs show a graceful placeholder.
-   [ ] Vehicle name, price, availability and booking actions remain
    unchanged.
-   [ ] Images load correctly in the deployed website.

------------------------------------------------------------------------

## 2. Add demo access for project evaluation

### Goal

Provide a clearly labelled **Demo Login** option so an evaluator can
explore the website without creating real customer accounts or making
real payments.

### Required demo roles

Create separate demo access for the roles that actually exist in the
application: - Customer - Shopkeeper - Admin

Do not invent a new permission system. Reuse the project's existing
role-based authentication and authorization.

### Demo login behaviour

-   Add a "Demo Login" or "Explore Demo" section on the login page.
-   Let the evaluator choose a role and sign in using seeded demo
    accounts.
-   Display a clear "DEMO ACCOUNT" label after login.
-   Use synthetic names, email addresses and records only. Never use
    real people's personal data.
-   Provide realistic sample records: a few vehicles, sample bookings,
    booking statuses, payment statuses (simulated), and relevant
    role-specific dashboard data.
-   Make it clear that demo payments are simulated. Do not connect demo
    flows to a live payment gateway or charge a real card/UPI account.
-   Do not allow demo users to change production data, credentials,
    payment settings, or real account records.
-   If demo users can create or edit records, restrict those changes to
    demo/test data and make reset possible.
-   Keep role permissions enforced by the backend. Hiding buttons in
    React alone is not security.

### Demo credentials and security

-   Create demo users through a backend seed script or a controlled
    development/demo setup, using the project's existing password
    hashing and authentication code.
-   Do not hard-code privileged admin passwords in frontend source code.
-   Do not expose production secrets, API keys, JWT secrets, database
    credentials, or payment credentials.
-   Do not use a public demo account with unrestricted production Admin
    access.
-   If the demo is publicly accessible, use a separate demo
    database/environment or strictly isolated demo records.
-   Put demo credentials in the project's evaluator instructions or a
    protected configuration, not in public source code.
-   Ensure demo login is disabled or removed for production if the team
    cannot safely isolate demo data.

### Suggested demo data

Use clearly fake records: - A demo customer with a few sample
bookings. - A demo shopkeeper with a small set of sample vehicles and
handover records. - A demo admin with read-only or safely restricted
overview access. - Sample booking states such as Pending, Confirmed,
Completed and Cancelled. - Clearly labelled simulated payment/refund
entries.

### Demo acceptance checklist

-   [ ] Evaluator can find the Demo Login option easily.
-   [ ] Customer, Shopkeeper and Admin demos open the correct
    dashboards.
-   [ ] Each role sees only its permitted pages and actions.
-   [ ] Demo records are synthetic and separate from real user data.
-   [ ] No real payment can be initiated from demo mode.
-   [ ] Demo credentials are not privileged production credentials.
-   [ ] Demo data can be reset or restored.
-   [ ] Demo access works on the deployed site.

------------------------------------------------------------------------

## 3. Implementation instructions for the coding agent

Before editing: 1. Inspect the existing React frontend and identify the
vehicle listing, vehicle details, login, and dashboard components. 2.
Inspect the existing vehicle data source/API and list the exact vehicle
models already supported. 3. Inspect the backend authentication, roles,
seed scripts, and database schema before designing demo accounts. 4.
Report the files that will be changed and any backend/database changes
required.

Then implement in small steps: 1. Add verified, model-matching vehicle
image assets and connect them to the existing vehicle records. 2. Update
the vehicle cards and detail pages to render photographs responsively.
3. Add demo login UI and connect it to the existing authentication API.
4. Add safe demo seed data and backend restrictions where required. 5.
Test all roles, responsive layouts, image fallbacks, and deployed asset
paths.

### Important constraints

-   Do not redesign unrelated pages.
-   Do not remove or rename existing features.
-   Do not change the rental pricing, booking rules, vehicle
    availability logic, or payment logic while doing this task.
-   Do not claim a feature is complete unless it has been implemented
    and tested.
-   If a required backend/API capability is missing, explain it and list
    the exact backend change needed instead of faking it in the
    frontend.
-   Preserve the existing project architecture and coding conventions.

## 4. Final report required from the coding agent

After implementation, provide: - List of files added/changed. - Exact
vehicle models for which verified photos were added. - Image
source/licensing notes. - Demo role names and how the evaluator accesses
each role (share credentials securely, not in frontend source). -
Backend/database changes and seed command, if any. - Tests performed and
results. - Any remaining limitations or models still using placeholders.
