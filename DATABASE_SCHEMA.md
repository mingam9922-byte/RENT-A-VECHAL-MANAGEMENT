# Database Schema — Rent a Vehicle Management System

ORM: **Prisma ORM** (`backend/prisma/schema.prisma`)
Database Engine: **MySQL** (`rent_vehicle_db`)

---

## 1. Enumerations (21 Enums)

| Enum | Values |
| --- | --- |
| `Role` | `CUSTOMER`, `SHOPKEEPER`, `ADMIN` |
| `VehicleType` | `BIKE`, `SCOOTER` |
| `FuelType` | `PETROL`, `ELECTRIC` |
| `RentalDuration` | `HOURLY`, `DAILY` |
| `VehicleStatus` | `AVAILABLE`, `RENTED`, `MAINTENANCE`, `INACTIVE` |
| `MaintenanceStatus` | `SCHEDULED`, `IN_PROGRESS`, `COMPLETED` |
| `NotificationType` | `BOOKING_CONFIRMED`, `BOOKING_CANCELLED`, `PAYMENT_SUCCESS`, `REFUND_SUCCESS`, `PICKUP_REMINDER`, `RETURN_REMINDER`, `LATE_RETURN`, `DAMAGE_REPORT`, `COMPLAINT_UPDATE`, `VEHICLE_MAINTENANCE`, `ADMIN_ALERT`, `GENERAL` |
| `BookingStatus` | `PENDING_PAYMENT`, `CONFIRMED`, `ACTIVE`, `COMPLETED`, `CANCELLED`, `EXPIRED` |
| `PaymentStatus` | `UNPAID`, `PAID`, `FAILED`, `REFUND_PENDING`, `PARTIALLY_REFUNDED`, `REFUNDED` |
| `ExtensionStatus` | `PENDING_PAYMENT`, `CONFIRMED`, `REJECTED`, `EXPIRED` |
| `PaymentTransactionStatus` | `CREATED`, `PENDING`, `SUCCESS`, `FAILED`, `REFUND_PENDING`, `PARTIALLY_REFUNDED`, `REFUNDED` |
| `DepositStatus` | `HELD`, `REFUND_PENDING`, `PARTIALLY_REFUNDED`, `REFUNDED`, `DEDUCTED` |
| `RefundStatus` | `INITIATED`, `PROCESSING`, `SUCCESS`, `FAILED` |
| `RefundType` | `CANCELLATION`, `DEPOSIT_RELEASE`, `COMPLAINT_RESOLUTION` |
| `InspectionType` | `PICKUP`, `RETURN` |
| `DamageImageType` | `BEFORE`, `AFTER` |
| `DamageSeverity` | `MINOR`, `MODERATE`, `MAJOR` |
| `DamageReportStatus` | `DETECTED`, `PENDING_SHOPKEEPER_REVIEW`, `APPROVED`, `REJECTED`, `DISPUTED`, `RESOLVED` |
| `LatePenaltyStatus` | `CALCULATED`, `PENDING_PAYMENT`, `PAID`, `WAIVED`, `DISPUTED` |
| `ComplaintCategory` | `WRONG_VEHICLE`, `VEHICLE_DAMAGE_DISPUTE`, `PAYMENT_ISSUE`, `REFUND_ISSUE`, `EXTRA_CHARGE`, `SHOPKEEPER_BEHAVIOUR`, `VEHICLE_CONDITION`, `OTHER` |
| `ComplaintStatus` | `OPEN`, `UNDER_REVIEW`, `WAITING_FOR_CUSTOMER`, `RESOLVED`, `REJECTED`, `CLOSED` |

---

## 2. Core Data Models (22 Tables)

### Auth & Identity
- **`User`** (`id`, `fullName`, `email` unique, `phone` unique nullable, `profilePhotoUrl`, `passwordHash`, `role`, `isEmailVerified`, `isActive`, `createdAt`, `updatedAt`)
- **`EmailOTP`** (`id`, `userId`, `otpHash`, `expiresAt`, `isUsed`, `createdAt`) -> cascades on `User` delete.

### Fleet & Maintenance
- **`Vehicle`** (`id`, `vehicleName`, `brand`, `model`, `registrationNumber` unique, `vehicleType`, `fuelType`, `engineCapacity`, `manufacturingYear`, `color`, `description`, `rentalPrice`, `rentalDuration`, `securityDeposit`, `image`, `status`, `maintenanceDescription`, `isDeleted`, `deletedAt`, `createdAt`, `updatedAt`)
- **`VehicleImage`** (`id`, `vehicleId`, `imageUrl`, `fileName`, `mimeType`, `sizeBytes`, `isPrimary`, `createdAt`)
- **`VehicleMaintenance`** (`id`, `vehicleId`, `maintenanceType`, `description`, `maintenanceCost`, `maintenanceDate`, `nextMaintenanceDate`, `startDate`, `completionDate`, `status`, `notes`, `createdAt`, `updatedAt`)

### Bookings & Extensions
- **`Booking`** (`id`, `bookingNumber` unique, `customerId`, `vehicleId`, `pickupDateTime`, `returnDateTime`, `actualPickupDateTime`, `actualReturnDateTime`, `rentalPriceSnapshot`, `rentalDuration`, `bookingStatus`, `paymentStatus`, `reservationExpiresAt`, `cancelledAt`, `cancellationReason`, `createdAt`, `updatedAt`)
  - Indexed on `[vehicleId, bookingStatus, pickupDateTime, returnDateTime]` for fast overlap validation.
- **`BookingExtension`** (`id`, `bookingId`, `oldReturnDateTime`, `requestedReturnDateTime`, `additionalRentalAmount`, `status`, `createdAt`, `updatedAt`)

### Financial Ledger & Security Deposits
- **`Payment`** (`id`, `bookingId`, `customerId`, `paymentReference` unique, `gatewayOrderId` unique, `gatewayPaymentId` unique, `rentalAmount`, `gstAmount`, `depositAmount`, `totalAmount`, `gstRatePercent`, `currency`, `paymentStatus`, `gatewayName`, `paidAt`, `createdAt`, `updatedAt`)
- **`SecurityDeposit`** (`id`, `bookingId` unique, `customerId`, `originalAmount`, `deductedAmount`, `refundableAmount`, `depositStatus`, `releasedAt`, `createdAt`, `updatedAt`)
- **`Refund`** (`id`, `paymentId`, `bookingId`, `refundReference` unique, `gatewayRefundId` unique, `rentalRefundAmount`, `gstAdjustmentAmount`, `depositRefundAmount`, `totalRefundAmount`, `refundReason`, `refundType`, `refundStatus`, `failureReason`, `processedAt`, `createdAt`, `updatedAt`)
- **`WebhookEvent`** (`id`, `gatewayName`, `eventId` unique, `eventType`, `payloadHash`, `status`, `processedAt`, `createdAt`) — ensures idempotent webhook processing.
- **`FinancialAuditLog`** (`id`, `actorUserId`, `actorRole`, `action`, `entityType`, `entityId`, `bookingId`, `amount`, `metadata` JSON, `createdAt`)

### QR Handover, Pickup Verification & Return Inspection
- **`BookingQR`** (`id`, `bookingId` unique, `tokenHash` unique, `expiresAt`, `isUsed`, `verifiedAt`, `verifiedByShopkeeperId`, `createdAt`, `updatedAt`)
- **`PickupVerification`** (`id`, `bookingId` unique, `customerId`, `shopkeeperId`, `otpHash`, `expiresAt`, `otpSentAt`, `isVerified`, `attempts`, `verifiedAt`, `identityConfirmed`, `identityConfirmedByShopkeeperId`, `identityConfirmedAt`, `identityConfirmationStatement`, `createdAt`, `updatedAt`)
- **`VehicleHandover`** (`id`, `bookingId` unique, `vehicleId`, `customerId`, `shopkeeperId`, `pickupDateTime`, `returnDateTime`, `pickupFuelLevel`, `returnFuelLevel`, `pickupNotes`, `returnNotes`, `pickupApproved`, `returnApproved`, `inspectionConfirmed`, `scheduledReturnDateTime`, `lateMinutes`, `billableLateHours`, `lateHourlyRate`, `latePenaltyAmount`, `latePenaltyCharged`, `createdAt`, `updatedAt`)
- **`FuelAdjustment`** (`id`, `handoverId`, `bookingId`, `recordedByShopkeeperId`, `pickupFuelLevel`, `returnFuelLevel`, `estimatedDifferenceMl`, `minimumRetainedFuelMl` default `500`, `compensationAmount`, `adjustmentReason`, `createdAt`)

### Damage Inspection, Penalties, Complaints & Shop Configuration
- **`DamageInspection`** (`id`, `bookingId`, `vehicleId`, `customerId`, `shopkeeperId`, `inspectionType`, `inspectionDate`, `overallCondition`, `inspectionNotes`, `createdAt`, `updatedAt`) — unique per `(bookingId, inspectionType)`
- **`DamageImage`** (`id`, `inspectionId`, `imageUrl`, `fileName`, `fileHash`, `imageType`, `imageCategory`, `uploadedAt`) — unique per `(inspectionId, fileHash)` for duplicate image prevention
- **`DamageReport`** (`id`, `bookingId`, `vehicleId`, `inspectionId`, `damageDescription`, `damageCategory`, `severity`, `isNewDamage`, `aiConfidence`, `estimatedRepairCost`, `approvedDeduction`, `shopkeeperDecision`, `adminDecision`, `deductionApplied`, `status`, `createdAt`, `updatedAt`)
- **`LatePenalty`** (`id`, `bookingId` unique, `customerId`, `scheduledReturnTime`, `actualReturnTime`, `lateMinutes`, `graceMinutes`, `billableLateHours`, `hourlyRate`, `calculatedPenalty`, `finalPenalty`, `waiverReason`, `disputeReason`, `status`, `createdAt`, `updatedAt`)
- **`Complaint`** (`id`, `complaintNumber` unique, `customerId`, `bookingId`, `complaintCategory`, `subject`, `description`, `evidenceImages` JSON, `complaintStatus`, `adminResponse`, `resolutionNotes`, `refundAmount`, `resolvedByAdminId`, `resolvedAt`, `createdAt`, `updatedAt`)
- **`ComplaintMessage`** (`id`, `complaintId`, `senderUserId`, `senderRole`, `message`, `attachments` JSON, `createdAt`)
- **`Notification`** (`id`, `recipientId`, `recipientRole`, `title`, `message`, `notificationType`, `relatedBookingId`, `reminderKey` unique, `isRead`, `readAt`, `createdAt`)
- **`SystemSetting`** (`id`, `key` unique, `value`, `updatedByAdminId`, `createdAt`, `updatedAt`)
- **`ShopLocation`** (`id`, `shopName`, `address`, `latitude`, `longitude`, `updatedByAdminId`, `updatedAt`)
- **`AdminAuditLog`** (`id`, `userId`, `userRole`, `action`, `module`, `entityId`, `description`, `createdAt`)
