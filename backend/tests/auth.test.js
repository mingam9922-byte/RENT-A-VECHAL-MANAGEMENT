const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const jwt = require('jsonwebtoken');

// Ensure safe test env defaults before loading application modules
process.env.NODE_ENV = process.env.NODE_ENV || 'test';
process.env.DATABASE_URL =
  process.env.DATABASE_URL || 'mysql://root:test_password@localhost:3306/rent_vehicle_db';
process.env.JWT_SECRET =
  process.env.JWT_SECRET || 'test_jwt_secret_for_automated_suite_32chars';

const app = require('../src/app');
const env = require('../src/config/environment');
const { prisma } = require('../src/config/database');
const emailService = require('../src/services/email.service');
const googleService = require('../src/services/google.service');

/**
 * Starts the Express app on an ephemeral port and executes an HTTP request.
 *
 * @param {string} method
 * @param {string} path
 * @param {object|null} [body]
 * @param {Record<string, string>} [headers]
 * @returns {Promise<{statusCode: number, data: any}>}
 */
async function requestApp(method, path, body = null, headers = {}) {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

  try {
    const { port } = server.address();
    const payload = body !== null ? JSON.stringify(body) : null;
    const reqHeaders = { ...headers };
    if (payload !== null && !reqHeaders['Content-Type']) {
      reqHeaders['Content-Type'] = 'application/json';
    }

    return await new Promise((resolve, reject) => {
      const req = http.request(
        {
          hostname: '127.0.0.1',
          port,
          path,
          method,
          headers: reqHeaders,
        },
        (res) => {
          let raw = '';
          res.on('data', (chunk) => {
            raw += chunk;
          });
          res.on('end', () => {
            try {
              resolve({
                statusCode: res.statusCode,
                data: raw ? JSON.parse(raw) : null,
              });
            } catch (parseErr) {
              reject(parseErr);
            }
          });
        }
      );

      req.on('error', reject);
      if (payload !== null) {
        req.write(payload);
      }
      req.end();
    });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

/**
 * Minimal in-memory Prisma mock for User and EmailOTP operations used in auth tests.
 */
function createInMemoryPrismaStore() {
  let nextUserId = 1;
  let nextOtpId = 1;
  const users = [];
  const emailOtps = [];

  function matchesWhere(record, where = {}) {
    if (where.OR) {
      return where.OR.some((clause) => matchesWhere(record, clause));
    }
    return Object.entries(where).every(([key, value]) => record[key] === value);
  }

  function applySelect(record, select) {
    if (!record || !select) return record ? { ...record } : null;
    const out = {};
    for (const [key, enabled] of Object.entries(select)) {
      if (enabled) out[key] = record[key];
    }
    return out;
  }

  const userDelegate = {
    async findFirst({ where, select } = {}) {
      const found = users.find((u) => matchesWhere(u, where));
      return applySelect(found, select);
    },
    async findUnique({ where, select } = {}) {
      const found = users.find((u) => matchesWhere(u, where));
      return applySelect(found, select);
    },
    async findMany({ where, select } = {}) {
      const list = users.filter((u) => matchesWhere(u, where));
      return list.map((u) => applySelect(u, select));
    },
    async create(input = {}) {
      const data = input && input.data ? input.data : input;
      const now = new Date();
      const created = {
        id: nextUserId++,
        fullName: data.fullName,
        email: data.email,
        phone: data.phone ?? null,
        passwordHash: data.passwordHash ?? null,
        role: data.role || 'CUSTOMER',
        isEmailVerified: Boolean(data.isEmailVerified),
        isActive: data.isActive !== undefined ? Boolean(data.isActive) : true,
        isDemo: Boolean(data.isDemo),
        createdAt: now,
        updatedAt: now,
      };
      users.push(created);
      return { ...created };
    },
    async update({ where, data }) {
      const idx = users.findIndex((u) => matchesWhere(u, where));
      if (idx === -1) throw new Error('User not found');
      users[idx] = { ...users[idx], ...data, updatedAt: new Date() };
      return { ...users[idx] };
    },
    async delete({ where }) {
      const idx = users.findIndex((u) => matchesWhere(u, where));
      if (idx === -1) throw new Error('User not found');
      const [removed] = users.splice(idx, 1);
      return removed;
    },
  };

  const emailOtpDelegate = {
    async findFirst({ where, orderBy } = {}) {
      let list = emailOtps.filter((o) => matchesWhere(o, where));
      if (Array.isArray(orderBy) && orderBy.length > 0) {
        list = [...list].sort((a, b) => b.createdAt - a.createdAt || b.id - a.id);
      }
      return list[0] ? { ...list[0] } : null;
    },
    async create({ data }) {
      const created = {
        id: nextOtpId++,
        userId: data.userId,
        otpHash: data.otpHash,
        expiresAt: data.expiresAt,
        isUsed: Boolean(data.isUsed),
        createdAt: new Date(),
      };
      emailOtps.push(created);
      return { ...created };
    },
    async updateMany({ where, data }) {
      let count = 0;
      for (let i = 0; i < emailOtps.length; i += 1) {
        if (matchesWhere(emailOtps[i], where)) {
          emailOtps[i] = { ...emailOtps[i], ...data };
          count += 1;
        }
      }
      return { count };
    },
  };

  return {
    users,
    emailOtps,
    userDelegate,
    emailOtpDelegate,
  };
}

describe('Step 2 Authentication & User Management', () => {
  const originalUser = prisma.user;
  const originalEmailOtp = prisma.emailOTP;
  const originalTransaction = prisma.$transaction;
  const originalSendOtpEmail = emailService.sendOtpEmail;
  const originalVerifyGoogleIdToken = googleService.verifyGoogleIdToken;

  let store;
  let sentEmails;

  beforeEach(() => {
    store = createInMemoryPrismaStore();
    sentEmails = [];

    prisma.user = store.userDelegate;
    prisma.emailOTP = store.emailOtpDelegate;
    prisma.$transaction = async (fn) =>
      fn({
        user: store.userDelegate,
        emailOTP: store.emailOtpDelegate,
      });

    emailService.sendOtpEmail = async (payload) => {
      sentEmails.push(payload);
    };
  });

  afterEach(() => {
    prisma.user = originalUser;
    prisma.emailOTP = originalEmailOtp;
    prisma.$transaction = originalTransaction;
    emailService.sendOtpEmail = originalSendOtpEmail;
    googleService.verifyGoogleIdToken = originalVerifyGoogleIdToken;
  });

  const validCustomerPayload = {
    fullName: 'Aarav Sharma',
    email: 'aarav@example.com',
    phone: '+919876543210',
    password: 'Password@123',
  };

  it('1. registers a customer, enforces CUSTOMER role, hashes password/OTP, and hides secrets', async () => {
    const res = await requestApp('POST', '/api/auth/register', {
      ...validCustomerPayload,
      role: 'ADMIN',
    });

    assert.equal(res.statusCode, 201);
    assert.equal(res.data.success, true);
    assert.equal(res.data.data.user.role, 'CUSTOMER');
    assert.equal(res.data.data.user.isEmailVerified, false);
    assert.equal(res.data.data.user.passwordHash, undefined);
    assert.equal(sentEmails.length, 1);
    assert.match(sentEmails[0].otp, /^\d{6}$/);
    assert.notEqual(store.users[0].passwordHash, validCustomerPayload.password);
    assert.notEqual(store.emailOtps[0].otpHash, sentEmails[0].otp);
  });

  it('2. rejects duplicate email registration with 409', async () => {
    await requestApp('POST', '/api/auth/register', validCustomerPayload);

    const res = await requestApp('POST', '/api/auth/register', {
      ...validCustomerPayload,
      phone: '+919876543211',
    });

    assert.equal(res.statusCode, 409);
    assert.equal(res.data.success, false);
  });

  it('3. rejects duplicate phone registration with 409', async () => {
    await requestApp('POST', '/api/auth/register', validCustomerPayload);

    const res = await requestApp('POST', '/api/auth/register', {
      ...validCustomerPayload,
      email: 'other@example.com',
    });

    assert.equal(res.statusCode, 409);
    assert.equal(res.data.success, false);
  });

  it('4. verifies email OTP successfully and marks user verified and OTP used', async () => {
    await requestApp('POST', '/api/auth/register', validCustomerPayload);
    const otp = sentEmails[0].otp;

    const res = await requestApp('POST', '/api/auth/verify-email', {
      email: validCustomerPayload.email,
      otp,
    });

    assert.equal(res.statusCode, 200);
    assert.equal(res.data.success, true);
    assert.equal(store.users[0].isEmailVerified, true);
    assert.equal(store.emailOtps[0].isUsed, true);
  });

  it('5. rejects incorrect OTP with 400', async () => {
    await requestApp('POST', '/api/auth/register', validCustomerPayload);
    const wrongOtp = sentEmails[0].otp === '000000' ? '999999' : '000000';

    const res = await requestApp('POST', '/api/auth/verify-email', {
      email: validCustomerPayload.email,
      otp: wrongOtp,
    });

    assert.equal(res.statusCode, 400);
    assert.equal(store.users[0].isEmailVerified, false);
  });

  it('6. rejects expired OTP with 400', async () => {
    await requestApp('POST', '/api/auth/register', validCustomerPayload);
    store.emailOtps[0].expiresAt = new Date(Date.now() - 1000);

    const res = await requestApp('POST', '/api/auth/verify-email', {
      email: validCustomerPayload.email,
      otp: sentEmails[0].otp,
    });

    assert.equal(res.statusCode, 400);
    assert.equal(store.users[0].isEmailVerified, false);
  });

  it('7. rejects reused OTP after successful verification', async () => {
    await requestApp('POST', '/api/auth/register', validCustomerPayload);
    const otp = sentEmails[0].otp;

    const first = await requestApp('POST', '/api/auth/verify-email', {
      email: validCustomerPayload.email,
      otp,
    });
    assert.equal(first.statusCode, 200);

    const second = await requestApp('POST', '/api/auth/verify-email', {
      email: validCustomerPayload.email,
      otp,
    });
    assert.equal(second.statusCode, 400);
  });

  it('8. enforces resend OTP cooldown and invalidates previous OTP after cooldown', async () => {
    await requestApp('POST', '/api/auth/register', validCustomerPayload);

    // Immediate resend triggers cooldown (429)
    const tooSoon = await requestApp('POST', '/api/auth/resend-otp', {
      email: validCustomerPayload.email,
    });
    assert.equal(tooSoon.statusCode, 429);

    // Simulate cooldown elapsed
    store.emailOtps[0].createdAt = new Date(Date.now() - (env.otpResendCooldownSeconds + 5) * 1000);

    const res = await requestApp('POST', '/api/auth/resend-otp', {
      email: validCustomerPayload.email,
    });
    assert.equal(res.statusCode, 200);
    assert.equal(sentEmails.length, 2);
    assert.equal(store.emailOtps[0].isUsed, true);
    assert.equal(store.emailOtps[1].isUsed, false);

    // Nonexistent email returns generic 200 without revealing existence
    const unknown = await requestApp('POST', '/api/auth/resend-otp', {
      email: 'nobody@example.com',
    });
    assert.equal(unknown.statusCode, 200);
    assert.equal(unknown.data.message, res.data.message);
  });

  it('9. logs in verified active customer and returns JWT with userId and role', async () => {
    await requestApp('POST', '/api/auth/register', validCustomerPayload);
    await requestApp('POST', '/api/auth/verify-email', {
      email: validCustomerPayload.email,
      otp: sentEmails[0].otp,
    });

    const res = await requestApp('POST', '/api/auth/login', {
      email: validCustomerPayload.email,
      password: validCustomerPayload.password,
    });

    assert.equal(res.statusCode, 200);
    assert.equal(res.data.success, true);
    assert.ok(res.data.data.token);
    assert.equal(res.data.data.user.passwordHash, undefined);

    const decoded = jwt.verify(res.data.data.token, env.jwtSecret);
    assert.equal(decoded.userId, res.data.data.user.id);
    assert.equal(decoded.role, 'CUSTOMER');
  });

  it('10. rejects login with incorrect password (401)', async () => {
    await requestApp('POST', '/api/auth/register', validCustomerPayload);
    await requestApp('POST', '/api/auth/verify-email', {
      email: validCustomerPayload.email,
      otp: sentEmails[0].otp,
    });

    const res = await requestApp('POST', '/api/auth/login', {
      email: validCustomerPayload.email,
      password: 'WrongPassword@123',
    });

    assert.equal(res.statusCode, 401);
    assert.equal(res.data.message, 'Invalid email or password');
  });

  it('11. rejects login before email verification (403)', async () => {
    await requestApp('POST', '/api/auth/register', validCustomerPayload);

    const res = await requestApp('POST', '/api/auth/login', {
      email: validCustomerPayload.email,
      password: validCustomerPayload.password,
    });

    assert.equal(res.statusCode, 403);
    assert.match(res.data.message, /verify your email/i);
  });

  it('12. rejects inactive account login (403)', async () => {
    await requestApp('POST', '/api/auth/register', validCustomerPayload);
    await requestApp('POST', '/api/auth/verify-email', {
      email: validCustomerPayload.email,
      otp: sentEmails[0].otp,
    });
    store.users[0].isActive = false;

    const res = await requestApp('POST', '/api/auth/login', {
      email: validCustomerPayload.email,
      password: validCustomerPayload.password,
    });

    assert.equal(res.statusCode, 403);
    assert.match(res.data.message, /inactive/i);
  });

  it('13. allows valid JWT access to role-matched profile and logout', async () => {
    await requestApp('POST', '/api/auth/register', validCustomerPayload);
    await requestApp('POST', '/api/auth/verify-email', {
      email: validCustomerPayload.email,
      otp: sentEmails[0].otp,
    });
    const loginRes = await requestApp('POST', '/api/auth/login', {
      email: validCustomerPayload.email,
      password: validCustomerPayload.password,
    });

    const token = loginRes.data.data.token;

    const profileRes = await requestApp('GET', '/api/customer/profile', null, {
      Authorization: `Bearer ${token}`,
    });
    assert.equal(profileRes.statusCode, 200);
    assert.equal(profileRes.data.data.user.role, 'CUSTOMER');

    const logoutRes = await requestApp('POST', '/api/auth/logout', null, {
      Authorization: `Bearer ${token}`,
    });
    assert.equal(logoutRes.statusCode, 200);
  });

  it('14. rejects invalid or expired JWT with 401', async () => {
    const invalidRes = await requestApp('GET', '/api/customer/profile', null, {
      Authorization: 'Bearer invalid.jwt.token',
    });
    assert.equal(invalidRes.statusCode, 401);

    const expiredToken = jwt.sign({ userId: 1, role: 'CUSTOMER' }, env.jwtSecret, {
      expiresIn: -10,
    });
    const expiredRes = await requestApp('GET', '/api/customer/profile', null, {
      Authorization: `Bearer ${expiredToken}`,
    });
    assert.equal(expiredRes.statusCode, 401);
  });

  it('15. forbids CUSTOMER from accessing ADMIN route (403)', async () => {
    const customer = await store.userDelegate.create({
      fullName: 'Customer User',
      email: 'cust@example.com',
      phone: '+919800000001',
      passwordHash: 'hashed',
      role: 'CUSTOMER',
      isEmailVerified: true,
      isActive: true,
    });
    const token = jwt.sign({ userId: customer.id, role: customer.role }, env.jwtSecret, {
      expiresIn: '1h',
    });

    const res = await requestApp('GET', '/api/admin/profile', null, {
      Authorization: `Bearer ${token}`,
    });

    assert.equal(res.statusCode, 403);
  });

  it('16. forbids SHOPKEEPER from accessing CUSTOMER-only route (403) while allowing SHOPKEEPER route (200)', async () => {
    const shopkeeper = await store.userDelegate.create({
      fullName: 'Shopkeeper User',
      email: 'shop@example.com',
      phone: '+919800000002',
      passwordHash: 'hashed',
      role: 'SHOPKEEPER',
      isEmailVerified: true,
      isActive: true,
    });
    const token = jwt.sign({ userId: shopkeeper.id, role: shopkeeper.role }, env.jwtSecret, {
      expiresIn: '1h',
    });

    const forbiddenRes = await requestApp('GET', '/api/customer/profile', null, {
      Authorization: `Bearer ${token}`,
    });
    assert.equal(forbiddenRes.statusCode, 403);

    const allowedRes = await requestApp('GET', '/api/shopkeeper/profile', null, {
      Authorization: `Bearer ${token}`,
    });
    assert.equal(allowedRes.statusCode, 200);
    assert.equal(allowedRes.data.data.user.role, 'SHOPKEEPER');
  });

  it('17. handles Google OAuth configuration and verified token login safely', async () => {
    // When GOOGLE_CLIENT_ID is empty, real verification fails safely with 503 (never faked)
    if (!env.googleClientId) {
      const unconfiguredRes = await requestApp('POST', '/api/auth/google', {
        idToken: 'fake-google-token',
      });
      assert.equal(unconfiguredRes.statusCode, 503);
      assert.match(unconfiguredRes.data.message, /not configured/i);
    }

    // When backend verifies a valid Google ID token, a new CUSTOMER account is created and logged in
    googleService.verifyGoogleIdToken = async () => ({
      email: 'google.user@example.com',
      fullName: 'Google Customer',
    });

    const res = await requestApp('POST', '/api/auth/google', {
      idToken: 'verified-google-id-token',
    });

    assert.equal(res.statusCode, 200);
    assert.equal(res.data.success, true);
    assert.equal(res.data.data.user.role, 'CUSTOMER');
    assert.equal(res.data.data.user.isEmailVerified, true);
    assert.ok(res.data.data.token);
  });

  it('18. supports isolated demo login via /api/auth/demo-login and never logs in non-demo accounts', async () => {
    await store.userDelegate.create({
      fullName: 'Demo Customer',
      email: env.demo.emailsByRole.CUSTOMER,
      phone: '+919800000101',
      passwordHash: 'hashed',
      role: 'CUSTOMER',
      isEmailVerified: true,
      isActive: true,
      isDemo: true,
    });
    await store.userDelegate.create({
      fullName: 'Demo Admin',
      email: env.demo.emailsByRole.ADMIN,
      phone: '+919800000103',
      passwordHash: 'hashed',
      role: 'ADMIN',
      isEmailVerified: true,
      isActive: true,
      isDemo: true,
    });
    // Non-demo shopkeeper must NOT be reachable via demo-login
    await store.userDelegate.create({
      fullName: 'Real Shopkeeper',
      email: env.demo.emailsByRole.SHOPKEEPER,
      phone: '+919800000102',
      passwordHash: 'hashed',
      role: 'SHOPKEEPER',
      isEmailVerified: true,
      isActive: true,
      isDemo: false,
    });

    const statusRes = await requestApp('GET', '/api/auth/demo-status');
    assert.equal(statusRes.statusCode, 200);
    assert.equal(statusRes.data.data.demoLoginEnabled, true);
    assert.deepEqual(statusRes.data.data.availableRoles, ['CUSTOMER', 'ADMIN']);

    const custLogin = await requestApp('POST', '/api/auth/demo-login', { role: 'CUSTOMER' });
    assert.equal(custLogin.statusCode, 200);
    assert.equal(custLogin.data.data.user.isDemo, true);
    assert.equal(custLogin.data.data.user.role, 'CUSTOMER');

    const nonDemoShopkeeper = await requestApp('POST', '/api/auth/demo-login', { role: 'SHOPKEEPER' });
    assert.equal(nonDemoShopkeeper.statusCode, 404);
  });

  it('19. restricts Demo Admin to read-only GETs and blocks Demo Shopkeeper fleet mutations', async () => {
    const demoAdmin = await store.userDelegate.create({
      fullName: 'Demo Admin',
      email: env.demo.emailsByRole.ADMIN,
      phone: '+919800000103',
      passwordHash: 'hashed',
      role: 'ADMIN',
      isEmailVerified: true,
      isActive: true,
      isDemo: true,
    });
    const demoShopkeeper = await store.userDelegate.create({
      fullName: 'Demo Shopkeeper',
      email: env.demo.emailsByRole.SHOPKEEPER,
      phone: '+919800000102',
      passwordHash: 'hashed',
      role: 'SHOPKEEPER',
      isEmailVerified: true,
      isActive: true,
      isDemo: true,
    });

    const adminToken = jwt.sign({ userId: demoAdmin.id, role: 'ADMIN' }, env.jwtSecret, {
      expiresIn: '1h',
    });
    const shopToken = jwt.sign({ userId: demoShopkeeper.id, role: 'SHOPKEEPER' }, env.jwtSecret, {
      expiresIn: '1h',
    });

    // Demo Admin can read profile, but cannot mutate settings or maintenance
    const adminRead = await requestApp('GET', '/api/admin/profile', null, {
      Authorization: `Bearer ${adminToken}`,
    });
    assert.equal(adminRead.statusCode, 200);
    assert.equal(adminRead.data.data.user.isDemo, true);

    const adminMutate = await requestApp(
      'PUT',
      '/api/admin/settings/operations',
      { lateReturnHourlyPenaltyRupees: 99 },
      { Authorization: `Bearer ${adminToken}` }
    );
    assert.equal(adminMutate.statusCode, 403);
    assert.match(adminMutate.data.message, /read-only/i);

    // Demo Shopkeeper cannot mutate vehicle inventory
    const shopMutate = await requestApp('DELETE', '/api/shopkeeper/vehicles/1', null, {
      Authorization: `Bearer ${shopToken}`,
    });
    assert.equal(shopMutate.statusCode, 403);
    assert.match(shopMutate.data.message, /Demo Shopkeeper/i);
  });
});
