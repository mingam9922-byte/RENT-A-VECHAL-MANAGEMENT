const crypto = require('crypto');
const QRCode = require('qrcode');
const env = require('../config/environment');
const { prisma } = require('../config/database');
const AppError = require('../utils/appError');
const { formatUtcToShopLocal } = require('../utils/datetime');
const { recordFinancialAudit } = require('./audit.service');

/**
 * Computes a one-way SHA-256 hash of a raw QR token.
 * Raw tokens are never stored in the database.
 *
 * @param {string} rawToken
 * @returns {string}
 */
function hashQrToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
}

/**
 * Masks a phone number for safe display (e.g., +919876543210 -> +91******3210).
 *
 * @param {string | null | undefined} phone
 * @returns {string | null}
 */
function maskPhoneNumber(phone) {
  if (!phone) return null;
  const trimmed = String(phone).trim();
  if (trimmed.length <= 4) return '****';
  const visibleEnd = trimmed.slice(-4);
  const prefix = trimmed.startsWith('+') ? trimmed.slice(0, 3) : '';
  const maskedLen = Math.max(4, trimmed.length - prefix.length - 4);
  return `${prefix}${'*'.repeat(maskedLen)}${visibleEnd}`;
}

/**
 * Generates a cryptographically secure, opaque QR token and PNG data URL
 * for an authenticated customer's CONFIRMED & PAID booking.
 * Invalidates any previously generated QR code for the same booking.
 *
 * @param {{ bookingId: number, customerId: number }} params
 */
async function generateBookingQr({ bookingId, customerId }) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      bookingQr: true,
      payments: {
        where: { paymentStatus: 'SUCCESS' },
        select: { id: true, paymentStatus: true },
      },
    },
  });

  if (!booking) {
    throw new AppError('Booking not found', 404);
  }

  if (booking.customerId !== customerId) {
    throw new AppError('You do not have permission to generate a QR code for this booking', 403);
  }

  if (booking.bookingStatus !== 'CONFIRMED') {
    throw new AppError(
      `QR code can only be generated for CONFIRMED bookings (current status: ${booking.bookingStatus})`,
      400
    );
  }

  if (
    booking.paymentStatus !== 'PAID' ||
    !Array.isArray(booking.payments) ||
    booking.payments.length === 0
  ) {
    throw new AppError('Successful payment verification is required before generating a QR code', 400);
  }

  if (booking.bookingQr && booking.bookingQr.isUsed) {
    throw new AppError('Pickup QR code has already been used and cannot be regenerated', 400);
  }

  const now = new Date();
  const pickupLateBoundary = new Date(
    new Date(booking.pickupDateTime).getTime() + env.operations.qrPickupLateMinutes * 60 * 1000
  );
  const returnBoundary = new Date(booking.returnDateTime);
  const expiresAt = pickupLateBoundary < returnBoundary ? pickupLateBoundary : returnBoundary;

  if (expiresAt <= now) {
    throw new AppError('Booking pickup window has expired; QR code cannot be generated', 400);
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashQrToken(rawToken);

  const qrRecord = await prisma.$transaction(async (tx) => {
    const saved = await tx.bookingQR.upsert({
      where: { bookingId },
      create: {
        bookingId,
        tokenHash,
        expiresAt,
        isUsed: false,
      },
      update: {
        tokenHash,
        expiresAt,
        isUsed: false,
        verifiedAt: null,
        verifiedByShopkeeperId: null,
      },
    });

    await recordFinancialAudit(tx, {
      actorUserId: customerId,
      actorRole: 'CUSTOMER',
      action: 'BOOKING_QR_GENERATED',
      entityType: 'BOOKING_QR',
      entityId: saved.id,
      bookingId,
      metadata: { expiresAt: expiresAt.toISOString() },
    });

    return saved;
  });

  // QR contains ONLY the opaque random token — zero PII, phone, Aadhaar, or payment details.
  const qrImageDataUrl = await QRCode.toDataURL(rawToken, {
    errorCorrectionLevel: 'M',
    width: 300,
    margin: 2,
  });

  return {
    bookingId: booking.id,
    bookingNumber: booking.bookingNumber,
    qrToken: rawToken,
    qrImageDataUrl,
    expiresAt: qrRecord.expiresAt,
    expiresAtLocal: formatUtcToShopLocal(qrRecord.expiresAt),
    isUsed: qrRecord.isUsed,
  };
}

/**
 * Returns QR verification status/metadata to the authenticated booking owner
 * without exposing token hashes or silently regenerating tokens.
 *
 * @param {{ bookingId: number, customerId: number }} params
 */
async function getCustomerQrInfo({ bookingId, customerId }) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { bookingQr: true },
  });

  if (!booking) {
    throw new AppError('Booking not found', 404);
  }

  if (booking.customerId !== customerId) {
    throw new AppError('You do not have permission to view this booking QR', 403);
  }

  if (!booking.bookingQr) {
    return {
      bookingId: booking.id,
      bookingNumber: booking.bookingNumber,
      hasQr: false,
      message: 'QR code has not been generated yet. Call POST /api/bookings/:id/generate-qr.',
    };
  }

  const now = new Date();
  const isExpired = new Date(booking.bookingQr.expiresAt) <= now;

  return {
    bookingId: booking.id,
    bookingNumber: booking.bookingNumber,
    hasQr: true,
    isUsed: booking.bookingQr.isUsed,
    isExpired,
    isVerifiedByShopkeeper: Boolean(booking.bookingQr.verifiedAt),
    verifiedAt: booking.bookingQr.verifiedAt,
    expiresAt: booking.bookingQr.expiresAt,
    expiresAtLocal: formatUtcToShopLocal(booking.bookingQr.expiresAt),
  };
}

/**
 * Shopkeeper scans and verifies a customer's QR token, returning safe booking details
 * for manual identity check and pickup OTP verification.
 *
 * @param {{ qrToken: string, shopkeeperId: number }} params
 */
async function verifyScannedQr({ qrToken, shopkeeperId }) {
  const tokenHash = hashQrToken(qrToken);

  const qrRecord = await prisma.bookingQR.findUnique({
    where: { tokenHash },
    include: {
      booking: {
        include: {
          customer: {
            select: {
              id: true,
              fullName: true,
              phone: true,
              profilePhotoUrl: true,
            },
          },
          vehicle: true,
          payments: {
            where: { paymentStatus: 'SUCCESS' },
            select: { id: true, paymentStatus: true },
          },
        },
      },
    },
  });

  if (!qrRecord || !qrRecord.booking) {
    throw new AppError('Invalid QR code', 404);
  }

  if (qrRecord.isUsed) {
    throw new AppError('This QR code has already been used', 400);
  }

  const now = new Date();
  if (new Date(qrRecord.expiresAt) <= now) {
    throw new AppError('This QR code has expired', 400);
  }

  const { booking } = qrRecord;

  if (booking.bookingStatus !== 'CONFIRMED') {
    throw new AppError(
      `Booking is not eligible for pickup (status: ${booking.bookingStatus})`,
      400
    );
  }

  if (
    booking.paymentStatus !== 'PAID' ||
    !Array.isArray(booking.payments) ||
    booking.payments.length === 0
  ) {
    throw new AppError('Booking payment is not verified as SUCCESS', 400);
  }

  const pickupTimeMs = new Date(booking.pickupDateTime).getTime();
  const earlyBoundary = new Date(pickupTimeMs - env.operations.qrPickupEarlyMinutes * 60 * 1000);
  const lateBoundary = new Date(
    Math.min(
      new Date(booking.returnDateTime).getTime(),
      pickupTimeMs + env.operations.qrPickupLateMinutes * 60 * 1000
    )
  );

  if (now < earlyBoundary || now > lateBoundary) {
    throw new AppError('Current time is outside the permitted booking pickup window', 400);
  }

  if (!booking.vehicle || booking.vehicle.isDeleted || booking.vehicle.status !== 'AVAILABLE') {
    throw new AppError('Assigned vehicle is not currently available for handover', 400);
  }

  const verifiedQr = await prisma.$transaction(async (tx) => {
    const updated = await tx.bookingQR.update({
      where: { id: qrRecord.id },
      data: {
        verifiedAt: now,
        verifiedByShopkeeperId: shopkeeperId,
      },
    });

    await recordFinancialAudit(tx, {
      actorUserId: shopkeeperId,
      actorRole: 'SHOPKEEPER',
      action: 'BOOKING_QR_SCANNED',
      entityType: 'BOOKING_QR',
      entityId: updated.id,
      bookingId: booking.id,
      metadata: { verifiedAt: now.toISOString() },
    });

    return updated;
  });

  return {
    bookingId: booking.id,
    bookingNumber: booking.bookingNumber,
    customer: {
      id: booking.customer.id,
      fullName: booking.customer.fullName,
      maskedPhone: maskPhoneNumber(booking.customer.phone),
      profilePhotoUrl: booking.customer.profilePhotoUrl || null,
    },
    vehicle: {
      id: booking.vehicle.id,
      vehicleName: booking.vehicle.vehicleName,
      model: booking.vehicle.model,
      registrationNumber: booking.vehicle.registrationNumber,
      status: booking.vehicle.status,
    },
    pickupDateTime: booking.pickupDateTime,
    returnDateTime: booking.returnDateTime,
    pickupDateTimeLocal: formatUtcToShopLocal(booking.pickupDateTime),
    returnDateTimeLocal: formatUtcToShopLocal(booking.returnDateTime),
    paymentStatus: 'SUCCESS',
    verificationStatus: {
      qrVerified: true,
      verifiedAt: verifiedQr.verifiedAt,
    },
    identityConfirmationPrompt:
      'I have manually verified that the person collecting the vehicle matches the booking customer.',
  };
}

module.exports = {
  hashQrToken,
  maskPhoneNumber,
  generateBookingQr,
  getCustomerQrInfo,
  verifyScannedQr,
};
