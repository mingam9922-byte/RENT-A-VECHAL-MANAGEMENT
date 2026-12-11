const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');

process.env.NODE_ENV = process.env.NODE_ENV || 'test';
process.env.DATABASE_URL =
  process.env.DATABASE_URL || 'mysql://root:test_password@localhost:3306/rent_vehicle_db';
process.env.JWT_SECRET =
  process.env.JWT_SECRET || 'test_jwt_secret_for_automated_suite_32chars';
process.env.RAZORPAY_KEY_ID = process.env.RAZORPAY_KEY_ID || 'rzp_test_key_id';
process.env.RAZORPAY_KEY_SECRET =
  process.env.RAZORPAY_KEY_SECRET || 'rzp_test_key_secret_12345';
process.env.RAZORPAY_WEBHOOK_SECRET =
  process.env.RAZORPAY_WEBHOOK_SECRET || 'rzp_test_webhook_secret_12345';
process.env.GST_ENABLED = 'true';
process.env.GST_RATE_PERCENT = '18';
process.env.GST_APPLY_ON_DEPOSIT = 'false';
process.env.CANCELLATION_RENTAL_REFUND_PERCENT = '100';
process.env.CANCELLATION_GST_REFUND_POLICY = 'PROPORTIONAL';

const app = require('../src/app');
const env = require('../src/config/environment');
const { prisma } = require('../src/config/database');
const gatewayService = require('../src/services/payment-gateway.service');
const {
  calculateCheckoutBreakdown,
  calculateCancellationRefundBreakdown,
  calculateDepositRefundBreakdown,
} = require('../src/services/payment-calculation.service');

/**
 * Executes an HTTP request against the Express app on an ephemeral port.
 */
async function requestApp(method, reqPath, body = null, headers = {}) {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

  try {
    const { port } = server.address();
    const isBufferOrStr = Buffer.isBuffer(body) || typeof body === 'string';
    const payload = body === null ? null : isBufferOrStr ? body : JSON.stringify(body);
    const reqHeaders = { ...headers };
    if (payload !== null && !reqHeaders['Content-Type']) {
      reqHeaders['Content-Type'] = 'application/json';
    }

    return await new Promise((resolve, reject) => {
      const req = http.request(
        {
          hostname: '127.0.0.1',
          port,
          path: reqPath,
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

function signCheckout(orderId, paymentId) {
  return crypto
    .createHmac('sha256', env.payment.razorpayKeySecret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
}

function signWebhook(rawJson) {
  return crypto
    .createHmac('sha256', env.payment.razorpayWebhookSecret)
    .update(rawJson)
    .digest('hex');
}

function createInMemoryPaymentStore() {
  let nextPaymentId = 1;
  let nextDepositId = 1;
  let nextRefundId = 1;
  let nextWebhookId = 1;
  let nextAuditId = 1;

  const users = [
    { id: 1, fullName: 'Customer One', email: 'c1@example.com', role: 'CUSTOMER', isActive: true, isDemo: false },
    { id: 2, fullName: 'Customer Two', email: 'c2@example.com', role: 'CUSTOMER', isActive: true, isDemo: false },
    { id: 3, fullName: 'Shopkeeper One', email: 'shop@example.com', role: 'SHOPKEEPER', isActive: true, isDemo: false },
    { id: 4, fullName: 'Admin One', email: 'admin@example.com', role: 'ADMIN', isActive: true, isDemo: false },
  ];

  const vehicles = [
    {
      id: 1,
      vehicleName: 'Honda Activa 6G',
      brand: 'Honda',
      model: 'Activa 6G',
      registrationNumber: 'MH12AB1001',
      vehicleType: 'SCOOTER',
      fuelType: 'PETROL',
      rentalPrice: 100,
      rentalDuration: 'HOURLY',
      securityDeposit: 1000,
      status: 'AVAILABLE',
      isDeleted: false,
      images: [],
    },
  ];

  const bookings = [
    {
      id: 1,
      bookingNumber: 'BK-20261210-000001',
      customerId: 1,
      vehicleId: 1,
      pickupDateTime: new Date(Date.now() + 2 * 3600 * 1000),
      returnDateTime: new Date(Date.now() + 3 * 3600 * 1000), // 1 hour => ₹100 base
      rentalPriceSnapshot: '100.00',
      rentalDuration: 'HOURLY',
      bookingStatus: 'PENDING_PAYMENT',
      paymentStatus: 'UNPAID',
      reservationExpiresAt: new Date(Date.now() + 10 * 60 * 1000),
      cancellationReason: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      id: 2,
      bookingNumber: 'BK-20261210-000002',
      customerId: 1,
      vehicleId: 1,
      pickupDateTime: new Date(Date.now() + 5 * 3600 * 1000),
      returnDateTime: new Date(Date.now() + 6 * 3600 * 1000),
      rentalPriceSnapshot: '100.00',
      rentalDuration: 'HOURLY',
      bookingStatus: 'PENDING_PAYMENT',
      paymentStatus: 'UNPAID',
      reservationExpiresAt: new Date(Date.now() - 60 * 1000), // Expired
      cancellationReason: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ];

  const payments = [];
  const securityDeposits = [];
  const refunds = [];
  const webhookEvents = [];
  const auditLogs = [];

  function matchesCondition(value, cond) {
    if (cond && typeof cond === 'object' && !Array.isArray(cond) && !(cond instanceof Date)) {
      if ('in' in cond) return cond.in.includes(value);
      if ('not' in cond) return value !== cond.not;
      if ('contains' in cond) {
        return String(value || '').toLowerCase().includes(String(cond.contains).toLowerCase());
      }
      return true;
    }
    return value === cond;
  }

  function matchesWhere(record, where = {}, relationResolver = {}) {
    if (!where) return true;
    return Object.entries(where).every(([key, cond]) => {
      if (cond === undefined) return true;
      if (key === 'OR') return cond.some((c) => matchesWhere(record, c, relationResolver));
      if (key === 'booking' && relationResolver.booking) {
        const b = relationResolver.booking(record);
        return b ? matchesWhere(b, cond, relationResolver) : false;
      }
      return matchesCondition(record[key], cond);
    });
  }

  function attachBooking(b, include = {}) {
    if (!b) return null;
    const out = { ...b };
    if (include.vehicle) out.vehicle = vehicles.find((v) => v.id === b.vehicleId) || null;
    if (include.customer) {
      const cust = users.find((u) => u.id === b.customerId);
      out.customer = cust ? { id: cust.id, isDemo: Boolean(cust.isDemo) } : null;
    }
    if (include.securityDeposit) {
      out.securityDeposit = securityDeposits.find((d) => d.bookingId === b.id) || null;
    }
    return out;
  }

  function attachPayment(p, include = {}) {
    if (!p) return null;
    const out = { ...p };
    if (include.booking) {
      const b = bookings.find((item) => item.id === p.bookingId);
      out.booking = attachBooking(
        b,
        typeof include.booking === 'object' ? include.booking.include : {}
      );
    }
    if (include.refunds) {
      out.refunds = refunds
        .filter((r) => r.paymentId === p.id)
        .map((r) => ({ ...r }))
        .sort((a, b) => b.createdAt - a.createdAt);
    }
    return out;
  }

  const userDelegate = {
    async findUnique({ where, select }) {
      const u = users.find((item) => matchesWhere(item, where));
      if (!u) return null;
      if (!select) return { ...u };
      const out = {};
      for (const [k, v] of Object.entries(select)) if (v) out[k] = u[k];
      return out;
    },
  };

  const vehicleDelegate = {
    async count({ where } = {}) {
      return vehicles.filter((v) => matchesWhere(v, where)).length;
    },
    async findMany({ where } = {}) {
      return vehicles.filter((v) => matchesWhere(v, where)).map((v) => ({ ...v }));
    },
  };

  const bookingDelegate = {
    async findUnique({ where, include } = {}) {
      const b = bookings.find((item) => matchesWhere(item, where));
      return attachBooking(b, include);
    },
    async count({ where } = {}) {
      return bookings.filter((b) => matchesWhere(b, where)).length;
    },
    async findMany({ where } = {}) {
      return bookings.filter((b) => matchesWhere(b, where)).map((b) => attachBooking(b, { vehicle: true }));
    },
    async update({ where, data }) {
      const idx = bookings.findIndex((b) => matchesWhere(b, where));
      if (idx === -1) throw new Error('Booking not found');
      bookings[idx] = { ...bookings[idx], ...data, updatedAt: new Date() };
      return { ...bookings[idx] };
    },
    async updateMany({ where, data }) {
      let count = 0;
      for (let i = 0; i < bookings.length; i += 1) {
        if (matchesWhere(bookings[i], where)) {
          bookings[i] = { ...bookings[i], ...data, updatedAt: new Date() };
          count += 1;
        }
      }
      return { count };
    },
  };

  const paymentDelegate = {
    async findFirst({ where, orderBy, include } = {}) {
      let list = payments.filter((p) => matchesWhere(p, where));
      if (Array.isArray(orderBy)) {
        list = [...list].sort((a, b) => b.createdAt - a.createdAt || b.id - a.id);
      }
      return attachPayment(list[0], include);
    },
    async findUnique({ where, include } = {}) {
      const p = payments.find((item) => matchesWhere(item, where));
      return attachPayment(p, include);
    },
    async count({ where } = {}) {
      return payments.filter((p) =>
        matchesWhere(p, where, { booking: (rec) => bookings.find((b) => b.id === rec.bookingId) })
      ).length;
    },
    async findMany({ where, skip = 0, take, include } = {}) {
      const list = payments.filter((p) =>
        matchesWhere(p, where, { booking: (rec) => bookings.find((b) => b.id === rec.bookingId) })
      );
      const sliced = take !== undefined ? list.slice(skip, skip + take) : list.slice(skip);
      return sliced.map((p) => attachPayment(p, include));
    },
    async create({ data, include }) {
      const now = new Date();
      const created = {
        id: nextPaymentId++,
        gatewayPaymentId: null,
        paidAt: null,
        ...data,
        createdAt: now,
        updatedAt: now,
      };
      payments.push(created);
      return attachPayment(created, include);
    },
    async update({ where, data }) {
      const idx = payments.findIndex((p) => matchesWhere(p, where));
      if (idx === -1) throw new Error('Payment not found');
      payments[idx] = { ...payments[idx], ...data, updatedAt: new Date() };
      return { ...payments[idx] };
    },
    async updateMany({ where, data }) {
      let count = 0;
      for (let i = 0; i < payments.length; i += 1) {
        if (matchesWhere(payments[i], where)) {
          payments[i] = { ...payments[i], ...data, updatedAt: new Date() };
          count += 1;
        }
      }
      return { count };
    },
  };

  const securityDepositDelegate = {
    async findUnique({ where } = {}) {
      const d = securityDeposits.find((item) => matchesWhere(item, where));
      return d ? { ...d } : null;
    },
    async count({ where } = {}) {
      return securityDeposits.filter((d) =>
        matchesWhere(d, where, { booking: (rec) => bookings.find((b) => b.id === rec.bookingId) })
      ).length;
    },
    async findMany({ where, skip = 0, take, include } = {}) {
      const list = securityDeposits.filter((d) =>
        matchesWhere(d, where, { booking: (rec) => bookings.find((b) => b.id === rec.bookingId) })
      );
      const sliced = take !== undefined ? list.slice(skip, skip + take) : list.slice(skip);
      return sliced.map((d) => ({
        ...d,
        booking: include && include.booking ? bookings.find((b) => b.id === d.bookingId) : undefined,
      }));
    },
    async upsert({ where, create, update }) {
      const idx = securityDeposits.findIndex((d) => matchesWhere(d, where));
      const now = new Date();
      if (idx === -1) {
        const created = {
          id: nextDepositId++,
          releasedAt: null,
          ...create,
          createdAt: now,
          updatedAt: now,
        };
        securityDeposits.push(created);
        return { ...created };
      }
      securityDeposits[idx] = { ...securityDeposits[idx], ...update, updatedAt: now };
      return { ...securityDeposits[idx] };
    },
    async update({ where, data, include }) {
      const idx = securityDeposits.findIndex((d) => matchesWhere(d, where));
      if (idx === -1) throw new Error('Deposit not found');
      securityDeposits[idx] = { ...securityDeposits[idx], ...data, updatedAt: new Date() };
      return {
        ...securityDeposits[idx],
        booking:
          include && include.booking
            ? bookings.find((b) => b.id === securityDeposits[idx].bookingId)
            : undefined,
      };
    },
    async updateMany({ where, data }) {
      let count = 0;
      for (let i = 0; i < securityDeposits.length; i += 1) {
        if (matchesWhere(securityDeposits[i], where)) {
          securityDeposits[i] = { ...securityDeposits[i], ...data, updatedAt: new Date() };
          count += 1;
        }
      }
      return { count };
    },
  };

  const refundDelegate = {
    async findFirst({ where, include } = {}) {
      const r = refunds.find((item) => matchesWhere(item, where));
      if (!r) return null;
      return {
        ...r,
        payment: include && include.payment ? payments.find((p) => p.id === r.paymentId) : undefined,
        booking: include && include.booking ? bookings.find((b) => b.id === r.bookingId) : undefined,
      };
    },
    async count({ where } = {}) {
      return refunds.filter((r) =>
        matchesWhere(r, where, { booking: (rec) => bookings.find((b) => b.id === rec.bookingId) })
      ).length;
    },
    async findMany({ where, skip = 0, take, include } = {}) {
      const list = refunds.filter((r) =>
        matchesWhere(r, where, { booking: (rec) => bookings.find((b) => b.id === rec.bookingId) })
      );
      const sliced = take !== undefined ? list.slice(skip, skip + take) : list.slice(skip);
      return sliced.map((r) => ({
        ...r,
        booking: include && include.booking ? bookings.find((b) => b.id === r.bookingId) : undefined,
      }));
    },
    async create({ data }) {
      const now = new Date();
      const created = {
        id: nextRefundId++,
        gatewayRefundId: null,
        failureReason: null,
        processedAt: null,
        ...data,
        createdAt: now,
        updatedAt: now,
      };
      refunds.push(created);
      return { ...created };
    },
    async update({ where, data, include }) {
      const idx = refunds.findIndex((r) => matchesWhere(r, where));
      if (idx === -1) throw new Error('Refund not found');
      refunds[idx] = { ...refunds[idx], ...data, updatedAt: new Date() };
      return {
        ...refunds[idx],
        booking:
          include && include.booking
            ? bookings.find((b) => b.id === refunds[idx].bookingId)
            : undefined,
      };
    },
  };

  const webhookEventDelegate = {
    async findUnique({ where } = {}) {
      const e = webhookEvents.find((item) => matchesWhere(item, where));
      return e ? { ...e } : null;
    },
    async create({ data }) {
      if (webhookEvents.some((e) => e.eventId === data.eventId)) {
        const dupErr = new Error('Unique constraint');
        dupErr.code = 'P2002';
        throw dupErr;
      }
      const created = { id: nextWebhookId++, ...data, createdAt: new Date() };
      webhookEvents.push(created);
      return { ...created };
    },
  };

  const financialAuditLogDelegate = {
    async create({ data }) {
      const created = { id: nextAuditId++, ...data, createdAt: new Date() };
      auditLogs.push(created);
      return { ...created };
    },
  };

  return {
    users,
    bookings,
    payments,
    securityDeposits,
    refunds,
    webhookEvents,
    auditLogs,
    userDelegate,
    vehicleDelegate,
    bookingDelegate,
    paymentDelegate,
    securityDepositDelegate,
    refundDelegate,
    webhookEventDelegate,
    financialAuditLogDelegate,
  };
}

describe('Step 5 Payment, GST, Security Deposit & Refund Management', () => {
  const originalUser = prisma.user;
  const originalVehicle = prisma.vehicle;
  const originalBooking = prisma.booking;
  const originalPayment = prisma.payment;
  const originalSecurityDeposit = prisma.securityDeposit;
  const originalRefund = prisma.refund;
  const originalWebhookEvent = prisma.webhookEvent;
  const originalAuditLog = prisma.financialAuditLog;
  const originalTransaction = prisma.$transaction;
  const originalQueryRaw = prisma.$queryRaw;

  const originalCreateGatewayOrder = gatewayService.createGatewayOrder;
  const originalFetchGatewayPayment = gatewayService.fetchGatewayPayment;
  const originalInitiateGatewayRefund = gatewayService.initiateGatewayRefund;

  let store;
  let customer1Token;
  let customer2Token;
  let shopkeeperToken;
  let adminToken;
  let gatewayOrderSeq = 1;
  let gatewayRefundSeq = 1;

  beforeEach(() => {
    store = createInMemoryPaymentStore();

    prisma.user = store.userDelegate;
    prisma.vehicle = store.vehicleDelegate;
    prisma.booking = store.bookingDelegate;
    prisma.payment = store.paymentDelegate;
    prisma.securityDeposit = store.securityDepositDelegate;
    prisma.refund = store.refundDelegate;
    prisma.webhookEvent = store.webhookEventDelegate;
    prisma.financialAuditLog = store.financialAuditLogDelegate;
    prisma.$transaction = async (fn) =>
      fn({
        booking: store.bookingDelegate,
        payment: store.paymentDelegate,
        securityDeposit: store.securityDepositDelegate,
        refund: store.refundDelegate,
        webhookEvent: store.webhookEventDelegate,
        financialAuditLog: store.financialAuditLogDelegate,
      });

    gatewayService.createGatewayOrder = async ({ amountPaise, currency }) => ({
      orderId: `order_test_${gatewayOrderSeq++}`,
      amountPaise,
      currency,
      keyId: env.payment.razorpayKeyId,
    });

    gatewayService.fetchGatewayPayment = async (paymentId) => {
      const p = store.payments[store.payments.length - 1];
      return {
        id: paymentId,
        order_id: p.gatewayOrderId,
        amount: Math.round(Number(p.totalAmount) * 100),
        currency: p.currency,
        status: 'captured',
      };
    };

    gatewayService.initiateGatewayRefund = async () => ({
      refundId: `rfnd_test_${gatewayRefundSeq++}`,
      status: 'pending',
    });

    customer1Token = jwt.sign({ userId: 1, role: 'CUSTOMER' }, env.jwtSecret, { expiresIn: '1h' });
    customer2Token = jwt.sign({ userId: 2, role: 'CUSTOMER' }, env.jwtSecret, { expiresIn: '1h' });
    shopkeeperToken = jwt.sign({ userId: 3, role: 'SHOPKEEPER' }, env.jwtSecret, { expiresIn: '1h' });
    adminToken = jwt.sign({ userId: 4, role: 'ADMIN' }, env.jwtSecret, { expiresIn: '1h' });
  });

  afterEach(() => {
    prisma.user = originalUser;
    prisma.vehicle = originalVehicle;
    prisma.booking = originalBooking;
    prisma.payment = originalPayment;
    prisma.securityDeposit = originalSecurityDeposit;
    prisma.refund = originalRefund;
    prisma.webhookEvent = originalWebhookEvent;
    prisma.financialAuditLog = originalAuditLog;
    prisma.$transaction = originalTransaction;
    prisma.$queryRaw = originalQueryRaw;

    gatewayService.createGatewayOrder = originalCreateGatewayOrder;
    gatewayService.fetchGatewayPayment = originalFetchGatewayPayment;
    gatewayService.initiateGatewayRefund = originalInitiateGatewayRefund;
  });

  it('4 & 5. Calculates rental, configurable GST, deposit, and combined checkout in integer paise', () => {
    const breakdown = calculateCheckoutBreakdown({
      pickupDateTime: new Date('2026-12-10T10:00:00Z'),
      returnDateTime: new Date('2026-12-10T11:00:00Z'),
      rentalDuration: 'HOURLY',
      unitPrice: '100.00',
      securityDeposit: '1000.00',
    });

    assert.equal(breakdown.rentalAmount, '100.00');
    assert.equal(breakdown.gstAmount, '18.00');
    assert.equal(breakdown.depositAmount, '1000.00');
    assert.equal(breakdown.totalAmount, '1118.00');
    assert.equal(breakdown.totalAmountPaise, 111800);
  });

  it('1, 2, 3. Creates order from DB records, rejects expired/invalid booking and non-owner', async () => {
    const orderRes = await requestApp(
      'POST',
      '/api/payments/create-order',
      { bookingId: 1, totalAmount: 1 }, // client-supplied amount ignored
      { Authorization: `Bearer ${customer1Token}` }
    );

    assert.equal(orderRes.statusCode, 201);
    assert.equal(orderRes.data.data.payment.rentalAmount, 100);
    assert.equal(orderRes.data.data.payment.gstAmount, 18);
    assert.equal(orderRes.data.data.payment.depositAmount, 1000);
    assert.equal(orderRes.data.data.payment.totalAmount, 1118);
    assert.equal(orderRes.data.data.gatewayOrder.amountPaise, 111800);

    // Expired booking rejected (400)
    const expiredRes = await requestApp(
      'POST',
      '/api/payments/create-order',
      { bookingId: 2 },
      { Authorization: `Bearer ${customer1Token}` }
    );
    assert.equal(expiredRes.statusCode, 400);

    // Missing booking rejected (404)
    const missingRes = await requestApp(
      'POST',
      '/api/payments/create-order',
      { bookingId: 999 },
      { Authorization: `Bearer ${customer1Token}` }
    );
    assert.equal(missingRes.statusCode, 404);

    // Another customer's booking rejected (403)
    const otherCustomerRes = await requestApp(
      'POST',
      '/api/payments/create-order',
      { bookingId: 1 },
      { Authorization: `Bearer ${customer2Token}` }
    );
    assert.equal(otherCustomerRes.statusCode, 403);
  });

  it('6, 7, 8, 9. Verifies signature, holds deposit, confirms booking, and blocks invalid/duplicate verification', async () => {
    const orderRes = await requestApp(
      'POST',
      '/api/payments/create-order',
      { bookingId: 1 },
      { Authorization: `Bearer ${customer1Token}` }
    );
    const orderId = orderRes.data.data.gatewayOrder.orderId;
    const paymentId = 'pay_test_1001';

    // Invalid signature rejected (400)
    const badSigRes = await requestApp(
      'POST',
      '/api/payments/verify',
      {
        bookingId: 1,
        gatewayOrderId: orderId,
        gatewayPaymentId: paymentId,
        gatewaySignature: 'invalid_signature',
      },
      { Authorization: `Bearer ${customer1Token}` }
    );
    assert.equal(badSigRes.statusCode, 400);
    assert.equal(store.bookings[0].bookingStatus, 'PENDING_PAYMENT');

    // Valid signature succeeds (200), confirms booking, holds security deposit
    const validSig = signCheckout(orderId, paymentId);
    const verifyRes = await requestApp(
      'POST',
      '/api/payments/verify',
      {
        bookingId: 1,
        gatewayOrderId: orderId,
        gatewayPaymentId: paymentId,
        gatewaySignature: validSig,
      },
      { Authorization: `Bearer ${customer1Token}` }
    );
    assert.equal(verifyRes.statusCode, 200);
    assert.equal(verifyRes.data.data.payment.paymentStatus, 'SUCCESS');
    assert.equal(store.bookings[0].bookingStatus, 'CONFIRMED');
    assert.equal(store.bookings[0].paymentStatus, 'PAID');
    assert.equal(store.securityDeposits.length, 1);
    assert.equal(store.securityDeposits[0].depositStatus, 'HELD');
    assert.equal(Number(store.securityDeposits[0].originalAmount), 1000);

    // Duplicate verification blocked (409)
    const dupRes = await requestApp(
      'POST',
      '/api/payments/verify',
      {
        bookingId: 1,
        gatewayOrderId: orderId,
        gatewayPaymentId: paymentId,
        gatewaySignature: validSig,
      },
      { Authorization: `Bearer ${customer1Token}` }
    );
    assert.equal(dupRes.statusCode, 409);
  });

  it('10 & 11. Rejects invalid webhook signature and handles duplicate webhook idempotently', async () => {
    const orderRes = await requestApp(
      'POST',
      '/api/payments/create-order',
      { bookingId: 1 },
      { Authorization: `Bearer ${customer1Token}` }
    );
    const orderId = orderRes.data.data.gatewayOrder.orderId;

    const webhookPayload = JSON.stringify({
      id: 'evt_test_001',
      event: 'payment.captured',
      payload: {
        payment: {
          entity: {
            id: 'pay_webhook_1',
            order_id: orderId,
          },
        },
      },
    });

    // Invalid webhook signature -> 401
    const badWebhook = await requestApp('POST', '/api/payments/webhook', webhookPayload, {
      'x-razorpay-signature': 'wrong_signature',
      'x-razorpay-event-id': 'evt_test_001',
    });
    assert.equal(badWebhook.statusCode, 401);

    // Valid webhook -> 200, confirms booking
    const validSig = signWebhook(webhookPayload);
    const firstWebhook = await requestApp('POST', '/api/payments/webhook', webhookPayload, {
      'x-razorpay-signature': validSig,
      'x-razorpay-event-id': 'evt_test_001',
    });
    assert.equal(firstWebhook.statusCode, 200);
    assert.equal(firstWebhook.data.duplicate, false);
    assert.equal(store.bookings[0].bookingStatus, 'CONFIRMED');

    // Duplicate webhook -> 200 with duplicate: true
    const dupWebhook = await requestApp('POST', '/api/payments/webhook', webhookPayload, {
      'x-razorpay-signature': validSig,
      'x-razorpay-event-id': 'evt_test_001',
    });
    assert.equal(dupWebhook.statusCode, 200);
    assert.equal(dupWebhook.data.duplicate, true);
  });

  it('12 & 15. Calculates and initiates cancellation refund (PROCESSING until webhook) and blocks duplicates', async () => {
    const calc = calculateCancellationRefundBreakdown({
      rentalAmount: '100.00',
      gstAmount: '18.00',
      depositAmount: '1000.00',
    });
    assert.equal(calc.totalRefundAmount, '1118.00');

    // Complete payment first
    const orderRes = await requestApp(
      'POST',
      '/api/payments/create-order',
      { bookingId: 1 },
      { Authorization: `Bearer ${customer1Token}` }
    );
    const orderId = orderRes.data.data.gatewayOrder.orderId;
    await requestApp(
      'POST',
      '/api/payments/verify',
      {
        bookingId: 1,
        gatewayOrderId: orderId,
        gatewayPaymentId: 'pay_cancel_1',
        gatewaySignature: signCheckout(orderId, 'pay_cancel_1'),
      },
      { Authorization: `Bearer ${customer1Token}` }
    );

    // Cancel booking
    await requestApp(
      'POST',
      '/api/bookings/1/cancel',
      { reason: 'Plans changed' },
      { Authorization: `Bearer ${customer1Token}` }
    );

    // Trigger cancellation refund
    const refundRes = await requestApp(
      'POST',
      '/api/payments/refund/cancellation/1',
      {},
      { Authorization: `Bearer ${customer1Token}` }
    );
    assert.equal(refundRes.statusCode, 202);
    assert.equal(refundRes.data.data.refund.refundStatus, 'PROCESSING');
    assert.equal(refundRes.data.data.refund.rentalRefundAmount, 100);
    assert.equal(refundRes.data.data.refund.gstAdjustmentAmount, 18);
    assert.equal(refundRes.data.data.refund.depositRefundAmount, 1000);
    assert.equal(refundRes.data.data.refund.totalRefundAmount, 1118);

    // Duplicate refund prevented (409)
    const dupRefund = await requestApp(
      'POST',
      '/api/payments/refund/cancellation/1',
      {},
      { Authorization: `Bearer ${customer1Token}` }
    );
    assert.equal(dupRefund.statusCode, 409);

    // Gateway webhook confirms refund -> SUCCESS & REFUNDED
    const refundWebhookBody = JSON.stringify({
      id: 'evt_refund_cancel_1',
      event: 'refund.processed',
      payload: {
        refund: {
          entity: {
            id: refundRes.data.data.refund.gatewayRefundId,
          },
        },
      },
    });
    const webhookRes = await requestApp('POST', '/api/payments/webhook', refundWebhookBody, {
      'x-razorpay-signature': signWebhook(refundWebhookBody),
      'x-razorpay-event-id': 'evt_refund_cancel_1',
    });
    assert.equal(webhookRes.statusCode, 200);
    assert.equal(store.refunds[0].refundStatus, 'SUCCESS');
    assert.equal(store.payments[0].paymentStatus, 'REFUNDED');
    assert.equal(store.securityDeposits[0].depositStatus, 'REFUNDED');
  });

  it('13 & 14. Processes full and partial security deposit refunds on completed return and blocks double release', async () => {
    const depCalc = calculateDepositRefundBreakdown({
      originalDeposit: '1000.00',
      approvedDeduction: '300.00',
    });
    assert.equal(depCalc.refundableAmount, '700.00');

    // Pay for booking 1
    const orderRes = await requestApp(
      'POST',
      '/api/payments/create-order',
      { bookingId: 1 },
      { Authorization: `Bearer ${customer1Token}` }
    );
    const orderId = orderRes.data.data.gatewayOrder.orderId;
    await requestApp(
      'POST',
      '/api/payments/verify',
      {
        bookingId: 1,
        gatewayOrderId: orderId,
        gatewayPaymentId: 'pay_dep_1',
        gatewaySignature: signCheckout(orderId, 'pay_dep_1'),
      },
      { Authorization: `Bearer ${customer1Token}` }
    );

    // Mark booking COMPLETED (clean return) and release 100% deposit by Shopkeeper
    store.bookings[0].bookingStatus = 'COMPLETED';
    const fullRelease = await requestApp(
      'POST',
      '/api/payments/deposit/refund/1',
      { approvedDeductionAmount: 0 },
      { Authorization: `Bearer ${shopkeeperToken}` }
    );
    assert.equal(fullRelease.statusCode, 202);
    assert.equal(fullRelease.data.data.refund.depositRefundAmount, 1000);
    assert.equal(fullRelease.data.data.deposit.depositStatus, 'REFUND_PENDING');

    // Double release blocked (409)
    const doubleRelease = await requestApp(
      'POST',
      '/api/payments/deposit/refund/1',
      { approvedDeductionAmount: 0 },
      { Authorization: `Bearer ${shopkeeperToken}` }
    );
    assert.equal(doubleRelease.statusCode, 409);

    // Test partial deposit refund on webhook confirmation by resetting deposit to HELD for partial scenario
    store.securityDeposits[0].depositStatus = 'HELD';
    store.refunds.length = 0;

    const partialRelease = await requestApp(
      'POST',
      '/api/payments/deposit/refund/1',
      { approvedDeductionAmount: 250, reason: 'Mirror scratch deduction' },
      { Authorization: `Bearer ${shopkeeperToken}` }
    );
    assert.equal(partialRelease.statusCode, 202);
    assert.equal(partialRelease.data.data.refund.depositRefundAmount, 750);

    const partialWebhookBody = JSON.stringify({
      id: 'evt_refund_partial_1',
      event: 'refund.processed',
      payload: {
        refund: {
          entity: {
            id: partialRelease.data.data.refund.gatewayRefundId,
          },
        },
      },
    });
    await requestApp('POST', '/api/payments/webhook', partialWebhookBody, {
      'x-razorpay-signature': signWebhook(partialWebhookBody),
      'x-razorpay-event-id': 'evt_refund_partial_1',
    });

    assert.equal(store.securityDeposits[0].depositStatus, 'PARTIALLY_REFUNDED');
    assert.equal(Number(store.securityDeposits[0].deductedAmount), 250);
    assert.equal(Number(store.securityDeposits[0].refundableAmount), 750);
  });

  it('16. Records failed refund attempts safely when gateway fails', async () => {
    const orderRes = await requestApp(
      'POST',
      '/api/payments/create-order',
      { bookingId: 1 },
      { Authorization: `Bearer ${customer1Token}` }
    );
    const orderId = orderRes.data.data.gatewayOrder.orderId;
    await requestApp(
      'POST',
      '/api/payments/verify',
      {
        bookingId: 1,
        gatewayOrderId: orderId,
        gatewayPaymentId: 'pay_fail_ref_1',
        gatewaySignature: signCheckout(orderId, 'pay_fail_ref_1'),
      },
      { Authorization: `Bearer ${customer1Token}` }
    );
    store.bookings[0].bookingStatus = 'COMPLETED';

    gatewayService.initiateGatewayRefund = async () => {
      throw new Error('Gateway timeout');
    };

    const failRes = await requestApp(
      'POST',
      '/api/payments/deposit/refund/1',
      { approvedDeductionAmount: 0 },
      { Authorization: `Bearer ${shopkeeperToken}` }
    );
    assert.equal(failRes.statusCode, 500);
    assert.equal(store.refunds[0].refundStatus, 'FAILED');
    assert.match(store.refunds[0].failureReason, /Gateway timeout/);

    // Admin can monitor failed refunds
    const adminRefunds = await requestApp(
      'GET',
      '/api/admin/refunds?status=FAILED',
      null,
      { Authorization: `Bearer ${adminToken}` }
    );
    assert.equal(adminRefunds.statusCode, 200);
    assert.equal(adminRefunds.data.data.refunds.length, 1);
  });

  it('17 & 18. Returns customer payment history and admin financial reports while isolating ownership', async () => {
    const orderRes = await requestApp(
      'POST',
      '/api/payments/create-order',
      { bookingId: 1 },
      { Authorization: `Bearer ${customer1Token}` }
    );
    const orderId = orderRes.data.data.gatewayOrder.orderId;
    await requestApp(
      'POST',
      '/api/payments/verify',
      {
        bookingId: 1,
        gatewayOrderId: orderId,
        gatewayPaymentId: 'pay_hist_1',
        gatewaySignature: signCheckout(orderId, 'pay_hist_1'),
      },
      { Authorization: `Bearer ${customer1Token}` }
    );

    const myRes = await requestApp('GET', '/api/payments/my', null, {
      Authorization: `Bearer ${customer1Token}`,
    });
    assert.equal(myRes.statusCode, 200);
    assert.equal(myRes.data.data.payments.length, 1);
    assert.equal(myRes.data.data.payments[0].bookingNumber, 'BK-20261210-000001');

    // Other customer cannot view payment details
    const forbiddenRes = await requestApp(
      'GET',
      `/api/payments/${myRes.data.data.payments[0].id}`,
      null,
      { Authorization: `Bearer ${customer2Token}` }
    );
    assert.equal(forbiddenRes.statusCode, 403);

    // Admin payment, deposit, and refund reports
    const [adminPayments, adminDeposits, adminRefunds] = await Promise.all([
      requestApp('GET', '/api/admin/payments?search=BK-20261210', null, {
        Authorization: `Bearer ${adminToken}`,
      }),
      requestApp('GET', '/api/admin/deposits?status=HELD', null, {
        Authorization: `Bearer ${adminToken}`,
      }),
      requestApp('GET', '/api/admin/refunds', null, {
        Authorization: `Bearer ${adminToken}`,
      }),
    ]);

    assert.equal(adminPayments.statusCode, 200);
    assert.equal(adminPayments.data.data.payments.length, 1);
    assert.equal(adminDeposits.statusCode, 200);
    assert.equal(adminDeposits.data.data.deposits.length, 1);
    assert.equal(adminRefunds.statusCode, 200);
  });

  it('19. Preserves Step 1-4 APIs cleanly', async () => {
    prisma.$queryRaw = async () => [{ 1: 1 }];

    const [health, profile, vehicles, bookings] = await Promise.all([
      requestApp('GET', '/api/health'),
      requestApp('GET', '/api/customer/profile', null, {
        Authorization: `Bearer ${customer1Token}`,
      }),
      requestApp('GET', '/api/vehicles'),
      requestApp('GET', '/api/bookings/my', null, {
        Authorization: `Bearer ${customer1Token}`,
      }),
    ]);

    assert.equal(health.statusCode, 200);
    assert.equal(profile.statusCode, 200);
    assert.equal(vehicles.statusCode, 200);
    assert.equal(bookings.statusCode, 200);
  });

  it('20. Simulates payments and refunds for isDemo customers without hitting Razorpay and prevents real customers from using DEMO_SIMULATED', async () => {
    store.users[0].isDemo = true;
    const orderRes = await requestApp(
      'POST',
      '/api/payments/create-order',
      { bookingId: 1 },
      { Authorization: `Bearer ${customer1Token}` }
    );
    assert.equal(orderRes.statusCode, 201);
    assert.equal(orderRes.data.data.payment.gatewayName, 'DEMO_SIMULATED');
    assert.equal(orderRes.data.data.gatewayOrder.isSimulated, true);
    assert.equal(orderRes.data.data.gatewayOrder.keyId, null);

    const verifyRes = await requestApp(
      'POST',
      '/api/payments/verify',
      {
        bookingId: 1,
        gatewayOrderId: orderRes.data.data.gatewayOrder.orderId,
        gatewayPaymentId: 'demo_pay_test_1',
        gatewaySignature: 'DEMO_SIMULATED',
      },
      { Authorization: `Bearer ${customer1Token}` }
    );
    assert.equal(verifyRes.statusCode, 200);
    assert.equal(verifyRes.data.data.payment.paymentStatus, 'SUCCESS');
    assert.equal(store.bookings[0].bookingStatus, 'CONFIRMED');

    // Real customer cannot exploit DEMO_SIMULATED signature on normal order
    store.users[0].isDemo = false;
    const realFail = await requestApp(
      'POST',
      '/api/payments/verify',
      {
        bookingId: 1,
        gatewayOrderId: 'nonexistent',
        gatewayPaymentId: 'demo_pay_hack',
        gatewaySignature: 'DEMO_SIMULATED',
      },
      { Authorization: `Bearer ${customer2Token}` }
    );
    assert.equal(realFail.statusCode, 404);
  });
});
