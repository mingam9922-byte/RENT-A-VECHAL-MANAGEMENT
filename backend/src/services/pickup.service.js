const { prisma } = require('../config/database');
const AppError = require('../utils/appError');
const { acquireVehicleLock } = require('../utils/vehicleLock');
const { formatUtcToShopLocal } = require('../utils/datetime');
const { recordFinancialAudit } = require('./audit.service');

const IDENTITY_CONFIRMATION_STATEMENT =
  'I have manually verified that the person collecting the vehicle matches the booking customer.';

/**
 * Records the shopkeeper's manual identity confirmation for a scanned booking.
 *
 * @param {{ bookingId: number, shopkeeperId: number, confirmed: boolean }} params
 */
async function confirmCustomerIdentity({ bookingId, shopkeeperId, confirmed }) {
  if (confirmed !== true) {
    throw new AppError('Explicit manual identity confirmation (confirmed: true) is required', 400);
  }

  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      bookingQr: true,
      pickupVerification: true,
    },
  });

  if (!booking) {
    throw new AppError('Booking not found', 404);
  }

  if (booking.bookingStatus !== 'CONFIRMED' || booking.paymentStatus !== 'PAID') {
    throw new AppError('Booking must be CONFIRMED and PAID before identity confirmation', 400);
  }

  if (!booking.bookingQr || booking.bookingQr.isUsed || !booking.bookingQr.verifiedAt) {
    throw new AppError('Scan and verify the booking QR code before confirming customer identity', 400);
  }

  const now = new Date();
  const verification = await prisma.$transaction(async (tx) => {
    const saved = await tx.pickupVerification.upsert({
      where: { bookingId },
      create: {
        bookingId,
        customerId: booking.customerId,
        shopkeeperId,
        identityConfirmed: true,
        identityConfirmedByShopkeeperId: shopkeeperId,
        identityConfirmedAt: now,
        identityConfirmationStatement: IDENTITY_CONFIRMATION_STATEMENT,
      },
      update: {
        identityConfirmed: true,
        identityConfirmedByShopkeeperId: shopkeeperId,
        identityConfirmedAt: now,
        identityConfirmationStatement: IDENTITY_CONFIRMATION_STATEMENT,
      },
    });

    await recordFinancialAudit(tx, {
      actorUserId: shopkeeperId,
      actorRole: 'SHOPKEEPER',
      action: 'PICKUP_IDENTITY_CONFIRMED',
      entityType: 'PICKUP_VERIFICATION',
      entityId: saved.id,
      bookingId,
      metadata: {
        confirmedAt: now.toISOString(),
        statement: IDENTITY_CONFIRMATION_STATEMENT,
      },
    });

    return saved;
  });

  return {
    bookingId: booking.id,
    bookingNumber: booking.bookingNumber,
    identityConfirmed: verification.identityConfirmed,
    identityConfirmedByShopkeeperId: verification.identityConfirmedByShopkeeperId,
    identityConfirmedAt: verification.identityConfirmedAt,
    statement: verification.identityConfirmationStatement,
  };
}

/**
 * Completes vehicle pickup approval after verifying payment, QR, OTP, identity confirmation,
 * and physical vehicle availability inside a locked database transaction.
 *
 * @param {{ bookingId: number, shopkeeperId: number, pickupFuelLevel: string, pickupNotes?: string }} params
 */
async function approveVehiclePickup({ bookingId, shopkeeperId, pickupFuelLevel, pickupNotes }) {
  const initial = await prisma.booking.findUnique({
    where: { id: bookingId },
    select: { id: true, vehicleId: true },
  });

  if (!initial) {
    throw new AppError('Booking not found', 404);
  }

  return acquireVehicleLock(initial.vehicleId, async () =>
    prisma.$transaction(async (tx) => {
      if (typeof tx.$queryRaw === 'function') {
        await tx.$queryRaw`SELECT id FROM Vehicle WHERE id = ${initial.vehicleId} FOR UPDATE`;
      }

      const booking = await tx.booking.findUnique({
        where: { id: bookingId },
        include: {
          vehicle: true,
          payments: {
            where: { paymentStatus: 'SUCCESS' },
            select: { id: true, paymentStatus: true },
          },
          bookingQr: true,
          pickupVerification: true,
          handover: true,
        },
      });

      if (!booking) {
        throw new AppError('Booking not found', 404);
      }

      if (booking.handover || booking.bookingStatus === 'ACTIVE') {
        throw new AppError('Vehicle pickup has already been approved for this booking', 409);
      }

      if (booking.bookingStatus !== 'CONFIRMED') {
        throw new AppError(
          `Booking must be CONFIRMED before pickup (current status: ${booking.bookingStatus})`,
          400
        );
      }

      if (
        booking.paymentStatus !== 'PAID' ||
        !Array.isArray(booking.payments) ||
        booking.payments.length === 0
      ) {
        throw new AppError('Verified successful payment is required before vehicle pickup', 400);
      }

      if (
        !booking.bookingQr ||
        booking.bookingQr.isUsed ||
        !booking.bookingQr.verifiedAt ||
        new Date(booking.bookingQr.expiresAt) <= new Date()
      ) {
        throw new AppError('Valid QR verification is required before vehicle pickup', 400);
      }

      if (!booking.pickupVerification || !booking.pickupVerification.isVerified) {
        throw new AppError('Customer mobile OTP verification is required before vehicle pickup', 400);
      }

      if (!booking.pickupVerification.identityConfirmed) {
        throw new AppError('Manual customer identity confirmation is required before vehicle pickup', 400);
      }

      if (
        !booking.vehicle ||
        booking.vehicle.isDeleted ||
        booking.vehicle.id !== booking.vehicleId ||
        booking.vehicle.status !== 'AVAILABLE'
      ) {
        throw new AppError('Assigned vehicle is not available for handover', 400);
      }

      const qrUpdated = await tx.bookingQR.updateMany({
        where: { id: booking.bookingQr.id, isUsed: false },
        data: { isUsed: true },
      });

      if (qrUpdated.count !== 1) {
        throw new AppError('QR code has already been used for pickup', 409);
      }

      const now = new Date();

      await tx.booking.update({
        where: { id: booking.id },
        data: {
          bookingStatus: 'ACTIVE',
          actualPickupDateTime: now,
        },
      });

      await tx.vehicle.update({
        where: { id: booking.vehicleId },
        data: { status: 'RENTED' },
      });

      const handover = await tx.vehicleHandover.create({
        data: {
          bookingId: booking.id,
          vehicleId: booking.vehicleId,
          customerId: booking.customerId,
          shopkeeperId,
          pickupDateTime: now,
          scheduledReturnDateTime: booking.returnDateTime,
          pickupFuelLevel,
          pickupNotes: pickupNotes || null,
          pickupApproved: true,
          returnApproved: false,
        },
      });

      await recordFinancialAudit(tx, {
        actorUserId: shopkeeperId,
        actorRole: 'SHOPKEEPER',
        action: 'VEHICLE_PICKUP_APPROVED',
        entityType: 'VEHICLE_HANDOVER',
        entityId: handover.id,
        bookingId: booking.id,
        metadata: {
          vehicleId: booking.vehicleId,
          pickupFuelLevel,
          pickupDateTime: now.toISOString(),
        },
      });

      return {
        handover: {
          ...handover,
          pickupDateTimeLocal: formatUtcToShopLocal(handover.pickupDateTime),
          scheduledReturnDateTimeLocal: formatUtcToShopLocal(handover.scheduledReturnDateTime),
          lateHourlyRate: Number(handover.lateHourlyRate),
          latePenaltyAmount: Number(handover.latePenaltyAmount),
        },
        bookingStatus: 'ACTIVE',
        vehicleStatus: 'RENTED',
      };
    })
  );
}

module.exports = {
  IDENTITY_CONFIRMATION_STATEMENT,
  confirmCustomerIdentity,
  approveVehiclePickup,
};
