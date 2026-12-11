const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const jwt = require('jsonwebtoken');

process.env.NODE_ENV = process.env.NODE_ENV || 'test';
process.env.DATABASE_URL =
  process.env.DATABASE_URL || 'mysql://root:test_password@localhost:3306/rent_vehicle_db';
process.env.JWT_SECRET =
  process.env.JWT_SECRET || 'test_jwt_secret_for_automated_suite_32chars';
process.env.AI_DAMAGE_PROVIDER = 'MOCK';

const app = require('../src/app');
const env = require('../src/config/environment');
const { prisma } = require('../src/config/database');
const gatewayService = require('../src/services/payment-gateway.service');
const damageAiService = require('../src/services/damage-ai.service');
const { UPLOADS_ROOT_DIR } = require('../src/middleware/upload.middleware');

const VALID_PNG_BUFFER = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);
const VALID_JPEG_BUFFER = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
]);
const FAKE_EXE_BUFFER = Buffer.from('MZ\x90\x00NotAnImageExecutable');

async function requestApp(method, reqPath, body = null, headers = {}) {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

  try {
    const { port } = server.address();
    const isBuffer = Buffer.isBuffer(body);
    const payload = body === null ? null : isBuffer ? body : Buffer.from(JSON.stringify(body));
    const reqHeaders = { ...headers };

    if (payload !== null && !reqHeaders['Content-Type']) {
      reqHeaders['Content-Type'] = 'application/json';
    }
    if (payload !== null) {
      reqHeaders['Content-Length'] = Buffer.byteLength(payload);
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

function buildMultipartPayload(fields = {}, files = []) {
  const boundary = `----TestBoundaryStep7${Date.now()}${Math.random().toString(16).slice(2)}`;
  const parts = [];

  for (const [key, value] of Object.entries(fields)) {
    parts.push(
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="${key}"\r\n\r\n${value}\r\n`
      )
    );
  }

  for (const file of files) {
    parts.push(
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="${file.fieldName}"; filename="${file.filename}"\r\nContent-Type: ${file.contentType}\r\n\r\n`
      )
    );
    parts.push(file.buffer);
    parts.push(Buffer.from('\r\n'));
  }

  parts.push(Buffer.from(`--${boundary}--\r\n`));

  return {
    contentType: `multipart/form-data; boundary=${boundary}`,
    buffer: Buffer.concat(parts),
  };
}

function createInMemoryStep7Store() {
  let nextInspectionId = 1;
  let nextDamageImageId = 1;
  let nextDamageReportId = 1;
  let nextPenaltyId = 1;
  let nextComplaintId = 1;
  let nextComplaintMsgId = 1;
  let nextRefundId = 1;
  let nextAuditId = 1;
  let nextSettingId = 1;

  const users = [
    { id: 1, fullName: 'Customer One', email: 'c1@example.com', phone: '+919800000011', role: 'CUSTOMER', isActive: true },
    { id: 2, fullName: 'Customer Two', email: 'c2@example.com', phone: '+919800000012', role: 'CUSTOMER', isActive: true },
    { id: 3, fullName: 'Shopkeeper One', email: 'shop@example.com', phone: '+919800000013', role: 'SHOPKEEPER', isActive: true },
    { id: 4, fullName: 'Admin One', email: 'admin@example.com', phone: '+919800000014', role: 'ADMIN', isActive: true },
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
  ];

  const bookings = [
    {
      id: 1,
      bookingNumber: 'BK-20261210-DMG001',
      customerId: 1,
      vehicleId: 1,
      pickupDateTime: new Date('2026-12-10T06:30:00Z'), // 12:00 PM IST
      returnDateTime: new Date('2026-12-10T09:30:00Z'), // 3:00 PM IST
      actualPickupDateTime: new Date('2026-12-10T06:30:00Z'),
      actualReturnDateTime: new Date('2026-12-10T10:30:00Z'), // 4:00 PM IST (1 hour late)
      rentalPriceSnapshot: '100.00',
      rentalDuration: 'HOURLY',
      bookingStatus: 'ACTIVE',
      paymentStatus: 'PAID',
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ];

  const payments = [
    {
      id: 1,
      bookingId: 1,
      customerId: 1,
      paymentReference: 'PAY-20261210-DMG1',
      gatewayOrderId: 'order_dmg_1',
      gatewayPaymentId: 'pay_dmg_1',
      rentalAmount: '300.00',
      gstAmount: '54.00',
      depositAmount: '1000.00',
      totalAmount: '1354.00',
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

  const damageInspections = [];
  const damageImages = [];
  const damageReports = [];
  const latePenalties = [];
  const complaints = [];
  const complaintMessages = [];
  const refunds = [];
  const systemSettings = [];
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

  function matchesWhere(record, where = {}, relResolver = {}) {
    if (!where) return true;
    return Object.entries(where).every(([key, cond]) => {
      if (cond === undefined) return true;
      if (key === 'OR') return cond.some((c) => matchesWhere(record, c, relResolver));
      if (key === 'bookingId_inspectionType') {
        return (
          record.bookingId === cond.bookingId &&
          record.inspectionType === cond.inspectionType
        );
      }
      if (key === 'booking' && relResolver.booking) {
        const b = relResolver.booking(record);
        return b ? matchesWhere(b, cond, relResolver) : false;
      }
      return matchesCondition(record[key], cond);
    });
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
      if (!b) return null;
      const out = { ...b };
      if (include?.vehicle) out.vehicle = vehicles.find((v) => v.id === b.vehicleId) || null;
      if (include?.securityDeposit) {
        out.securityDeposit = securityDeposits.find((d) => d.bookingId === b.id) || null;
      }
      if (include?.latePenalty) {
        out.latePenalty = latePenalties.find((p) => p.bookingId === b.id) || null;
      }
      if (include?.damageReports) {
        out.damageReports = damageReports.filter((r) => r.bookingId === b.id);
      }
      if (include?.damageInspections) {
        out.damageInspections = damageInspections
          .filter((i) => i.bookingId === b.id)
          .map((i) => ({
            ...i,
            images: damageImages.filter((img) => img.inspectionId === i.id),
          }));
      }
      if (include?.payments) {
        const pWhere = include.payments.where || {};
        out.payments = payments.filter((p) => p.bookingId === b.id && matchesWhere(p, pWhere));
      }
      if (include?.refunds) {
        out.refunds = refunds.filter((r) => r.bookingId === b.id);
      }
      if (include?.bookingQr) out.bookingQr = null;
      return out;
    },
    async count({ where } = {}) {
      return bookings.filter((b) => matchesWhere(b, where)).length;
    },
    async findMany({ where } = {}) {
      return bookings.filter((b) => matchesWhere(b, where)).map((b) => ({ ...b }));
    },
  };

  const damageInspectionDelegate = {
    async findUnique({ where, include } = {}) {
      const insp = damageInspections.find((i) => matchesWhere(i, where));
      if (!insp) return null;
      const out = { ...insp };
      if (include?.images) {
        out.images = damageImages.filter((img) => img.inspectionId === insp.id);
      }
      if (include?.vehicle) {
        out.vehicle = vehicles.find((v) => v.id === insp.vehicleId) || null;
      }
      if (include?.booking) {
        out.booking = bookings.find((b) => b.id === insp.bookingId) || null;
      }
      return out;
    },
    async create({ data, include }) {
      const now = new Date();
      const created = {
        id: nextInspectionId++,
        inspectionDate: now,
        ...data,
        createdAt: now,
        updatedAt: now,
      };
      damageInspections.push(created);
      return {
        ...created,
        images: include?.images ? [] : undefined,
      };
    },
  };

  const damageImageDelegate = {
    async createMany({ data }) {
      for (const row of data) {
        damageImages.push({
          id: nextDamageImageId++,
          ...row,
          uploadedAt: new Date(),
        });
      }
      return { count: data.length };
    },
  };

  const damageReportDelegate = {
    async findUnique({ where, include } = {}) {
      const r = damageReports.find((item) => matchesWhere(item, where));
      if (!r) return null;
      const out = { ...r };
      if (include?.booking) {
        out.booking = await bookingDelegate.findUnique({
          where: { id: r.bookingId },
          include: include.booking.include,
        });
      }
      return out;
    },
    async count({ where } = {}) {
      return damageReports.filter((r) => matchesWhere(r, where)).length;
    },
    async findMany({ where, skip = 0, take } = {}) {
      const list = damageReports.filter((r) => matchesWhere(r, where));
      const sliced = take !== undefined ? list.slice(skip, skip + take) : list.slice(skip);
      return sliced.map((r) => ({
        ...r,
        booking: bookings.find((b) => b.id === r.bookingId),
        vehicle: vehicles.find((v) => v.id === r.vehicleId),
      }));
    },
    async create(input = {}) {
      const data = input && input.data ? input.data : input;
      const now = new Date();
      const created = {
        id: nextDamageReportId++,
        shopkeeperDecision: null,
        adminDecision: null,
        ...data,
        createdAt: now,
        updatedAt: now,
      };
      damageReports.push(created);
      return { ...created };
    },
    async update({ where, data }) {
      const idx = damageReports.findIndex((r) => matchesWhere(r, where));
      if (idx === -1) throw new Error('DamageReport not found');
      damageReports[idx] = { ...damageReports[idx], ...data, updatedAt: new Date() };
      return { ...damageReports[idx] };
    },
    async updateMany({ where, data }) {
      let count = 0;
      for (let i = 0; i < damageReports.length; i += 1) {
        if (matchesWhere(damageReports[i], where)) {
          damageReports[i] = { ...damageReports[i], ...data, updatedAt: new Date() };
          count += 1;
        }
      }
      return { count };
    },
  };

  const latePenaltyDelegate = {
    async count({ where } = {}) {
      return latePenalties.filter((p) => matchesWhere(p, where)).length;
    },
    async findMany({ where, skip = 0, take } = {}) {
      const list = latePenalties.filter((p) => matchesWhere(p, where));
      const sliced = take !== undefined ? list.slice(skip, skip + take) : list.slice(skip);
      return sliced.map((p) => ({
        ...p,
        booking: bookings.find((b) => b.id === p.bookingId),
        customer: users.find((u) => u.id === p.customerId),
      }));
    },
    async findUnique({ where } = {}) {
      const p = latePenalties.find((item) => matchesWhere(item, where));
      return p ? { ...p } : null;
    },
    async create({ data }) {
      const now = new Date();
      const created = {
        id: nextPenaltyId++,
        waiverReason: null,
        disputeReason: null,
        ...data,
        createdAt: now,
        updatedAt: now,
      };
      latePenalties.push(created);
      return { ...created };
    },
    async update({ where, data }) {
      const idx = latePenalties.findIndex((p) => matchesWhere(p, where));
      if (idx === -1) throw new Error('LatePenalty not found');
      latePenalties[idx] = { ...latePenalties[idx], ...data, updatedAt: new Date() };
      return { ...latePenalties[idx] };
    },
    async updateMany({ where, data }) {
      let count = 0;
      for (let i = 0; i < latePenalties.length; i += 1) {
        if (matchesWhere(latePenalties[i], where)) {
          latePenalties[i] = { ...latePenalties[i], ...data, updatedAt: new Date() };
          count += 1;
        }
      }
      return { count };
    },
  };

  const complaintDelegate = {
    async findUnique({ where, include } = {}) {
      const c = complaints.find((item) => matchesWhere(item, where));
      if (!c) return null;
      const out = { ...c };
      if (include?.customer) {
        out.customer = users.find((u) => u.id === c.customerId) || null;
      }
      if (include?.messages) {
        out.messages = complaintMessages
          .filter((m) => m.complaintId === c.id)
          .sort((a, b) => a.createdAt - b.createdAt);
      }
      if (include?.booking) {
        out.booking = await bookingDelegate.findUnique({
          where: { id: c.bookingId },
          include: typeof include.booking === 'object' ? include.booking.include : undefined,
        });
      }
      return out;
    },
    async count({ where } = {}) {
      return complaints.filter((c) =>
        matchesWhere(c, where, { booking: (rec) => bookings.find((b) => b.id === rec.bookingId) })
      ).length;
    },
    async findMany({ where, skip = 0, take, include } = {}) {
      const list = complaints.filter((c) =>
        matchesWhere(c, where, { booking: (rec) => bookings.find((b) => b.id === rec.bookingId) })
      );
      const sliced = take !== undefined ? list.slice(skip, skip + take) : list.slice(skip);
      return sliced.map((c) => ({
        ...c,
        customer: include?.customer ? users.find((u) => u.id === c.customerId) : undefined,
        booking: include?.booking ? bookings.find((b) => b.id === c.bookingId) : undefined,
      }));
    },
    async create({ data }) {
      const now = new Date();
      const created = {
        id: nextComplaintId++,
        adminResponse: null,
        resolutionNotes: null,
        resolvedByAdminId: null,
        resolvedAt: null,
        ...data,
        createdAt: now,
        updatedAt: now,
      };
      complaints.push(created);
      return { ...created };
    },
    async update({ where, data, include }) {
      const idx = complaints.findIndex((c) => matchesWhere(c, where));
      if (idx === -1) throw new Error('Complaint not found');
      complaints[idx] = { ...complaints[idx], ...data, updatedAt: new Date() };
      return complaintDelegate.findUnique({ where: { id: complaints[idx].id }, include });
    },
  };

  const complaintMessageDelegate = {
    async create({ data }) {
      const created = { id: nextComplaintMsgId++, ...data, createdAt: new Date() };
      complaintMessages.push(created);
      return { ...created };
    },
  };

  const paymentDelegate = {
    async count({ where } = {}) {
      return payments.filter((p) => matchesWhere(p, where)).length;
    },
    async findMany({ where } = {}) {
      return payments.filter((p) => matchesWhere(p, where)).map((p) => ({ ...p }));
    },
  };

  const securityDepositDelegate = {
    async update({ where, data }) {
      const idx = securityDeposits.findIndex((d) => matchesWhere(d, where));
      if (idx === -1) throw new Error('SecurityDeposit not found');
      securityDeposits[idx] = { ...securityDeposits[idx], ...data, updatedAt: new Date() };
      return { ...securityDeposits[idx] };
    },
  };

  const refundDelegate = {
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
    bookings,
    securityDeposits,
    damageInspections,
    damageImages,
    damageReports,
    latePenalties,
    complaints,
    complaintMessages,
    refunds,
    systemSettings,
    auditLogs,
    userDelegate,
    vehicleDelegate,
    bookingDelegate,
    damageInspectionDelegate,
    damageImageDelegate,
    damageReportDelegate,
    latePenaltyDelegate,
    complaintDelegate,
    complaintMessageDelegate,
    paymentDelegate,
    securityDepositDelegate,
    refundDelegate,
    systemSettingDelegate,
    financialAuditLogDelegate,
  };
}

describe('Step 7 Damage Detection, Penalty & Complaint Management', () => {
  const originalUser = prisma.user;
  const originalVehicle = prisma.vehicle;
  const originalBooking = prisma.booking;
  const originalInspection = prisma.damageInspection;
  const originalDamageImage = prisma.damageImage;
  const originalDamageReport = prisma.damageReport;
  const originalLatePenalty = prisma.latePenalty;
  const originalComplaint = prisma.complaint;
  const originalComplaintMessage = prisma.complaintMessage;
  const originalPayment = prisma.payment;
  const originalSecurityDeposit = prisma.securityDeposit;
  const originalRefund = prisma.refund;
  const originalSystemSetting = prisma.systemSetting;
  const originalAuditLog = prisma.financialAuditLog;
  const originalTransaction = prisma.$transaction;
  const originalQueryRaw = prisma.$queryRaw;

  const originalInitiateGatewayRefund = gatewayService.initiateGatewayRefund;

  let store;
  let customer1Token;
  let customer2Token;
  let shopkeeperToken;
  let adminToken;
  let existingSubdirs;

  beforeEach(() => {
    store = createInMemoryStep7Store();

    prisma.user = store.userDelegate;
    prisma.vehicle = store.vehicleDelegate;
    prisma.booking = store.bookingDelegate;
    prisma.damageInspection = store.damageInspectionDelegate;
    prisma.damageImage = store.damageImageDelegate;
    prisma.damageReport = store.damageReportDelegate;
    prisma.latePenalty = store.latePenaltyDelegate;
    prisma.complaint = store.complaintDelegate;
    prisma.complaintMessage = store.complaintMessageDelegate;
    prisma.payment = store.paymentDelegate;
    prisma.securityDeposit = store.securityDepositDelegate;
    prisma.refund = store.refundDelegate;
    prisma.systemSetting = store.systemSettingDelegate;
    prisma.financialAuditLog = store.financialAuditLogDelegate;
    prisma.$transaction = async (fn) =>
      fn({
        booking: store.bookingDelegate,
        damageInspection: store.damageInspectionDelegate,
        damageImage: store.damageImageDelegate,
        damageReport: store.damageReportDelegate,
        latePenalty: store.latePenaltyDelegate,
        complaint: store.complaintDelegate,
        complaintMessage: store.complaintMessageDelegate,
        securityDeposit: store.securityDepositDelegate,
        refund: store.refundDelegate,
        systemSetting: store.systemSettingDelegate,
        financialAuditLog: store.financialAuditLogDelegate,
      });

    gatewayService.initiateGatewayRefund = async () => ({
      refundId: 'rfnd_step7_dispute_1',
      status: 'pending',
    });

    customer1Token = jwt.sign({ userId: 1, role: 'CUSTOMER' }, env.jwtSecret, { expiresIn: '1h' });
    customer2Token = jwt.sign({ userId: 2, role: 'CUSTOMER' }, env.jwtSecret, { expiresIn: '1h' });
    shopkeeperToken = jwt.sign({ userId: 3, role: 'SHOPKEEPER' }, env.jwtSecret, { expiresIn: '1h' });
    adminToken = jwt.sign({ userId: 4, role: 'ADMIN' }, env.jwtSecret, { expiresIn: '1h' });

    existingSubdirs = {
      inspections: path.join(UPLOADS_ROOT_DIR, 'inspections', 'booking-1'),
      complaints: path.join(UPLOADS_ROOT_DIR, 'complaints', 'booking-1'),
    };
  });

  afterEach(() => {
    prisma.user = originalUser;
    prisma.vehicle = originalVehicle;
    prisma.booking = originalBooking;
    prisma.damageInspection = originalInspection;
    prisma.damageImage = originalDamageImage;
    prisma.damageReport = originalDamageReport;
    prisma.latePenalty = originalLatePenalty;
    prisma.complaint = originalComplaint;
    prisma.complaintMessage = originalComplaintMessage;
    prisma.payment = originalPayment;
    prisma.securityDeposit = originalSecurityDeposit;
    prisma.refund = originalRefund;
    prisma.systemSetting = originalSystemSetting;
    prisma.financialAuditLog = originalAuditLog;
    prisma.$transaction = originalTransaction;
    prisma.$queryRaw = originalQueryRaw;

    gatewayService.initiateGatewayRefund = originalInitiateGatewayRefund;

    for (const dir of Object.values(existingSubdirs)) {
      if (fs.existsSync(dir)) {
        fs.rmSync(dir, { recursive: true, force: true });
      }
    }
  });

  it('1, 2, 3, 4. Creates pickup & return inspections, uploads organized BEFORE/AFTER images, skips duplicates, and rejects invalid images', async () => {
    // 1. Pickup inspection
    const pickupInspRes = await requestApp(
      'POST',
      '/api/shopkeeper/damage-inspections',
      {
        bookingId: 1,
        inspectionType: 'PICKUP',
        overallCondition: 'Good with minor right-side scratch',
        inspectionNotes: 'Existing minor scratch near footrest',
      },
      { Authorization: `Bearer ${shopkeeperToken}` }
    );
    assert.equal(pickupInspRes.statusCode, 201);
    const pickupId = pickupInspRes.data.data.inspection.id;

    // 3. Upload BEFORE image + duplicate in same batch
    const beforeMp = buildMultipartPayload(
      { imageType: 'BEFORE', imageCategory: 'MIRROR' },
      [
        { fieldName: 'images', filename: 'before1.png', contentType: 'image/png', buffer: VALID_PNG_BUFFER },
        { fieldName: 'images', filename: 'before_dup.png', contentType: 'image/png', buffer: VALID_PNG_BUFFER },
      ]
    );
    const beforeUpload = await requestApp(
      'POST',
      `/api/shopkeeper/damage-inspections/${pickupId}/images`,
      beforeMp.buffer,
      { Authorization: `Bearer ${shopkeeperToken}`, 'Content-Type': beforeMp.contentType }
    );
    assert.equal(beforeUpload.statusCode, 200);
    assert.equal(beforeUpload.data.data.uploadedCount, 1);
    assert.equal(beforeUpload.data.data.duplicatesSkipped, 1);
    assert.match(beforeUpload.data.data.images[0].imageUrl, /\/uploads\/inspections\/booking-1\/BEFORE\//);

    // 4. Invalid executable & spoofed image rejected (400)
    const exeMp = buildMultipartPayload(
      { imageType: 'BEFORE', imageCategory: 'MIRROR' },
      [{ fieldName: 'images', filename: 'bad.exe', contentType: 'application/x-msdownload', buffer: FAKE_EXE_BUFFER }]
    );
    const exeRes = await requestApp(
      'POST',
      `/api/shopkeeper/damage-inspections/${pickupId}/images`,
      exeMp.buffer,
      { Authorization: `Bearer ${shopkeeperToken}`, 'Content-Type': exeMp.contentType }
    );
    assert.equal(exeRes.statusCode, 400);

    // 2. Return inspection + AFTER image
    const returnInspRes = await requestApp(
      'POST',
      '/api/shopkeeper/damage-inspections',
      {
        bookingId: 1,
        inspectionType: 'RETURN',
        overallCondition: 'Broken left mirror',
        inspectionNotes: 'New broken left mirror observed on return',
      },
      { Authorization: `Bearer ${shopkeeperToken}` }
    );
    assert.equal(returnInspRes.statusCode, 201);
    const returnId = returnInspRes.data.data.inspection.id;

    const afterMp = buildMultipartPayload(
      { imageType: 'AFTER', imageCategory: 'MIRROR' },
      [{ fieldName: 'images', filename: 'after1.jpg', contentType: 'image/jpeg', buffer: VALID_JPEG_BUFFER }]
    );
    const afterUpload = await requestApp(
      'POST',
      `/api/shopkeeper/damage-inspections/${returnId}/images`,
      afterMp.buffer,
      { Authorization: `Bearer ${shopkeeperToken}`, 'Content-Type': afterMp.contentType }
    );
    assert.equal(afterUpload.statusCode, 200);
    assert.match(afterUpload.data.data.images[0].imageUrl, /\/uploads\/inspections\/booking-1\/AFTER\//);
  });

  it('5, 6, 7, 8, 9. Runs mock AI comparison safely, distinguishes existing vs new damage, and avoids charging minor scratches', async () => {
    // Direct AI service check with missing AFTER images -> insufficientEvidence, does not invent damage
    const missingEvidence = await damageAiService.analyzeDamageComparison({
      vehicle: { id: 1, vehicleName: 'Honda Activa 6G', model: 'Activa 6G', vehicleType: 'SCOOTER' },
      beforeImages: [{ id: 1, imageUrl: '/uploads/a.png', fileHash: 'h1', imageCategory: 'MIRROR' }],
      afterImages: [],
    });
    assert.equal(missingEvidence.success, false);
    assert.equal(missingEvidence.insufficientEvidence, true);
    assert.equal(missingEvidence.analysis.length, 0);

    // Full inspection flow with BEFORE + AFTER images
    const pInsp = await requestApp(
      'POST',
      '/api/shopkeeper/damage-inspections',
      {
        bookingId: 1,
        inspectionType: 'PICKUP',
        overallCondition: 'Minor existing scratch',
        inspectionNotes: 'Minor scratch on side panel',
      },
      { Authorization: `Bearer ${shopkeeperToken}` }
    );
    const beforeMp = buildMultipartPayload(
      { imageType: 'BEFORE', imageCategory: 'MIRROR' },
      [{ fieldName: 'images', filename: 'b.png', contentType: 'image/png', buffer: VALID_PNG_BUFFER }]
    );
    await requestApp(
      'POST',
      `/api/shopkeeper/damage-inspections/${pInsp.data.data.inspection.id}/images`,
      beforeMp.buffer,
      { Authorization: `Bearer ${shopkeeperToken}`, 'Content-Type': beforeMp.contentType }
    );

    const rInsp = await requestApp(
      'POST',
      '/api/shopkeeper/damage-inspections',
      {
        bookingId: 1,
        inspectionType: 'RETURN',
        overallCondition: 'Broken mirror',
        inspectionNotes: 'Broken mirror on left handlebar',
      },
      { Authorization: `Bearer ${shopkeeperToken}` }
    );
    const afterMp = buildMultipartPayload(
      { imageType: 'AFTER', imageCategory: 'MIRROR' },
      [{ fieldName: 'images', filename: 'a.jpg', contentType: 'image/jpeg', buffer: VALID_JPEG_BUFFER }]
    );
    await requestApp(
      'POST',
      `/api/shopkeeper/damage-inspections/${rInsp.data.data.inspection.id}/images`,
      afterMp.buffer,
      { Authorization: `Bearer ${shopkeeperToken}`, 'Content-Type': afterMp.contentType }
    );

    const analyzeRes = await requestApp(
      'POST',
      `/api/shopkeeper/damage-inspections/${rInsp.data.data.inspection.id}/analyze`,
      {},
      { Authorization: `Bearer ${shopkeeperToken}` }
    );
    assert.equal(analyzeRes.statusCode, 200);
    assert.equal(analyzeRes.data.data.isMockAnalysis, true);
    assert.equal(analyzeRes.data.data.requiresManualReview, true);

    const reports = analyzeRes.data.data.reportsCreated;
    const preExisting = reports.find((r) => r.isNewDamage === false);
    const newMajor = reports.find((r) => r.isNewDamage === true && r.severity === 'MAJOR');
    assert.ok(preExisting);
    assert.ok(newMajor);
    assert.equal(Number(store.securityDeposits[0].deductedAmount), 0); // AI never deducts money automatically

    // Trying to charge pre-existing scratch fails (400)
    const chargePreExisting = await requestApp(
      'PATCH',
      `/api/shopkeeper/damage-reports/${preExisting.id}/decision`,
      { decision: 'APPROVE', approvedDeduction: 100, reason: 'Trying to charge old scratch' },
      { Authorization: `Bearer ${shopkeeperToken}` }
    );
    assert.equal(chargePreExisting.statusCode, 400);
  });

  it('10, 11, 13, 14, 15. Approves/rejects damage reports, validates deposit balance, and blocks duplicate deductions', async () => {
    const newMajor = await store.damageReportDelegate.create({
      bookingId: 1,
      vehicleId: 1,
      inspectionId: null,
      damageDescription: 'Broken left mirror',
      damageCategory: 'MIRROR',
      severity: 'MAJOR',
      isNewDamage: true,
      aiConfidence: '0.890',
      estimatedRepairCost: '0.00',
      approvedDeduction: '0.00',
      deductionApplied: false,
      status: 'PENDING_SHOPKEEPER_REVIEW',
    });

    const rejectedReport = await store.damageReportDelegate.create({
      bookingId: 1,
      vehicleId: 1,
      inspectionId: null,
      damageDescription: 'Minor dust mark',
      damageCategory: 'SCRATCH',
      severity: 'MINOR',
      isNewDamage: true,
      aiConfidence: '0.520',
      estimatedRepairCost: '0.00',
      approvedDeduction: '0.00',
      deductionApplied: false,
      status: 'PENDING_SHOPKEEPER_REVIEW',
    });

    // Reject minor report -> does not affect deposit
    const rejectRes = await requestApp(
      'PATCH',
      `/api/shopkeeper/damage-reports/${rejectedReport.id}/decision`,
      { decision: 'REJECT', approvedDeduction: 0, reason: 'Normal wear and dust' },
      { Authorization: `Bearer ${shopkeeperToken}` }
    );
    assert.equal(rejectRes.statusCode, 200);
    assert.equal(rejectRes.data.data.report.status, 'REJECTED');
    assert.equal(Number(store.securityDeposits[0].deductedAmount), 0);

    // Deduction exceeding ₹1,000 deposit fails (400)
    const overLimit = await requestApp(
      'PATCH',
      `/api/shopkeeper/damage-reports/${newMajor.id}/decision`,
      { decision: 'APPROVE', approvedDeduction: 1500, reason: 'Exceeds deposit' },
      { Authorization: `Bearer ${shopkeeperToken}` }
    );
    assert.equal(overLimit.statusCode, 400);

    // Valid ₹300 approval -> ₹700 remaining refundable
    const approveRes = await requestApp(
      'PATCH',
      `/api/shopkeeper/damage-reports/${newMajor.id}/decision`,
      { decision: 'APPROVE', approvedDeduction: 300, reason: 'Confirmed broken mirror replacement cost' },
      { Authorization: `Bearer ${shopkeeperToken}` }
    );
    assert.equal(approveRes.statusCode, 200);
    assert.equal(approveRes.data.data.securityDeposit.deductedAmount, 300);
    assert.equal(approveRes.data.data.securityDeposit.refundableAmount, 700);

    // Duplicate deduction prevented (409)
    const dupRes = await requestApp(
      'PATCH',
      `/api/shopkeeper/damage-reports/${newMajor.id}/decision`,
      { decision: 'APPROVE', approvedDeduction: 300, reason: 'Duplicate attempt' },
      { Authorization: `Bearer ${shopkeeperToken}` }
    );
    assert.equal(dupRes.statusCode, 409);
  });

  it('16, 17, 18. Calculates late penalty with grace period & admin rate and handles penalty disputes/waiver', async () => {
    // Configure ₹30/hr with 15 min grace
    await requestApp(
      'PUT',
      '/api/admin/settings/operations',
      { hourlyPenaltyRupees: 30, graceMinutes: 15 },
      { Authorization: `Bearer ${adminToken}` }
    );

    // 1 hour late (60 mins - 15 grace = 45 billable mins => 1 billable hour => ₹30)
    const calcRes = await requestApp(
      'POST',
      '/api/shopkeeper/bookings/1/calculate-late-penalty',
      {},
      { Authorization: `Bearer ${shopkeeperToken}` }
    );
    assert.equal(calcRes.statusCode, 201);
    assert.equal(calcRes.data.data.latePenalty.billableLateHours, 1);
    assert.equal(calcRes.data.data.latePenalty.finalPenalty, 30);
    assert.equal(store.bookings[0].rentalPriceSnapshot, '100.00'); // original booking price unchanged

    // Customer views own late penalty
    const custPenalty = await requestApp('GET', '/api/customer/bookings/1/late-penalty', null, {
      Authorization: `Bearer ${customer1Token}`,
    });
    assert.equal(custPenalty.statusCode, 200);
    assert.equal(custPenalty.data.data.latePenalty.finalPenalty, 30);

    // Customer files EXTRA_CHARGE complaint -> marks LatePenalty as DISPUTED
    await requestApp(
      'POST',
      '/api/customer/complaints',
      {
        bookingId: 1,
        complaintCategory: 'EXTRA_CHARGE',
        subject: 'Traffic delay caused return delay',
        description: 'Heavy rain and road block delayed return by 1 hour.',
      },
      { Authorization: `Bearer ${customer1Token}` }
    );
    assert.equal(store.latePenalties[0].status, 'DISPUTED');

    // Admin waives late penalty
    const waiveRes = await requestApp(
      'POST',
      `/api/admin/late-penalties/${store.latePenalties[0].id}/waive`,
      { reason: 'Verified weather disruption; waived as goodwill' },
      { Authorization: `Bearer ${adminToken}` }
    );
    assert.equal(waiveRes.statusCode, 200);
    assert.equal(waiveRes.data.data.latePenalty.status, 'WAIVED');
    assert.equal(waiveRes.data.data.latePenalty.finalPenalty, 0);
  });

  it('12, 19, 20, 21, 22. Handles customer complaints, replies, admin dispute resolution, and Step 5 refund integration', async () => {
    // Approve a ₹300 damage deduction first
    const report = await store.damageReportDelegate.create({
      bookingId: 1,
      vehicleId: 1,
      inspectionId: null,
      damageDescription: 'Cracked mudguard',
      damageCategory: 'MUDGUARD',
      severity: 'MODERATE',
      isNewDamage: true,
      aiConfidence: '0.820',
      estimatedRepairCost: '0.00',
      approvedDeduction: '0.00',
      deductionApplied: false,
      status: 'PENDING_SHOPKEEPER_REVIEW',
    });
    await requestApp(
      'PATCH',
      `/api/shopkeeper/damage-reports/${report.id}/decision`,
      { decision: 'APPROVE', approvedDeduction: 300, reason: 'Shopkeeper charged 300' },
      { Authorization: `Bearer ${shopkeeperToken}` }
    );

    // 19. Customer creates complaint with evidence image (no auto-refund)
    const compMp = buildMultipartPayload(
      {
        bookingId: '1',
        complaintCategory: 'VEHICLE_DAMAGE_DISPUTE',
        subject: 'Disputing mudguard deduction',
        description: 'The mudguard crack was already present at pickup.',
        damageReportId: String(report.id),
      },
      [{ fieldName: 'images', filename: 'evidence.png', contentType: 'image/png', buffer: VALID_PNG_BUFFER }]
    );
    const compRes = await requestApp('POST', '/api/customer/complaints', compMp.buffer, {
      Authorization: `Bearer ${customer1Token}`,
      'Content-Type': compMp.contentType,
    });
    assert.equal(compRes.statusCode, 201);
    assert.ok(compRes.data.data.complaint.complaintNumber.startsWith('CMP-'));
    assert.equal(compRes.data.data.complaint.refundAmount, 0);
    assert.equal(store.damageReports[0].status, 'DISPUTED');
    const complaintId = compRes.data.data.complaint.id;

    // 20. Customer lists complaints, views own, replies; another customer is blocked (403)
    const myComplaints = await requestApp('GET', '/api/customer/complaints', null, {
      Authorization: `Bearer ${customer1Token}`,
    });
    assert.equal(myComplaints.data.data.complaints.length, 1);

    const otherCustomerDenied = await requestApp(
      'GET',
      `/api/customer/complaints/${complaintId}`,
      null,
      { Authorization: `Bearer ${customer2Token}` }
    );
    assert.equal(otherCustomerDenied.statusCode, 403);

    const replyRes = await requestApp(
      'POST',
      `/api/customer/complaints/${complaintId}/reply`,
      { message: 'Please check pickup photo timestamp.' },
      { Authorization: `Bearer ${customer1Token}` }
    );
    assert.equal(replyRes.statusCode, 200);
    assert.equal(replyRes.data.data.complaint.messages.length, 2);

    // 21. Admin views full investigation & updates status
    const adminDetail = await requestApp('GET', `/api/admin/complaints/${complaintId}`, null, {
      Authorization: `Bearer ${adminToken}`,
    });
    assert.equal(adminDetail.statusCode, 200);
    assert.ok(adminDetail.data.data.complaint.booking);

    await requestApp(
      'PATCH',
      `/api/admin/complaints/${complaintId}/status`,
      { complaintStatus: 'UNDER_REVIEW', adminResponse: 'Investigating pickup photos' },
      { Authorization: `Bearer ${adminToken}` }
    );

    // 12 & 22. Admin resolves dispute: rejects damage report, restores deposit, initiates Step 5 refund (PROCESSING)
    const resolveRes = await requestApp(
      'POST',
      `/api/admin/complaints/${complaintId}/resolve`,
      {
        resolutionNotes: 'Pickup photo confirms pre-existing crack; deduction reversed and ₹300 refunded.',
        rejectDamageReportIds: [report.id],
        approvedRefundAmount: 300,
        finalStatus: 'RESOLVED',
      },
      { Authorization: `Bearer ${adminToken}` }
    );

    assert.equal(resolveRes.statusCode, 200);
    assert.equal(resolveRes.data.data.complaint.complaintStatus, 'RESOLVED');
    assert.equal(store.damageReports[0].status, 'REJECTED');
    assert.equal(Number(store.securityDeposits[0].deductedAmount), 0);
    assert.equal(Number(store.securityDeposits[0].refundableAmount), 1000);
    assert.equal(resolveRes.data.data.refund.refundType, 'COMPLAINT_RESOLUTION');
    assert.equal(resolveRes.data.data.refund.refundStatus, 'PROCESSING');
    assert.equal(resolveRes.data.data.refund.totalRefundAmount, 300);
  });

  it('23. Preserves previous Steps 1-6 APIs', async () => {
    prisma.$queryRaw = async () => [{ 1: 1 }];

    const [health, vehicles, bookings, payments, qrStatus] = await Promise.all([
      requestApp('GET', '/api/health'),
      requestApp('GET', '/api/vehicles'),
      requestApp('GET', '/api/bookings/my', null, { Authorization: `Bearer ${customer1Token}` }),
      requestApp('GET', '/api/payments/my', null, { Authorization: `Bearer ${customer1Token}` }),
      requestApp('GET', '/api/bookings/1/qr', null, { Authorization: `Bearer ${customer1Token}` }),
    ]);

    assert.equal(health.statusCode, 200);
    assert.equal(vehicles.statusCode, 200);
    assert.equal(bookings.statusCode, 200);
    assert.equal(payments.statusCode, 200);
    assert.equal(qrStatus.statusCode, 200);
  });
});
