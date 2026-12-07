const env = require('../config/environment');
const { prisma } = require('../config/database');
const AppError = require('../utils/appError');
const { generateNumericOtp, hashOtp, verifyOtpHash } = require('../utils/otp');
const { sanitizeSensitiveText } = require('../utils/sanitize');
const { maskPhoneNumber } = require('./qr.service');
const { recordFinancialAudit } = require('./audit.service');

/**
 * Dispatches an SMS OTP via Twilio REST API or an explicit non-production mock adapter.
 * Never pretends a real SMS was delivered when running in mock mode.
 *
 * @param {{ to: string, bookingNumber: string, otp: string, expiresInMinutes: number }} params
 * @returns {Promise<{ delivered: boolean, deliveryMode: string, notice?: string, providerSid?: string }>}
 */
async function sendSms({ to, bookingNumber, otp, expiresInMinutes }) {
  const messageBody = `Rent a Vehicle pickup OTP for booking ${bookingNumber}: ${otp}. Valid for ${expiresInMinutes} minutes. Do not share.`;

  if (env.operations.smsProvider === 'TWILIO') {
    const { twilioAccountSid, twilioAuthToken, twilioFromNumber } = env.operations;
    if (!twilioAccountSid || !twilioAuthToken || !twilioFromNumber) {
      throw new AppError('Twilio SMS credentials are not configured on the server', 503);
    }

    const endpoint = `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(
      twilioAccountSid
    )}/Messages.json`;
    const authToken = Buffer.from(`${twilioAccountSid}:${twilioAuthToken}`).toString('base64');
    const formBody = new URLSearchParams({
      To: to,
      From: twilioFromNumber,
      Body: messageBody,
    });

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${authToken}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: formBody.toString(),
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Twilio API responded with ${response.status}: ${errText}`);
      }

      const data = await response.json();
      return {
        delivered: true,
        deliveryMode: 'TWILIO',
        providerSid: data.sid,
      };
    } catch (error) {
      console.error(`[SMS Error] ${sanitizeSensitiveText(error.message)}`);
      throw new AppError('Failed to deliver pickup OTP via SMS provider', 503);
    }
  }

  if (env.operations.smsProvider === 'MOCK' && !env.isProduction) {
    console.log(
      `[DEV MOCK SMS - NOT SENT TO REAL CARRIER] To: ${maskPhoneNumber(
        to
      )} | Booking: ${bookingNumber} | Expires: ${expiresInMinutes}m`
    );
    return {
      delivered: false,
      deliveryMode: 'DEV_MOCK',
      notice:
        'Development-mode mock SMS adapter used; no real SMS was sent. Configure SMS_PROVIDER=TWILIO for live SMS delivery.',
    };
  }

  throw new AppError('SMS provider credentials are not configured on the server', 503);
}

/**
 * Generates and dispatches a booking-bound pickup OTP to the customer's registered mobile number.
 *
 * @param {{ bookingId: number, shopkeeperId: number }} params
 */
async function sendPickupOtp({ bookingId, shopkeeperId }) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      customer: {
        select: {
          id: true,
          fullName: true,
          phone: true,
        },
      },
      bookingQr: true,
      pickupVerification: true,
    },
  });

  if (!booking) {
    throw new AppError('Booking not found', 404);
  }

  if (booking.bookingStatus !== 'CONFIRMED' || booking.paymentStatus !== 'PAID') {
    throw new AppError('Booking must be CONFIRMED and PAID before sending pickup OTP', 400);
  }

  if (!booking.bookingQr || booking.bookingQr.isUsed || !booking.bookingQr.verifiedAt) {
    throw new AppError('Scan and verify the booking QR code before sending pickup OTP', 400);
  }

  if (!booking.customer || !booking.customer.phone) {
    throw new AppError('Customer does not have a registered mobile number for OTP delivery', 400);
  }

  const existing = booking.pickupVerification;
  if (existing && existing.isVerified) {
    throw new AppError('Pickup OTP has already been verified for this booking', 409);
  }

  const now = new Date();
  const cooldownMs = env.otpResendCooldownSeconds * 1000;
  if (existing && existing.otpSentAt && now.getTime() - new Date(existing.otpSentAt).getTime() < cooldownMs) {
    throw new AppError('Please wait before requesting another pickup OTP', 429);
  }

  const otp = generateNumericOtp();
  const otpHash = await hashOtp(otp);
  const expiresAt = new Date(now.getTime() + env.otpExpiryMinutes * 60 * 1000);

  const verification = await prisma.pickupVerification.upsert({
    where: { bookingId },
    create: {
      bookingId,
      customerId: booking.customerId,
      shopkeeperId,
      otpHash,
      expiresAt,
      otpSentAt: now,
      isVerified: false,
      attempts: 0,
    },
    update: {
      shopkeeperId,
      otpHash,
      expiresAt,
      otpSentAt: now,
      isVerified: false,
      attempts: 0,
      verifiedAt: null,
    },
  });

  const smsResult = await module.exports.sendSms({
    to: booking.customer.phone,
    bookingNumber: booking.bookingNumber,
    otp,
    expiresInMinutes: env.otpExpiryMinutes,
  });

  await recordFinancialAudit(prisma, {
    actorUserId: shopkeeperId,
    actorRole: 'SHOPKEEPER',
    action: 'PICKUP_OTP_SENT',
    entityType: 'PICKUP_VERIFICATION',
    entityId: verification.id,
    bookingId,
    metadata: { deliveryMode: smsResult.deliveryMode },
  });

  return {
    bookingId: booking.id,
    bookingNumber: booking.bookingNumber,
    maskedPhone: maskPhoneNumber(booking.customer.phone),
    expiresAt,
    deliveryMode: smsResult.deliveryMode,
    delivered: smsResult.delivered,
    ...(smsResult.notice ? { notice: smsResult.notice } : {}),
  };
}

/**
 * Verifies the booking-bound pickup OTP, enforcing expiry, attempt limits, and single-use.
 *
 * @param {{ bookingId: number, otp: string, shopkeeperId: number }} params
 */
async function verifyPickupOtp({ bookingId, otp, shopkeeperId }) {
  const verification = await prisma.pickupVerification.findUnique({
    where: { bookingId },
  });

  if (!verification || !verification.otpHash) {
    if (verification && verification.isVerified) {
      throw new AppError('Pickup OTP has already been verified and cannot be reused', 400);
    }
    throw new AppError('No active pickup OTP found for this booking', 400);
  }

  if (verification.isVerified) {
    throw new AppError('Pickup OTP has already been verified and cannot be reused', 400);
  }

  if (verification.attempts >= env.operations.pickupOtpMaxAttempts) {
    throw new AppError(
      'Maximum pickup OTP verification attempts exceeded. Please request a new OTP.',
      429
    );
  }

  if (!verification.expiresAt || new Date(verification.expiresAt) <= new Date()) {
    throw new AppError('Pickup OTP has expired. Please request a new OTP.', 400);
  }

  const isMatch = await verifyOtpHash(otp, verification.otpHash);
  if (!isMatch) {
    await prisma.pickupVerification.update({
      where: { id: verification.id },
      data: {
        attempts: verification.attempts + 1,
      },
    });
    throw new AppError('Invalid pickup OTP', 400);
  }

  const verifiedAt = new Date();
  const updated = await prisma.$transaction(async (tx) => {
    const saved = await tx.pickupVerification.update({
      where: { id: verification.id },
      data: {
        isVerified: true,
        verifiedAt,
        otpHash: null,
        shopkeeperId,
      },
    });

    await recordFinancialAudit(tx, {
      actorUserId: shopkeeperId,
      actorRole: 'SHOPKEEPER',
      action: 'PICKUP_OTP_VERIFIED',
      entityType: 'PICKUP_VERIFICATION',
      entityId: saved.id,
      bookingId,
      metadata: { verifiedAt: verifiedAt.toISOString() },
    });

    return saved;
  });

  return {
    bookingId: updated.bookingId,
    isVerified: updated.isVerified,
    verifiedAt: updated.verifiedAt,
  };
}

module.exports = {
  sendSms,
  sendPickupOtp,
  verifyPickupOtp,
};
