const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const jwt = require('jsonwebtoken');

process.env.NODE_ENV = process.env.NODE_ENV || 'test';
process.env.DATABASE_URL =
  process.env.DATABASE_URL || 'mysql://root:test_password@localhost:3306/rent_vehicle_db';
process.env.JWT_SECRET =
  process.env.JWT_SECRET || 'test_jwt_secret_for_automated_suite_32chars';
process.env.SMS_PROVIDER = 'MOCK';

const app = require('../src/app');
const env = require('../src/config/environment');
const { prisma } = require('../src/config/database');
const otpService = require('../src/services/otp.service');
const gatewayService = require('../src/services/payment-gateway.service');
const returnService = require('../src/services/return.service');

async function requestApp(method, reqPath, body = null, headers = {}) {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

  try {
    const { port } = server.address();
    const payload = body === null ? null : JSON.stringify(body);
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

function createInMemoryHandoverStore() {
  let nextQrId = 1;
  let nextVerificationId = 1;
  let nextHandoverId = 1;
  let nextFuelId = 1;
  let nextRefundId = 1;
  let nextAuditId = 1;
  let nextSettingId = 1;

  const users = [
    {
      id: 1,
      fullName: 'Aarav Customer',
      email: 'aarav@example.com',
      phone: '+919876543210',
      profilePhotoUrl: null,
      role: 'CUSTOMER',
      isActive: true,
    },
    {
      id: 2,
      fullName: 'Priya Customer',
      email: 'priya@example.com',
      phone: '+919876543299',
      profilePhotoUrl: null,
      role: 'CUSTOMER',
      isActive: true,
    },
    {
      id: 3,
      fullName: 'Ramesh Shopkeeper',
      email: 'shop@example.com',
      phone: '+919800000001',
      profilePhotoUrl: null,
      role: 'SHOPKEEPER',
      isActive: true,
    },
    {
      id: 4,
      fullName: 'Vikram Admin',
      email: 'admin@example.com',
      phone: '+919800000002',
      profilePhotoUrl: null,
      role: 'ADMIN',
      isActive: true,
    },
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
      rentalPrice: '100.00',
      rentalDuration: 'HOURLY',
      securityDeposit: '1000.00',
      status: 'AVAILABLE',
      isDeleted: false,
      images: [],
    },
    {
      id: 2,
      vehicleName: 'Bajaj Pulsar 150',
      brand: 'Bajaj',
      model: 'Pulsar 150',
      registrationNumber: 'MH12AB2002',
      vehicleType: 'BIKE',
      fuelType: 'PETROL',
      rentalPrice: '150.00',
      rentalDuration: 'HOURLY',
      securityDeposit: '1500.00',
      status: 'AVAILABLE',
      isDeleted: false,
      images: [],
    },
  ];

  const bookings = [
    {
      id: 1,
      bookingNumber: 'BK-20261210-QR0001',
      customerId: 1,
      vehicleId: 1,
      pickupDateTime: new Date(Date.now() + 10 * 60 * 1000), // within pickup window
      returnDateTime: new Date(Date.now() + 4 * 3600 * 1000),
      actualPickupDateTime: null,
      actualReturnDateTime: null,
      rentalPriceSnapshot: '100.00',
      rentalDuration: 'HOURLY',
      bookingStatus: 'CONFIRMED',
      paymentStatus: 'PAID',
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      id: 2,
      bookingNumber: 'BK-20261210-UNPAID',
      customerId: 1,
      vehicleId: 2,
      pickupDateTime: new Date(Date.now() + 10 * 60 * 1000),
      returnDateTime: new Date(Date.now() + 4 * 3600 * 1000),
      actualPickupDateTime: null,
      actualReturnDateTime: null,
      rentalPriceSnapshot: '150.00',
      rentalDuration: 'HOURLY',
      bookingStatus: 'PENDING_PAYMENT',
      paymentStatus: 'UNPAID',
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ];

  const payments = [
    {
      id: 1,
      bookingId: 1,
      customerId: 1,
      paymentReference: 'PAY-20261210-001',
      gatewayOrderId: 'order_qr_1',
      gatewayPaymentId: 'pay_qr_1',
      rentalAmount: '400.00',
      gstAmount: '72.00',
      depositAmount: '1000.00',
      totalAmount: '1472.00',
      currency: 'INR',
      paymentStatus: 'SUCCESS',
      createdAt: new Date(),
    },
  ];

  const securityDeposits = [
    {
      id: 1,
      bookingId: 1,
      customerId: 1,
      originalAmount: '1000.00',
      deductedAmount: '0.00',
      refundableAmount: '1000.00',
      depositStatus: 'HELD',
      releasedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ];

  const bookingQrs = [];
  const pickupVerifications = [];
  const vehicleHandovers = [];
  const fuelAdjustments = [];
  const refunds = [];
  const auditLogs = [];
  const systemSettings = [];

  function matchesCondition(value, cond) {
    if (cond && typeof cond === 'object' && !Array.isArray(cond) && !(cond instanceof Date)) {
      if ('in' in cond) return cond.in.includes(value);
      if ('not' in cond) return value !== cond.not;
      return true;
    }
    return value === cond;
  }

  function matchesWhere(record, where = {}) {
    if (!where) return true;
    return Object.entries(where).every(([key, cond]) =>
      cond === undefined ? true : matchesCondition(record[key], cond)
    );
  }

  function attachBooking(b, include = {}) {
    if (!b) return null;
    const out = { ...b };
    if (include.customer) {
      out.customer = users.find((u) => u.id === b.customerId) || null;
    }
    if (include.vehicle) {
      out.vehicle = vehicles.find((v) => v.id === b.vehicleId) || null;
    }
    if (include.payments) {
      const pWhere = include.payments.where || {};
      out.payments = payments.filter((p) => p.bookingId === b.id && matchesWhere(p, pWhere));
    }
    if (include.bookingQr) {
      out.bookingQr = bookingQrs.find((q) => q.bookingId === b.id) || null;
    }
    if (include.pickupVerification) {
      out.pickupVerification = pickupVerifications.find((v) => v.bookingId === b.id) || null;
    }
    if (include.handover) {
      const h = vehicleHandovers.find((item) => item.bookingId === b.id) || null;
      if (h && typeof include.handover === 'object' && include.handover.include?.fuelAdjustments) {
        out.handover = {
          ...h,
          fuelAdjustments: fuelAdjustments.filter((f) => f.handoverId === h.id),
        };
      } else {
        out.handover = h ? { ...h } : null;
      }
    }
    if (include.securityDeposit) {
      out.securityDeposit = securityDeposits.find((d) => d.bookingId === b.id) || null;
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
    async update({ where, data }) {
      const idx = vehicles.findIndex((v) => matchesWhere(v, where));
      if (idx === -1) throw new Error('Vehicle not found');
      vehicles[idx] = { ...vehicles[idx], ...data };
      return { ...vehicles[idx] };
    },
  };

  const bookingDelegate = {
    async findUnique({ where, select, include } = {}) {
      const b = bookings.find((item) => matchesWhere(item, where));
      if (!b) return null;
      if (select) {
        const out = {};
        for (const [k, v] of Object.entries(select)) if (v) out[k] = b[k];
        return out;
      }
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
  };

  const bookingQrDelegate = {
    async findUnique({ where, include } = {}) {
      const qr = bookingQrs.find((q) => matchesWhere(q, where));
      if (!qr) return null;
      const out = { ...qr };
      if (include && include.booking) {
        const b = bookings.find((item) => item.id === qr.bookingId);
        out.booking = attachBooking(b, include.booking.include || {});
      }
      return out;
    },
    async upsert({ where, create, update }) {
      const idx = bookingQrs.findIndex((q) => matchesWhere(q, where));
      const now = new Date();
      if (idx === -1) {
        const created = {
          id: nextQrId++,
          verifiedAt: null,
          verifiedByShopkeeperId: null,
          ...create,
          createdAt: now,
          updatedAt: now,
        };
        bookingQrs.push(created);
        return { ...created };
      }
      bookingQrs[idx] = { ...bookingQrs[idx], ...update, updatedAt: now };
      return { ...bookingQrs[idx] };
    },
    async update({ where, data }) {
      const idx = bookingQrs.findIndex((q) => matchesWhere(q, where));
      if (idx === -1) throw new Error('QR not found');
      bookingQrs[idx] = { ...bookingQrs[idx], ...data, updatedAt: new Date() };
      return { ...bookingQrs[idx] };
    },
    async updateMany({ where, data }) {
      let count = 0;
      for (let i = 0; i < bookingQrs.length; i += 1) {
        if (matchesWhere(bookingQrs[i], where)) {
          bookingQrs[i] = { ...bookingQrs[i], ...data, updatedAt: new Date() };
          count += 1;
        }
      }
      return { count };
    },
  };

  const pickupVerificationDelegate = {
    async findUnique({ where } = {}) {
      const found = pickupVerifications.find((v) => matchesWhere(v, where));
      return found ? { ...found } : null;
    },
    async count() {
      return pickupVerifications.length;
    },
    async findMany({ skip = 0, take } = {}) {
      const slice = take !== undefined ? pickupVerifications.slice(skip, skip + take) : pickupVerifications.slice(skip);
      return slice.map((v) => ({
        ...v,
        booking: bookings.find((b) => b.id === v.bookingId),
        customer: users.find((u) => u.id === v.customerId),
        shopkeeper: users.find((u) => u.id === v.shopkeeperId),
      }));
    },
    async upsert({ where, create, update }) {
      const idx = pickupVerifications.findIndex((v) => matchesWhere(v, where));
      const now = new Date();
      if (idx === -1) {
        const created = {
          id: nextVerificationId++,
          otpHash: null,
          expiresAt: null,
          otpSentAt: null,
          isVerified: false,
          attempts: 0,
          verifiedAt: null,
          identityConfirmed: false,
          identityConfirmedByShopkeeperId: null,
          identityConfirmedAt: null,
          identityConfirmationStatement: null,
          ...create,
          createdAt: now,
          updatedAt: now,
        };
        pickupVerifications.push(created);
        return { ...created };
      }
      pickupVerifications[idx] = { ...pickupVerifications[idx], ...update, updatedAt: now };
      return { ...pickupVerifications[idx] };
    },
    async update({ where, data }) {
      const idx = pickupVerifications.findIndex((v) => matchesWhere(v, where));
      if (idx === -1) throw new Error('PickupVerification not found');
      pickupVerifications[idx] = { ...pickupVerifications[idx], ...data, updatedAt: new Date() };
      return { ...pickupVerifications[idx] };
    },
  };

  const vehicleHandoverDelegate = {
    async findUnique({ where, include } = {}) {
      const h = vehicleHandovers.find((item) => matchesWhere(item, where));
      if (!h) return null;
      const out = { ...h };
      if (include && include.fuelAdjustments) {
        out.fuelAdjustments = fuelAdjustments.filter((f) => f.handoverId === h.id);
      }
      return out;
    },
    async count({ where } = {}) {
      return vehicleHandovers.filter((h) => matchesWhere(h, where)).length;
    },
    async findMany({ where, skip = 0, take } = {}) {
      const list = vehicleHandovers.filter((h) => matchesWhere(h, where));
      const sliced = take !== undefined ? list.slice(skip, skip + take) : list.slice(skip);
      return sliced.map((h) => ({
        ...h,
        booking: bookings.find((b) => b.id === h.bookingId),
        vehicle: vehicles.find((v) => v.id === h.vehicleId),
        customer: users.find((u) => u.id === h.customerId),
        fuelAdjustments: fuelAdjustments.filter((f) => f.handoverId === h.id),
      }));
    },
    async create({ data }) {
      const now = new Date();
      const created = {
        id: nextHandoverId++,
        returnDateTime: null,
        returnFuelLevel: null,
        returnNotes: null,
        returnApproved: false,
        inspectionConfirmed: false,
        lateMinutes: 0,
        billableLateHours: 0,
        lateHourlyRate: '0.00',
        latePenaltyAmount: '0.00',
        latePenaltyCharged: false,
        ...data,
        createdAt: now,
        updatedAt: now,
      };
      vehicleHandovers.push(created);
      return { ...created };
    },
    async updateMany({ where, data }) {
      let count = 0;
      for (let i = 0; i < vehicleHandovers.length; i += 1) {
        if (matchesWhere(vehicleHandovers[i], where)) {
          vehicleHandovers[i] = { ...vehicleHandovers[i], ...data, updatedAt: new Date() };
          count += 1;
        }
      }
      return { count };
    },
  };

  const fuelAdjustmentDelegate = {
    async create({ data }) {
      const created = { id: nextFuelId++, ...data, createdAt: new Date() };
      fuelAdjustments.push(created);
      return { ...created };
    },
  };

  const paymentDelegate = {
    async findFirst({ where } = {}) {
      const p = payments.find((item) => matchesWhere(item, where));
      return p ? { ...p } : null;
    },
    async count({ where } = {}) {
      return payments.filter((p) => matchesWhere(p, where)).length;
    },
    async findMany({ where } = {}) {
      return payments.filter((p) => matchesWhere(p, where)).map((p) => ({ ...p }));
    },
  };

  const securityDepositDelegate = {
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
  };

  const refundDelegate = {
    async findFirst({ where } = {}) {
      const r = refunds.find((item) => matchesWhere(item, where));
      return r ? { ...r } : null;
    },
    async create({ data }) {
      const created = { id: nextRefundId++, ...data, createdAt: new Date(), updatedAt: new Date() };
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
          include && include.booking ? bookings.find((b) => b.id === refunds[idx].bookingId) : undefined,
      };
    },
  };

  const systemSettingDelegate = {
    async findUnique({ where } = {}) {
      return systemSettings.find((s) => matchesWhere(s, where)) || null;
    },
    async findMany({ where } = {}) {
      return systemSettings.filter((s) => matchesWhere(s, where));
    },
    async upsert({ where, create, update }) {
      const idx = systemSettings.findIndex((s) => matchesWhere(s, where));
      if (idx === -1) {
        const created = { id: nextSettingId++, ...create, createdAt: new Date(), updatedAt: new Date() };
        systemSettings.push(created);
        return { ...created };
      }
      systemSettings[idx] = { ...systemSettings[idx], ...update, updatedAt: new Date() };
      return { ...systemSettings[idx] };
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
    vehicles,
    bookings,
    bookingQrs,
    pickupVerifications,
    vehicleHandovers,
    fuelAdjustments,
    securityDeposits,
    refunds,
    systemSettings,
    userDelegate,
    vehicleDelegate,
    bookingDelegate,
    bookingQrDelegate,
    pickupVerificationDelegate,
    vehicleHandoverDelegate,
    fuelAdjustmentDelegate,
    paymentDelegate,
    securityDepositDelegate,
    refundDelegate,
    systemSettingDelegate,
    financialAuditLogDelegate,
  };
}

describe('Step 6 QR Code, Pickup & Return Management', () => {
  const originalUser = prisma.user;
  const originalVehicle = prisma.vehicle;
  const originalBooking = prisma.booking;
  const originalBookingQr = prisma.bookingQR;
  const originalPickupVerification = prisma.pickupVerification;
  const originalVehicleHandover = prisma.vehicleHandover;
  const originalFuelAdjustment = prisma.fuelAdjustment;
  const originalPayment = prisma.payment;
  const originalSecurityDeposit = prisma.securityDeposit;
  const originalRefund = prisma.refund;
  const originalSystemSetting = prisma.systemSetting;
  const originalAuditLog = prisma.financialAuditLog;
  const originalTransaction = prisma.$transaction;
  const originalQueryRaw = prisma.$queryRaw;

  const originalSendSms = otpService.sendSms;
  const originalInitiateGatewayRefund = gatewayService.initiateGatewayRefund;

  let store;
  let capturedOtps;
  let customer1Token;
  let customer2Token;
  let shopkeeperToken;
  let adminToken;

  beforeEach(() => {
    store = createInMemoryHandoverStore();
    capturedOtps = [];

    prisma.user = store.userDelegate;
    prisma.vehicle = store.vehicleDelegate;
    prisma.booking = store.bookingDelegate;
    prisma.bookingQR = store.bookingQrDelegate;
    prisma.pickupVerification = store.pickupVerificationDelegate;
    prisma.vehicleHandover = store.vehicleHandoverDelegate;
    prisma.fuelAdjustment = store.fuelAdjustmentDelegate;
    prisma.payment = store.paymentDelegate;
    prisma.securityDeposit = store.securityDepositDelegate;
    prisma.refund = store.refundDelegate;
    prisma.systemSetting = store.systemSettingDelegate;
    prisma.financialAuditLog = store.financialAuditLogDelegate;
    prisma.$transaction = async (fn) =>
      fn({
        vehicle: store.vehicleDelegate,
        booking: store.bookingDelegate,
        bookingQR: store.bookingQrDelegate,
        pickupVerification: store.pickupVerificationDelegate,
        vehicleHandover: store.vehicleHandoverDelegate,
        fuelAdjustment: store.fuelAdjustmentDelegate,
        securityDeposit: store.securityDepositDelegate,
        refund: store.refundDelegate,
        systemSetting: store.systemSettingDelegate,
        financialAuditLog: store.financialAuditLogDelegate,
        $queryRaw: async () => [],
      });

    otpService.sendSms = async ({ to, bookingNumber, otp }) => {
      capturedOtps.push({ to, bookingNumber, otp });
      return { delivered: false, deliveryMode: 'DEV_MOCK', notice: 'Mock SMS captured in test' };
    };

    gatewayService.initiateGatewayRefund = async () => ({
      refundId: 'rfnd_step6_001',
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
    prisma.bookingQR = originalBookingQr;
    prisma.pickupVerification = originalPickupVerification;
    prisma.vehicleHandover = originalVehicleHandover;
    prisma.fuelAdjustment = originalFuelAdjustment;
    prisma.payment = originalPayment;
    prisma.securityDeposit = originalSecurityDeposit;
    prisma.refund = originalRefund;
    prisma.systemSetting = originalSystemSetting;
    prisma.financialAuditLog = originalAuditLog;
    prisma.$transaction = originalTransaction;
    prisma.$queryRaw = originalQueryRaw;

    otpService.sendSms = originalSendSms;
    gatewayService.initiateGatewayRefund = originalInitiateGatewayRefund;
  });

  async function completePickupPrerequisites() {
    const qrGen = await requestApp('POST', '/api/bookings/1/generate-qr', {}, {
      Authorization: `Bearer ${customer1Token}`,
    });
    const qrToken = qrGen.data.data.qrToken;

    await requestApp(
      'POST',
      '/api/shopkeeper/qr/verify',
      { qrToken },
      { Authorization: `Bearer ${shopkeeperToken}` }
    );

    await requestApp(
      'POST',
      '/api/shopkeeper/qr/send-pickup-otp',
      { bookingId: 1 },
      { Authorization: `Bearer ${shopkeeperToken}` }
    );
    const otp = capturedOtps[capturedOtps.length - 1].otp;

    await requestApp(
      'POST',
      '/api/shopkeeper/qr/verify-pickup-otp',
      { bookingId: 1, otp },
      { Authorization: `Bearer ${shopkeeperToken}` }
    );

    await requestApp(
      'POST',
      '/api/shopkeeper/bookings/1/identity-confirmation',
      { confirmed: true },
      { Authorization: `Bearer ${shopkeeperToken}` }
    );

    return { qrToken, otp };
  }

  it('1 & 2. Generates QR after successful payment, hashes token in DB, and rejects unpaid booking', async () => {
    const res = await requestApp('POST', '/api/bookings/1/generate-qr', {}, {
      Authorization: `Bearer ${customer1Token}`,
    });

    assert.equal(res.statusCode, 201);
    assert.ok(res.data.data.qrToken);
    assert.ok(res.data.data.qrImageDataUrl.startsWith('data:image/png;base64,'));
    assert.notEqual(store.bookingQrs[0].tokenHash, res.data.data.qrToken);

    // Unpaid booking fails (400)
    const unpaidRes = await requestApp('POST', '/api/bookings/2/generate-qr', {}, {
      Authorization: `Bearer ${customer1Token}`,
    });
    assert.equal(unpaidRes.statusCode, 400);
  });

  it('3, 4, 5, 6. Rejects invalid, expired, reused, and cross-booking QR/OTP verification', async () => {
    const invalidRes = await requestApp(
      'POST',
      '/api/shopkeeper/qr/verify',
      { qrToken: 'nonexistent_token_1234567890' },
      { Authorization: `Bearer ${shopkeeperToken}` }
    );
    assert.equal(invalidRes.statusCode, 404);

    const qrGen = await requestApp('POST', '/api/bookings/1/generate-qr', {}, {
      Authorization: `Bearer ${customer1Token}`,
    });
    const qrToken = qrGen.data.data.qrToken;

    // Expired QR rejected (400)
    store.bookingQrs[0].expiresAt = new Date(Date.now() - 1000);
    const expiredRes = await requestApp(
      'POST',
      '/api/shopkeeper/qr/verify',
      { qrToken },
      { Authorization: `Bearer ${shopkeeperToken}` }
    );
    assert.equal(expiredRes.statusCode, 400);

    // Restore expiry, verify QR, send OTP for booking 1, verify OTP cannot be used for booking 2
    store.bookingQrs[0].expiresAt = new Date(Date.now() + 3600 * 1000);
    const verifyRes = await requestApp(
      'POST',
      '/api/shopkeeper/qr/verify',
      { qrToken },
      { Authorization: `Bearer ${shopkeeperToken}` }
    );
    assert.equal(verifyRes.statusCode, 200);
    assert.match(verifyRes.data.data.customer.maskedPhone, /\*+3210$/);

    await requestApp(
      'POST',
      '/api/shopkeeper/qr/send-pickup-otp',
      { bookingId: 1 },
      { Authorization: `Bearer ${shopkeeperToken}` }
    );
    const otpForBooking1 = capturedOtps[0].otp;

    const wrongBookingRes = await requestApp(
      'POST',
      '/api/shopkeeper/qr/verify-pickup-otp',
      { bookingId: 2, otp: otpForBooking1 },
      { Authorization: `Bearer ${shopkeeperToken}` }
    );
    assert.equal(wrongBookingRes.statusCode, 400);

    // Reused QR after pickup fails (400)
    store.bookingQrs[0].isUsed = true;
    const reusedQrRes = await requestApp(
      'POST',
      '/api/shopkeeper/qr/verify',
      { qrToken },
      { Authorization: `Bearer ${shopkeeperToken}` }
    );
    assert.equal(reusedQrRes.statusCode, 400);
  });

  it('7, 8, 9, 10, 11. Handles OTP sending, invalid/expired/reused OTP, and cooldown/attempt limits', async () => {
    const qrGen = await requestApp('POST', '/api/bookings/1/generate-qr', {}, {
      Authorization: `Bearer ${customer1Token}`,
    });
    await requestApp(
      'POST',
      '/api/shopkeeper/qr/verify',
      { qrToken: qrGen.data.data.qrToken },
      { Authorization: `Bearer ${shopkeeperToken}` }
    );

    const sendRes = await requestApp(
      'POST',
      '/api/shopkeeper/qr/send-pickup-otp',
      { bookingId: 1 },
      { Authorization: `Bearer ${shopkeeperToken}` }
    );
    assert.equal(sendRes.statusCode, 200);
    assert.equal(sendRes.data.data.deliveryMode, 'DEV_MOCK');
    const validOtp = capturedOtps[0].otp;

    // Immediate resend triggers cooldown (429)
    const cooldownRes = await requestApp(
      'POST',
      '/api/shopkeeper/qr/send-pickup-otp',
      { bookingId: 1 },
      { Authorization: `Bearer ${shopkeeperToken}` }
    );
    assert.equal(cooldownRes.statusCode, 429);

    // Invalid OTP increments attempts (400)
    const wrongOtp = validOtp === '000000' ? '999999' : '000000';
    const invalidOtpRes = await requestApp(
      'POST',
      '/api/shopkeeper/qr/verify-pickup-otp',
      { bookingId: 1, otp: wrongOtp },
      { Authorization: `Bearer ${shopkeeperToken}` }
    );
    assert.equal(invalidOtpRes.statusCode, 400);
    assert.equal(store.pickupVerifications[0].attempts, 1);

    // Expired OTP rejected (400)
    store.pickupVerifications[0].expiresAt = new Date(Date.now() - 1000);
    const expiredOtpRes = await requestApp(
      'POST',
      '/api/shopkeeper/qr/verify-pickup-otp',
      { bookingId: 1, otp: validOtp },
      { Authorization: `Bearer ${shopkeeperToken}` }
    );
    assert.equal(expiredOtpRes.statusCode, 400);

    // Valid OTP verifies once and cannot be reused
    store.pickupVerifications[0].expiresAt = new Date(Date.now() + 300 * 1000);
    const verifyOtpRes = await requestApp(
      'POST',
      '/api/shopkeeper/qr/verify-pickup-otp',
      { bookingId: 1, otp: validOtp },
      { Authorization: `Bearer ${shopkeeperToken}` }
    );
    assert.equal(verifyOtpRes.statusCode, 200);

    const reuseOtpRes = await requestApp(
      'POST',
      '/api/shopkeeper/qr/verify-pickup-otp',
      { bookingId: 1, otp: validOtp },
      { Authorization: `Bearer ${shopkeeperToken}` }
    );
    assert.equal(reuseOtpRes.statusCode, 400);
  });

  it('12, 13, 14, 15, 16. Enforces identity & OTP checks before pickup and prevents duplicate pickup', async () => {
    const qrGen = await requestApp('POST', '/api/bookings/1/generate-qr', {}, {
      Authorization: `Bearer ${customer1Token}`,
    });
    await requestApp(
      'POST',
      '/api/shopkeeper/qr/verify',
      { qrToken: qrGen.data.data.qrToken },
      { Authorization: `Bearer ${shopkeeperToken}` }
    );

    // Pickup without OTP fails (400)
    const noOtpPickup = await requestApp(
      'POST',
      '/api/shopkeeper/bookings/1/pickup',
      { pickupFuelLevel: 'FULL' },
      { Authorization: `Bearer ${shopkeeperToken}` }
    );
    assert.equal(noOtpPickup.statusCode, 400);

    // Verify OTP, then pickup without identity confirmation fails (400)
    await requestApp(
      'POST',
      '/api/shopkeeper/qr/send-pickup-otp',
      { bookingId: 1 },
      { Authorization: `Bearer ${shopkeeperToken}` }
    );
    await requestApp(
      'POST',
      '/api/shopkeeper/qr/verify-pickup-otp',
      { bookingId: 1, otp: capturedOtps[0].otp },
      { Authorization: `Bearer ${shopkeeperToken}` }
    );

    const noIdentityPickup = await requestApp(
      'POST',
      '/api/shopkeeper/bookings/1/pickup',
      { pickupFuelLevel: 'FULL' },
      { Authorization: `Bearer ${shopkeeperToken}` }
    );
    assert.equal(noIdentityPickup.statusCode, 400);
    assert.match(noIdentityPickup.data.message, /identity confirmation/i);

    // Confirm identity manually
    const idConfirm = await requestApp(
      'POST',
      '/api/shopkeeper/bookings/1/identity-confirmation',
      { confirmed: true },
      { Authorization: `Bearer ${shopkeeperToken}` }
    );
    assert.equal(idConfirm.statusCode, 200);
    assert.equal(idConfirm.data.data.identityConfirmed, true);

    // Approve pickup -> ACTIVE + RENTED + QR used
    const pickupRes = await requestApp(
      'POST',
      '/api/shopkeeper/bookings/1/pickup',
      { pickupFuelLevel: '1500 ml', pickupNotes: 'No scratches on front fender' },
      { Authorization: `Bearer ${shopkeeperToken}` }
    );
    assert.equal(pickupRes.statusCode, 200);
    assert.equal(store.bookings[0].bookingStatus, 'ACTIVE');
    assert.equal(store.vehicles[0].status, 'RENTED');
    assert.equal(store.bookingQrs[0].isUsed, true);

    // Duplicate pickup prevented (409)
    const dupPickupRes = await requestApp(
      'POST',
      '/api/shopkeeper/bookings/1/pickup',
      { pickupFuelLevel: '1500 ml' },
      { Authorization: `Bearer ${shopkeeperToken}` }
    );
    assert.equal(dupPickupRes.statusCode, 409);
  });

  it('17, 18, 19, 20, 21, 22. Processes return, blocks wrong/duplicate return, records fuel, late penalty & deposit refund', async () => {
    await completePickupPrerequisites();
    await requestApp(
      'POST',
      '/api/shopkeeper/bookings/1/pickup',
      { pickupFuelLevel: '1500 ml' },
      { Authorization: `Bearer ${shopkeeperToken}` }
    );

    // Incorrect vehicle rejected (400)
    const wrongVehicleRes = await requestApp(
      'POST',
      '/api/shopkeeper/bookings/1/return',
      {
        vehicleId: 2,
        returnFuelLevel: '1800 ml',
        inspectionConfirmed: true,
      },
      { Authorization: `Bearer ${shopkeeperToken}` }
    );
    assert.equal(wrongVehicleRes.statusCode, 400);

    // Late return penalty calculation test (15 min grace + 2h late at ₹25/hr = ₹50.00)
    const lateCalc = returnService.calculateLateReturnPenalty({
      scheduledReturnDateTime: new Date('2026-12-10T10:00:00Z'),
      actualReturnDateTime: new Date('2026-12-10T12:10:00Z'), // 130 mins late -> 115 billable -> 2 hrs
      hourlyRateRupees: 25,
      graceMinutes: 15,
    });
    assert.equal(lateCalc.billableLateHours, 2);
    assert.equal(lateCalc.latePenaltyAmount, '50.00');

    // Valid return with manual fuel adjustment & clean deposit refund
    const returnRes = await requestApp(
      'POST',
      '/api/shopkeeper/bookings/1/return',
      {
        vehicleId: 1,
        registrationNumber: 'MH12AB1001',
        returnFuelLevel: '2000 ml',
        returnNotes: 'Returned clean with extra fuel',
        inspectionConfirmed: true,
        fuelAdjustment: {
          estimatedDifferenceMl: 500,
          compensationAmount: 50,
          adjustmentReason: 'Extra 500 ml petrol above pickup level',
        },
        approvedDamageDeductionAmount: 0,
      },
      { Authorization: `Bearer ${shopkeeperToken}` }
    );

    assert.equal(returnRes.statusCode, 200);
    assert.equal(store.bookings[0].bookingStatus, 'COMPLETED');
    assert.equal(store.vehicles[0].status, 'AVAILABLE');
    assert.equal(store.fuelAdjustments.length, 1);
    assert.equal(returnRes.data.data.fuelAdjustment.compensationAmount, 50);
    assert.equal(returnRes.data.data.depositRefund.deposit.depositStatus, 'REFUND_PENDING');
    assert.equal(returnRes.data.data.depositRefund.refund.refundStatus, 'PROCESSING');
    assert.equal(returnRes.data.data.depositRefund.refund.depositRefundAmount, 1000);

    // Duplicate return prevented (409)
    const dupReturnRes = await requestApp(
      'POST',
      '/api/shopkeeper/bookings/1/return',
      {
        vehicleId: 1,
        returnFuelLevel: '2000 ml',
        inspectionConfirmed: true,
      },
      { Authorization: `Bearer ${shopkeeperToken}` }
    );
    assert.equal(dupReturnRes.statusCode, 409);
  });

  it('23, 24, 25. Enforces customer ownership, admin monitoring/settings, and preserves Steps 1-5', async () => {
    await completePickupPrerequisites();
    await requestApp(
      'POST',
      '/api/shopkeeper/bookings/1/pickup',
      { pickupFuelLevel: '1500 ml' },
      { Authorization: `Bearer ${shopkeeperToken}` }
    );

    // Customer 1 can view own handover & return status
    const ownHandover = await requestApp('GET', '/api/customer/bookings/1/handover', null, {
      Authorization: `Bearer ${customer1Token}`,
    });
    assert.equal(ownHandover.statusCode, 200);
    assert.equal(ownHandover.data.data.handover.pickupApproved, true);

    // Customer 2 cannot view Customer 1's handover, QR, or return status (403)
    const otherHandover = await requestApp('GET', '/api/customer/bookings/1/handover', null, {
      Authorization: `Bearer ${customer2Token}`,
    });
    assert.equal(otherHandover.statusCode, 403);

    const otherQr = await requestApp('GET', '/api/customer/bookings/1/qr', null, {
      Authorization: `Bearer ${customer2Token}`,
    });
    assert.equal(otherQr.statusCode, 403);

    // Admin views handovers, verifications, returns, and updates late-return rate
    const [adminHandovers, adminVerif, updateSettings] = await Promise.all([
      requestApp('GET', '/api/admin/handovers', null, { Authorization: `Bearer ${adminToken}` }),
      requestApp('GET', '/api/admin/pickup-verifications', null, {
        Authorization: `Bearer ${adminToken}`,
      }),
      requestApp(
        'PUT',
        '/api/admin/settings/late-return',
        { hourlyPenaltyRupees: 30, graceMinutes: 10 },
        { Authorization: `Bearer ${adminToken}` }
      ),
    ]);

    assert.equal(adminHandovers.statusCode, 200);
    assert.equal(adminHandovers.data.data.handovers.length, 1);
    assert.equal(adminVerif.statusCode, 200);
    assert.equal(adminVerif.data.data.verifications.length, 1);
    assert.equal(updateSettings.statusCode, 200);
    assert.equal(updateSettings.data.data.hourlyPenaltyRupees, 30);

    // Steps 1-5 APIs remain intact
    prisma.$queryRaw = async () => [{ 1: 1 }];
    const [health, vehicles, bookings, payments] = await Promise.all([
      requestApp('GET', '/api/health'),
      requestApp('GET', '/api/vehicles'),
      requestApp('GET', '/api/bookings/my', null, { Authorization: `Bearer ${customer1Token}` }),
      requestApp('GET', '/api/payments/my', null, { Authorization: `Bearer ${customer1Token}` }),
    ]);

    assert.equal(health.statusCode, 200);
    assert.equal(vehicles.statusCode, 200);
    assert.equal(bookings.statusCode, 200);
    assert.equal(payments.statusCode, 200);
  });
});
