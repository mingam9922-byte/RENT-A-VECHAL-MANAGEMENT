const bcrypt = require('bcrypt');
const env = require('../config/environment');
const { prisma } = require('../config/database');
const emailService = require('./email.service');
const googleService = require('./google.service');
const AppError = require('../utils/appError');
const { generateNumericOtp, hashOtp, verifyOtpHash } = require('../utils/otp');
const { signAuthToken } = require('../utils/jwt');

// Used to keep login response timing consistent when an account is missing or passwordless.
const DUMMY_BCRYPT_HASH = '$2b$10$CwTycUXWue0Thq9StjUM0uJ8hX9k4hS9h6iC7Y8bW6dG4u4vK9G2u';

/**
 * Strips sensitive fields (such as passwordHash) before returning a user object.
 *
 * @param {object} user
 * @returns {object}
 */
function formatSafeUser(user) {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    role: user.role,
    isEmailVerified: user.isEmailVerified,
    isActive: user.isActive,
    isDemo: Boolean(user.isDemo),
    createdAt: user.createdAt,
  };
}

/**
 * Registers a new CUSTOMER account and dispatches an email verification OTP.
 * Public registration always enforces role = CUSTOMER.
 *
 * @param {{ fullName: string, email: string, phone: string, password: string }} input
 * @returns {Promise<{ user: object }>}
 */
async function registerCustomer({ fullName, email, phone, password }) {
  const existingUser = await prisma.user.findFirst({
    where: {
      OR: [{ email }, { phone }],
    },
    select: { id: true },
  });

  if (existingUser) {
    throw new AppError('An account with the provided email or phone number already exists', 409);
  }

  const passwordHash = await bcrypt.hash(password, env.bcryptSaltRounds);
  const otp = generateNumericOtp();
  const otpHash = await hashOtp(otp);
  const expiresAt = new Date(Date.now() + env.otpExpiryMinutes * 60 * 1000);

  const createdUser = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        fullName,
        email,
        phone,
        passwordHash,
        role: 'CUSTOMER',
        isEmailVerified: false,
        isActive: true,
      },
    });

    await tx.emailOTP.create({
      data: {
        userId: user.id,
        otpHash,
        expiresAt,
        isUsed: false,
      },
    });

    return user;
  });

  try {
    await emailService.sendOtpEmail({
      to: createdUser.email,
      fullName: createdUser.fullName,
      otp,
      expiresInMinutes: env.otpExpiryMinutes,
    });
  } catch (error) {
    // Clean up newly created unverified user if OTP email delivery fails so the user can retry.
    await prisma.user.delete({ where: { id: createdUser.id } }).catch(() => {});
    throw error;
  }

  return {
    user: formatSafeUser(createdUser),
  };
}

/**
 * Verifies a user's email address using a valid, unexpired, unused OTP.
 *
 * @param {{ email: string, otp: string }} input
 * @returns {Promise<void>}
 */
async function verifyEmailOtp({ email, otp }) {
  const user = await prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      isEmailVerified: true,
      isActive: true,
    },
  });

  if (!user || user.isEmailVerified || !user.isActive) {
    throw new AppError('Invalid or expired OTP', 400);
  }

  const latestOtp = await prisma.emailOTP.findFirst({
    where: { userId: user.id },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
  });

  if (!latestOtp || latestOtp.isUsed || latestOtp.expiresAt <= new Date()) {
    throw new AppError('Invalid or expired OTP', 400);
  }

  const isOtpValid = await verifyOtpHash(otp, latestOtp.otpHash);
  if (!isOtpValid) {
    throw new AppError('Invalid or expired OTP', 400);
  }

  await prisma.$transaction(async (tx) => {
    const marked = await tx.emailOTP.updateMany({
      where: {
        id: latestOtp.id,
        isUsed: false,
      },
      data: {
        isUsed: true,
      },
    });

    if (marked.count !== 1) {
      throw new AppError('Invalid or expired OTP', 400);
    }

    await tx.emailOTP.updateMany({
      where: {
        userId: user.id,
        isUsed: false,
      },
      data: {
        isUsed: true,
      },
    });

    await tx.user.update({
      where: { id: user.id },
      data: { isEmailVerified: true },
    });
  });
}

/**
 * Generates and emails a fresh OTP for an unverified user while enforcing resend cooldown.
 * Does not reveal whether an email address exists or is already verified.
 *
 * @param {{ email: string }} input
 * @returns {Promise<void>}
 */
async function resendVerificationOtp({ email }) {
  const user = await prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      fullName: true,
      email: true,
      isEmailVerified: true,
      isActive: true,
    },
  });

  if (!user || user.isEmailVerified || !user.isActive) {
    return;
  }

  const latestOtp = await prisma.emailOTP.findFirst({
    where: { userId: user.id },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
  });

  const cooldownMs = env.otpResendCooldownSeconds * 1000;
  if (latestOtp && Date.now() - latestOtp.createdAt.getTime() < cooldownMs) {
    throw new AppError('Please wait before requesting another verification OTP', 429);
  }

  const otp = generateNumericOtp();
  const otpHash = await hashOtp(otp);
  const expiresAt = new Date(Date.now() + env.otpExpiryMinutes * 60 * 1000);

  await prisma.$transaction(async (tx) => {
    await tx.emailOTP.updateMany({
      where: {
        userId: user.id,
        isUsed: false,
      },
      data: {
        isUsed: true,
      },
    });

    await tx.emailOTP.create({
      data: {
        userId: user.id,
        otpHash,
        expiresAt,
        isUsed: false,
      },
    });
  });

  await emailService.sendOtpEmail({
    to: user.email,
    fullName: user.fullName,
    otp,
    expiresInMinutes: env.otpExpiryMinutes,
  });
}

/**
 * Authenticates a user with email and password and issues a signed JWT.
 *
 * @param {{ email: string, password: string }} input
 * @returns {Promise<{ token: string, tokenType: string, expiresIn: string, user: object }>}
 */
async function loginWithPassword({ email, password }) {
  const user = await prisma.user.findUnique({
    where: { email },
  });

  if (!user || !user.passwordHash) {
    await bcrypt.compare(password, DUMMY_BCRYPT_HASH);
    throw new AppError('Invalid email or password', 401);
  }

  const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
  if (!isPasswordValid) {
    throw new AppError('Invalid email or password', 401);
  }

  if (!user.isEmailVerified) {
    throw new AppError('Please verify your email address before logging in', 403);
  }

  if (!user.isActive) {
    throw new AppError('Your account is inactive. Please contact support', 403);
  }

  const token = signAuthToken({ userId: user.id, role: user.role });

  return {
    token,
    tokenType: 'Bearer',
    expiresIn: env.jwtExpiresIn,
    user: formatSafeUser(user),
  };
}

/**
 * Authenticates or registers a CUSTOMER account using a verified Google ID token.
 *
 * @param {{ idToken: string }} input
 * @returns {Promise<{ token: string, tokenType: string, expiresIn: string, user: object }>}
 */
async function loginWithGoogle({ idToken }) {
  const googleProfile = await googleService.verifyGoogleIdToken(idToken);

  let user = await prisma.user.findUnique({
    where: { email: googleProfile.email },
  });

  if (user) {
    if (!user.isActive) {
      throw new AppError('Your account is inactive. Please contact support', 403);
    }

    if (!user.isEmailVerified) {
      user = await prisma.user.update({
        where: { id: user.id },
        data: { isEmailVerified: true },
      });
    }
  } else {
    user = await prisma.user.create({
      data: {
        fullName: googleProfile.fullName,
        email: googleProfile.email,
        phone: null,
        passwordHash: null,
        role: 'CUSTOMER',
        isEmailVerified: true,
        isActive: true,
      },
    });
  }

  const token = signAuthToken({ userId: user.id, role: user.role });

  return {
    token,
    tokenType: 'Bearer',
    expiresIn: env.jwtExpiresIn,
    user: formatSafeUser(user),
  };
}

/**
 * Returns whether evaluator demo login is enabled and which demo roles are seeded.
 * Never exposes passwords or private credentials.
 */
async function getDemoLoginStatus() {
  if (!env.demo?.enabled) {
    return {
      demoLoginEnabled: false,
      availableRoles: [],
    };
  }

  const demoUsers = await prisma.user.findMany({
    where: { isDemo: true, isActive: true, isEmailVerified: true },
    select: { role: true },
  });

  const seededRoles = new Set(demoUsers.map((u) => u.role));
  const availableRoles = ['CUSTOMER', 'SHOPKEEPER', 'ADMIN'].filter((r) => seededRoles.has(r));

  return {
    demoLoginEnabled: true,
    availableRoles,
  };
}

/**
 * Issues a JWT for a seeded, strictly isolated demo account (`isDemo = true`).
 * Never grants access to real non-demo accounts or accepts arbitrary emails.
 *
 * @param {{ role: 'CUSTOMER' | 'SHOPKEEPER' | 'ADMIN' }} input
 */
async function loginDemoAccount({ role }) {
  if (!env.demo?.enabled) {
    throw new AppError('Demo login is disabled in this environment', 403);
  }

  const demoEmail = env.demo.emailsByRole[role];
  const user = await prisma.user.findFirst({
    where: {
      email: demoEmail,
      role,
      isDemo: true,
    },
  });

  if (!user) {
    throw new AppError(
      `Demo ${role} account is not seeded yet. Run the database seed script first.`,
      404
    );
  }

  if (!user.isActive || !user.isEmailVerified) {
    throw new AppError('Demo account is inactive or unverified', 403);
  }

  const token = signAuthToken({ userId: user.id, role: user.role });

  return {
    token,
    tokenType: 'Bearer',
    expiresIn: env.jwtExpiresIn,
    demoMode: true,
    user: formatSafeUser(user),
  };
}

module.exports = {
  formatSafeUser,
  registerCustomer,
  verifyEmailOtp,
  resendVerificationOtp,
  loginWithPassword,
  loginWithGoogle,
  getDemoLoginStatus,
  loginDemoAccount,
};
