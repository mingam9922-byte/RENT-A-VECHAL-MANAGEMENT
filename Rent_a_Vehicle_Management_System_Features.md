# Rent a Vehicle Management System

## Features & Requirements --- Working Draft

**Project scope:** B.Tech CSE Minor Project\
**Business model:** Single rental shop, one shopkeeper, one admin,
multiple customers and multiple vehicles\
**Vehicle category:** Indian two-wheelers (bikes and scooters)

> This document captures the features and business rules discussed so
> far. Items marked **Pending decision** are not final. Recommendations
> are identified separately from confirmed requirements.

------------------------------------------------------------------------

## 1. User Roles

### 1.1 Customer

Customers can register, browse vehicles, make bookings and payments,
collect and return vehicles, view their history, and raise complaints.

### 1.2 Shopkeeper

The shopkeeper manages the single rental shop, vehicles, bookings,
pickup and return verification, inspections, maintenance, and proposed
penalties.

### 1.3 Admin

The admin manages and monitors customers, the shopkeeper, vehicles,
bookings, payments, refunds, complaints, damage reports, penalties, and
analytics.

------------------------------------------------------------------------

## 2. Registration and Login

### Customer registration

-   Collect customer name, mobile number, email address, and password.
-   Verify email using an OTP.
-   Provide **Continue with Google** as an additional login/registration
    option.
-   Aadhaar and driving-licence verification will be simulated for the
    college demonstration unless an authorised real verification
    integration is available.
-   Capture a customer face reference during registration for manual
    identity comparison at pickup.

### Security and privacy requirements

-   Do not expose passwords, full Aadhaar details, or payment
    credentials to the admin or shopkeeper.
-   Avoid storing full Aadhaar numbers or unnecessary identity-document
    images.
-   Show verification status/reference rather than sensitive identity
    data.
-   Protect personal data with access controls, encryption where
    appropriate, consent, retention rules, and audit logs.
-   Clearly label simulated Aadhaar/licence verification as a demo
    feature.

------------------------------------------------------------------------

## 3. Google Maps Integration

A single rental shop is in scope. The same registered shop location is
shown in all three panels.

### Customer panel

-   Show the rental shop's address during the booking journey.
-   Provide a map option that opens/displays the shop location.
-   Allow the customer to open directions to the shop in Google Maps.

### Shopkeeper panel

-   Display the registered shop location on Google Maps.

### Admin panel

-   Display the same registered shop location on Google Maps.

### Scope boundary

-   This is **shop-location display**, not live tracking.
-   Customer live location and vehicle GPS tracking are not included in
    the current minor-project scope.
-   Multiple shops are not included.

**Implementation direction:** A Google Maps embed or Maps JavaScript API
can display the map inside the website. A Google Maps directions URL can
open navigation separately. API key restrictions and applicable
billing/configuration must be handled.

------------------------------------------------------------------------

## 4. Vehicle Browsing and Management

### Customer

-   Browse available Indian bikes and scooters.
-   View vehicle details, images, rental price, and availability.
-   See unavailable vehicles/slots as not bookable.

### Shopkeeper

-   Add, edit, and manage vehicle details, images, rental rates, and
    status.
-   Mark vehicles as available, pre-booked, rented, under maintenance,
    or unavailable.

### Admin

-   View and manage all vehicles and their records.

### Availability rules

-   Availability must be checked for the selected physical vehicle and
    requested pickup/return time.
-   Overlapping confirmed bookings must not be allowed for the same
    vehicle.
-   The availability check must happen on the backend, not only in the
    browser.
-   Prevent simultaneous double-booking using database
    transactions/locking or an equivalent safe mechanism.
-   Consider a return/inspection buffer before the next booking.
-   A vehicle under maintenance must be blocked from new bookings until
    the shopkeeper marks maintenance complete.

------------------------------------------------------------------------

## 5. Booking and Booking Extension

### Standard booking

-   Customer selects a vehicle and pickup/return date and time.
-   The system checks vehicle availability.
-   The booking price and disclosed charges are shown before payment.
-   Once confirmed, the booking price is locked for that booking even if
    the shopkeeper later changes the vehicle's rental price.

### Extra-time / extension option

-   Before the booking ends, the customer can check whether the same
    vehicle is free for an extension.
-   If there is no conflicting next booking, show the **Extend Booking /
    Extra Time** option.
-   If another customer has booked that vehicle for the required later
    time, do not show/allow the extension.
-   The customer pays the applicable additional rental charge before the
    booking end time is updated.
-   The extension rate must be configured and disclosed.

**Pending decision:** The exact extra-time rental rate has not been
finalised.

------------------------------------------------------------------------

## 6. Payments, GST, and Security Deposit

### Checkout

Rental charges and the refundable security deposit are collected
together in one checkout/payment.

Keep rental and deposit amounts as separate ledger entries even though
the customer pays them together.

### Illustrative example supplied by the user

-   Base rental: ₹100
-   Example GST at 18%: ₹18
-   Rental total including example GST: ₹118
-   Illustrative security deposit: ₹1,000
-   Total checkout: ₹1,118

The example GST rate is illustrative only. The actual rate and tax
treatment must follow applicable rules.

### Price transparency

-   Display the rental price inclusive of applicable GST.
-   Clearly show the refundable security deposit and any other disclosed
    charge.
-   Do not add hidden charges at the shop.
-   The confirmed booking price remains locked.

### Security deposit refund

-   If the booking is cancelled, refund 100% of the security deposit.
-   If the ride is completed and no damage/deduction is established,
    refund 100% of the deposit.
-   If verified damage or another valid, evidenced deduction applies,
    deduct the approved amount and refund the balance.
-   On an approved clean return, the system initiates the refund without
    requiring a separate admin approval.
-   Show refund states such as eligible, initiated, completed, or
    failed. Bank/payment-gateway settlement may take time.

### Cancellation rental refund policy

The user's proposed example is: - Base rental: ₹100 - Example GST: ₹18 -
Customer pays: ₹118 - On cancellation, ₹18 GST is deducted and ₹100 is
refunded. - Security deposit is refunded 100%.

**Important implementation caveat:** Actual GST cancellation/refund
handling must follow applicable tax and accounting rules. Do not assume
that GST is always simply retained; implement the final policy after
validating the applicable treatment.

------------------------------------------------------------------------

## 7. Late Return Penalty

The user revised the earlier high penalty proposal.

-   Late penalty is separate from the normal extra-time rental charge.
-   If an extension is available and approved, the customer pays the
    extra rental charge.
-   If extension is unavailable and the customer returns late, a penalty
    applies.
-   The intended penalty is a small additional amount of approximately
    **₹20--₹30 for every late hour**, to discourage late return.
-   The penalty should not make late return seem like a cheaper
    substitute for a valid extension.

**Pending decisions:** - Exact penalty amount: ₹20 or ₹30 per hour. -
Whether any grace period applies. - How partial hours are rounded (for
example, whether 20 minutes late counts as one full hour). - Whether the
penalty is deducted from the deposit or collected separately.

The penalty rule must be clearly disclosed before booking and must be
applied consistently.

------------------------------------------------------------------------

## 8. QR Code and Pickup Verification

-   Generate a unique QR code/token for each confirmed booking.
-   QR token must be random, hard to guess, time-limited where
    appropriate, and must not contain sensitive personal information.
-   At pickup, the shopkeeper scans the QR code.
-   The backend validates booking status, payment status, vehicle, and
    shopkeeper access.
-   Send a pickup OTP to the customer's registered mobile number.
-   Customer shares the OTP with the shopkeeper, who verifies it.
-   Shopkeeper manually compares the customer's face with the
    registration face reference.
-   If identity does not match, block handover and flag the case for
    admin review.
-   After successful pickup, mark the QR token as used so it cannot be
    reused.

QR identifies the booking; OTP and manual face comparison help verify
the person collecting the vehicle.

------------------------------------------------------------------------

## 9. Vehicle Pickup and Return Inspection

### At pickup

-   Record the vehicle condition before handover.
-   Capture photos from consistent angles: front, rear, left, right, and
    relevant dashboard/accessory views.
-   Record existing damage and included accessories.

### At return

-   Capture corresponding return photos.
-   Compare pickup and return condition.
-   AI may assist in identifying possible new major damage.
-   AI must not make the final damage decision automatically.
-   Shopkeeper reviews the evidence and proposed damage report.
-   Minor scratches should not automatically trigger a deduction.
-   Major damage, broken mirrors/glass, or missing/broken accessories
    may be considered for a deduction when supported by evidence.
-   Deduction should reflect a reasonable, evidenced repair/replacement
    cost, not an arbitrary amount.
-   Customer must be shown the proposed deduction and allowed to dispute
    it.
-   Admin reviews disputed cases and makes the final decision.

------------------------------------------------------------------------

## 10. Fuel Policy

-   Fuel is paid for separately by the customer; it is not included in
    the rental price.
-   Shopkeeper ensures at least **500 ml reserve fuel** at pickup.
-   At return, the first 500 ml is excluded from any fuel
    buyback/reimbursement.
-   Fuel above 500 ml may be measured manually and reimbursed at the
    agreed rate.

Formula:

`Eligible fuel quantity = max(0, return fuel quantity - 500 ml)`

The measurement method and reimbursement rate must be disclosed.

**Pending decision:** Whether a charge applies if the vehicle is
returned with less than the required 500 ml reserve.

------------------------------------------------------------------------

## 11. Vehicle Maintenance

-   Shopkeeper can mark a vehicle as under maintenance.
-   A vehicle under maintenance cannot be booked.
-   Record maintenance reason, start date, and expected completion date.
-   Shopkeeper manually marks the vehicle available after maintenance is
    complete.
-   Keep vehicle history of bookings, damage/inspection records, and
    maintenance.

------------------------------------------------------------------------

## 12. Customer Booking and Rental History

Customer must have a History section containing:

-   Upcoming bookings.
-   Active rentals.
-   Completed rentals.
-   Cancelled bookings.
-   Payment history, with rental, GST, and deposit shown separately.
-   Refund history and refund status.
-   Late-penalty history.
-   Damage deductions, if any.
-   Booking details: booking ID, vehicle, pickup/return date and time,
    and booking status.

Each booking should have a unique Booking ID that can be used in
customer support/complaints.

------------------------------------------------------------------------

## 13. Complaints and Customer Support

-   Customer can raise a complaint about issues such as being given the
    wrong vehicle, refusal to honour a confirmed booking, payment
    problems, or disputed deductions.
-   Complaint should be linked to a booking ID.
-   Customer can provide a description and supporting evidence.
-   Admin reviews the complaint and may request a shopkeeper response.
-   Admin can resolve the complaint, issue a warning, or approve a
    refund where justified.
-   A complaint must not automatically result in shopkeeper removal.
-   A customer should not be forced to accept a different vehicle
    without consent.

Suggested complaint statuses: - Submitted - Under Review - Shopkeeper
Response - Resolved - Rejected - Refund Approved

------------------------------------------------------------------------

## 14. Penalty and Deduction Controls

The shopkeeper may need to propose charges for valid cases such as late
return, damage, missing accessories, or a fuel-policy violation.

Recommended safeguards: - Use predefined reasons. - Require supporting
evidence. - Notify the customer. - Allow the customer to dispute the
charge. - Keep an audit trail. - Admin reviews disputed charges.

Unrestricted arbitrary penalties should not be allowed.

------------------------------------------------------------------------

## 15. Admin Panel

Admin should be able to: - View/manage customers and the single
shopkeeper account. - View/manage vehicles. - View bookings and booking
statuses. - Monitor payments, deposits, and refunds. - Review complaints
and disputes. - Review damage reports and proposed deductions. - Monitor
maintenance records. - View penalties and their status. - View basic
analytics.

Admin must not be able to view customer passwords, full Aadhaar details,
or sensitive payment credentials. Sensitive admin actions should be
recorded in audit logs.

### Suggested analytics

-   Total bookings.
-   Total completed/cancelled bookings.
-   Available, rented, and maintenance vehicles.
-   Rental revenue.
-   Deposit/refund totals and pending refunds.
-   Pending complaints and disputes.

------------------------------------------------------------------------

## 16. Notifications and Reminders

Recommended features: - Booking confirmation. - Payment confirmation. -
Pickup reminder. - Return-time reminder. - Extension result. -
Cancellation confirmation. - Refund status update. - Complaint status
update. - Penalty/damage deduction notice.

The exact notification channels (email, SMS, or in-app) are to be
selected during technology planning.

------------------------------------------------------------------------

## 17. Reviews and Ratings

**Pending decision --- not yet confirmed by the user.**

Suggested design: - Customer may rate the vehicle after a completed
rental. - Customer may write an experience/review. - Optionally separate
vehicle-condition rating from shopkeeper-service rating. - Only
customers with a completed booking should be able to submit a verified
review.

------------------------------------------------------------------------

## 18. Recommended Technology Planning (Not Yet Finalised)

The technology stack has not yet been selected. Options to discuss:

  Layer                  Options to evaluate
  ---------------------- -------------------------------------------------------
  Frontend               HTML, CSS, JavaScript; or React
  Backend                Node.js/Express, Django, PHP/Laravel, or Spring Boot
  Database               MySQL or PostgreSQL
  Authentication         Email OTP, Google OAuth, secure password hashing
  Maps                   Google Maps Embed or Maps JavaScript API
  QR                     Secure server-generated booking token and QR display
  Payments               A suitable payment gateway with test/sandbox mode
  Notifications          Email and/or SMS provider
  AI damage assistance   Optional image-comparison service/model
  Hosting                To be selected based on stack, budget, and demo needs

No technology choice in this table should be treated as final until
discussed.

------------------------------------------------------------------------

## 19. Scope Boundaries for the Minor Project

Included: - One rental shop. - One shopkeeper account. - One admin
role. - Multiple customers and two-wheelers. - Booking, availability,
payment, deposit, cancellation, extension, and late-return rules. - QR +
OTP + manual identity check. - Shop location on Google Maps. -
Pickup/return inspection and dispute workflow. - Customer history and
complaints. - Maintenance and basic admin analytics.

Not included in the current scope: - Multiple rental
shops/marketplace. - Live GPS tracking of customer or vehicle. -
Automatic AI final decision on damage. - Real Aadhaar authentication
unless an authorised integration is available. - Unnecessary advanced
features such as blockchain or cryptocurrency.

------------------------------------------------------------------------

## 20. Open Decisions to Finalise

1.  Exact late penalty: ₹20 or ₹30 per hour.
2.  Grace period for late return, if any.
3.  Treatment of partial late hours.
4.  Whether late penalty is deducted from deposit or collected
    separately.
5.  Exact extension rental rate.
6.  Fuel-shortage rule if returned below 500 ml.
7.  Final legally compliant GST/cancellation accounting treatment.
8.  Whether reviews and ratings are included.
9.  Which frontend, backend, and database technologies to use.
10. Payment gateway and notification provider for the demonstration.

------------------------------------------------------------------------

**Document status:** Working feature specification. Confirmed
requirements and pending decisions are deliberately separated. This
document can be updated as the feature and technology discussions
continue.
