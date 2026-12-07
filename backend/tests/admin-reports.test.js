const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const jwt = require('jsonwebtoken');

process.env.NODE_ENV = process.env.NODE_ENV || 'test';
process.env.DATABASE_URL =
  process.env.DATABASE_URL || 'mysql://root:test_password@localhost:3306/rent_vehicle_db';
process.env.JWT_SECRET =
  process.env.JWT_SECRET || 'test_jwt_secret_for_automated_suite_32chars';

const app = require('../src/app');
const env = require('../src/config/environment');
const { prisma } = require('../src/config/database');
const reminderService = require('../src/services/reminder.service');
const notificationService = require('../src/services/notification.service');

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
          const chunks = [];
          res.on('data', (chunk) => chunks.push(chunk));
          res.on('end', () => {
            const rawBuf = Buffer.concat(chunks);
            const contentType = String(res.headers['content-type'] || '');
            let data = rawBuf;
            if (contentType.includes('application/json')) {
              data = rawBuf.length ? JSON.parse(rawBuf.toString('utf8')) : null;
            }
            resolve({
              statusCode: res.statusCode,
              headers: res.headers,
              data,
              rawText: rawBuf.toString('utf8'),
              rawBuffer: rawBuf,
            });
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

function createInMemoryStep8Store() {
  let nextMaintId = 1;
  let nextNotifId = 1;
  let nextAuditId = 1;
  let nextLocId = 1;

  const users = [
    {
      id: 1,
      fullName: 'Customer One',
      email: 'c1@example.com',
      phone: '+919800000011',
      role: 'CUSTOMER',
      isEmailVerified: true,
      isActive: true,
      createdAt: new Date(Date.now() - 2 * 24 * 3600 * 1000),
      updatedAt: new Date(),
    },
    {
      id: 2,
      fullName: 'Customer Two',
      email: 'c2@example.com',
      phone: '+919800000012',
      role: 'CUSTOMER',
      isEmailVerified: false,
      isActive: false,
      createdAt: new Date(Date.now() - 5 * 24 * 3600 * 1000),
      updatedAt: new Date(),
    },
    {
      id: 3,
      fullName: 'Shopkeeper One',
      email: 'shop@example.com',
      phone: '+919800000013',
      role: 'SHOPKEEPER',
      isEmailVerified: true,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      id: 4,
      fullName: 'Admin One',
      email: 'admin@example.com',
      phone: '+919800000014',
      role: 'ADMIN',
      isEmailVerified: true,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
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
      maintenanceDescription: null,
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
      status: 'RENTED',
      maintenanceDescription: null,
      isDeleted: false,
      images: [],
    },
  ];

  const bookings = [
    {
      id: 1,
      bookingNumber: 'BK-20261210-001',
      customerId: 1,
      vehicleId: 1,
      pickupDateTime: new Date(Date.now() - 4 * 3600 * 1000),
      returnDateTime: new Date(Date.now() - 2 * 3600 * 1000),
      actualPickupDateTime: new Date(Date.now() - 4 * 3600 * 1000),
      actualReturnDateTime: new Date(Date.now() - 2 * 3600 * 1000),
      rentalPriceSnapshot: '100.00',
      rentalDuration: 'HOURLY',
      bookingStatus: 'COMPLETED',
      paymentStatus: 'PAID',
      reservationExpiresAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      id: 2,
      bookingNumber: 'BK-20261210-002',
      customerId: 1,
      vehicleId: 2,
      pickupDateTime: new Date(Date.now() + 20 * 60 * 1000), // within 60-min pickup reminder
      returnDateTime: new Date(Date.now() + 3 * 3600 * 1000),
      actualPickupDateTime: null,
      actualReturnDateTime: null,
      rentalPriceSnapshot: '150.00',
      rentalDuration: 'HOURLY',
      bookingStatus: 'CONFIRMED',
      paymentStatus: 'PAID',
      reservationExpiresAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      id: 3,
      bookingNumber: 'BK-20261210-003',
      customerId: 2,
      vehicleId: 1,
      pickupDateTime: new Date(Date.now() + 20 * 60 * 1000),
      returnDateTime: new Date(Date.now() + 2 * 3600 * 1000),
      actualPickupDateTime: null,
      actualReturnDateTime: null,
      rentalPriceSnapshot: '100.00',
      rentalDuration: 'HOURLY',
      bookingStatus: 'CANCELLED',
      paymentStatus: 'REFUNDED',
      reservationExpiresAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ];

  const payments = [
    {
      id: 1,
      bookingId: 1,
      customerId: 1,
      rentalAmount: '200.00',
      gstAmount: '36.00',
      depositAmount: '1000.00',
      totalAmount: '1236.00',
      paymentStatus: 'SUCCESS',
      createdAt: new Date(),
    },
    {
      id: 2,
      bookingId: 2,
      customerId: 1,
      rentalAmount: '450.00',
      gstAmount: '81.00',
      depositAmount: '1500.00',
      totalAmount: '2031.00',
      paymentStatus: 'SUCCESS',
      createdAt: new Date(),
    },
    {
      id: 3,
      bookingId: 3,
      customerId: 2,
      rentalAmount: '200.00',
      gstAmount: '36.00',
      depositAmount: '1000.00',
      totalAmount: '1236.00',
      paymentStatus: 'REFUNDED',
      createdAt: new Date(),
    },
  ];

  const securityDeposits = [
    {
      id: 1,
      bookingId: 1,
      customerId: 1,
      originalAmount: '1000.00',
      deductedAmount: '200.00',
      refundableAmount: '800.00',
      depositStatus: 'HELD',
      createdAt: new Date(),
    },
    {
      id: 2,
      bookingId: 2,
      customerId: 1,
      originalAmount: '1500.00',
      deductedAmount: '0.00',
      refundableAmount: '1500.00',
      depositStatus: 'HELD',
      createdAt: new Date(),
    },
  ];

  const refunds = [
    {
      id: 1,
      paymentId: 3,
      bookingId: 3,
      rentalRefundAmount: '200.00',
      gstAdjustmentAmount: '36.00',
      depositRefundAmount: '1000.00',
      totalRefundAmount: '1236.00',
      refundStatus: 'SUCCESS',
      createdAt: new Date(),
    },
    {
      id: 2,
      paymentId: 1,
      bookingId: 1,
      rentalRefundAmount: '0.00',
      gstAdjustmentAmount: '0.00',
      depositRefundAmount: '800.00',
      totalRefundAmount: '800.00',
      refundStatus: 'PROCESSING',
      createdAt: new Date(),
    },
  ];

  const damageReports = [
    {
      id: 1,
      bookingId: 1,
      vehicleId: 1,
      approvedDeduction: '200.00',
      deductionApplied: true,
      status: 'APPROVED',
      createdAt: new Date(),
    },
  ];

  const latePenalties = [
    {
      id: 1,
      bookingId: 1,
      customerId: 1,
      finalPenalty: '50.00',
      status: 'PAID',
      createdAt: new Date(),
    },
  ];

  const vehicleHandovers = [
    {
      id: 1,
      bookingId: 1,
      vehicleId: 1,
      customerId: 1,
      shopkeeperId: 3,
      pickupApproved: true,
      returnApproved: true,
      createdAt: new Date(),
    },
  ];

  const damageInspections = [
    {
      id: 1,
      bookingId: 1,
      vehicleId: 1,
      customerId: 1,
      shopkeeperId: 3,
      inspectionType: 'PICKUP',
      createdAt: new Date(),
    },
  ];

  const complaints = [
    {
      id: 1,
      complaintNumber: 'CMP-20261210-AAA111',
      customerId: 1,
      bookingId: 1,
      complaintCategory: 'VEHICLE_DAMAGE_DISPUTE',
      subject: 'Mirror scratch dispute',
      description: 'Scratch existed before pickup',
      complaintStatus: 'OPEN',
      refundAmount: '0.00',
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ];

  const vehicleMaintenances = [];
  const notifications = [];
  const shopLocations = [];
  const adminAuditLogs = [];
  const systemSettings = [];

  function toComparable(v) {
    return v instanceof Date ? v.getTime() : v;
  }

  function matchesCondition(value, cond) {
    if (cond && typeof cond === 'object' && !Array.isArray(cond) && !(cond instanceof Date)) {
      if ('in' in cond) return cond.in.includes(value);
      if ('not' in cond) return value !== cond.not;
      if ('contains' in cond) {
        return String(value || '').toLowerCase().includes(String(cond.contains).toLowerCase());
      }
      if ('lt' in cond && !(toComparable(value) < toComparable(cond.lt))) return false;
      if ('lte' in cond && !(toComparable(value) <= toComparable(cond.lte))) return false;
      if ('gt' in cond && !(toComparable(value) > toComparable(cond.gt))) return false;
      if ('gte' in cond && !(toComparable(value) >= toComparable(cond.gte))) return false;
      return true;
    }
    return value === cond;
  }

  function matchesWhere(record, where = {}) {
    if (!where) return true;
    return Object.entries(where).every(([key, cond]) => {
      if (cond === undefined) return true;
      if (key === 'OR') return cond.some((c) => matchesWhere(record, c));
      return matchesCondition(record[key], cond);
    });
  }

  function pickSelect(obj, select) {
    if (!select) return { ...obj };
    const out = {};
    for (const [k, v] of Object.entries(select)) {
      if (k === '_count' && v?.select) {
        out._count = {};
        if (v.select.bookings) out._count.bookings = bookings.filter((b) => b.customerId === obj.id).length;
        if (v.select.complaints) out._count.complaints = complaints.filter((c) => c.customerId === obj.id).length;
      } else if (v) {
        out[k] = obj[k];
      }
    }
    return out;
  }

  const userDelegate = {
    async count({ where } = {}) {
      return users.filter((u) => matchesWhere(u, where)).length;
    },
    async findFirst({ where, select } = {}) {
      const found = users.find((u) => matchesWhere(u, where));
      return found ? pickSelect(found, select) : null;
    },
    async findUnique({ where, select } = {}) {
      const found = users.find((u) => matchesWhere(u, where));
      return found ? pickSelect(found, select) : null;
    },
    async findMany({ where, select, take } = {}) {
      let list = users.filter((u) => matchesWhere(u, where));
      if (take !== undefined) list = list.slice(0, take);
      return list.map((u) => pickSelect(u, select));
    },
  };

  const vehicleDelegate = {
    async count({ where } = {}) {
      return vehicles.filter((v) => matchesWhere(v, where)).length;
    },
    async findFirst({ where, select } = {}) {
      const found = vehicles.find((v) => matchesWhere(v, where));
      return found ? pickSelect(found, select) : null;
    },
    async findMany({ where, include } = {}) {
      return vehicles
        .filter((v) => matchesWhere(v, where))
        .map((v) => ({
          ...v,
          maintenances: include?.maintenances
            ? vehicleMaintenances.filter((m) => m.vehicleId === v.id)
            : undefined,
          bookings: include?.bookings
            ? bookings
                .filter((b) => b.vehicleId === v.id)
                .map((b) => ({
                  ...b,
                  payments: payments.filter((p) => p.bookingId === b.id),
                }))
            : undefined,
        }));
    },
    async update({ where, data }) {
      const idx = vehicles.findIndex((v) => matchesWhere(v, where));
      if (idx === -1) throw new Error('Vehicle not found');
      vehicles[idx] = { ...vehicles[idx], ...data };
      return { ...vehicles[idx] };
    },
  };

  const bookingDelegate = {
    async count({ where } = {}) {
      return bookings.filter((b) => matchesWhere(b, where)).length;
    },
    async findMany({ where, select, include } = {}) {
      const list = bookings.filter((b) => matchesWhere(b, where));
      return list.map((b) => {
        if (select) return pickSelect(b, select);
        return {
          ...b,
          customer: include?.customer ? users.find((u) => u.id === b.customerId) : undefined,
          vehicle: include?.vehicle ? vehicles.find((v) => v.id === b.vehicleId) : undefined,
        };
      });
    },
  };

  const paymentDelegate = {
    async findMany({ where, select } = {}) {
      return payments.filter((p) => matchesWhere(p, where)).map((p) => pickSelect(p, select));
    },
  };

  const securityDepositDelegate = {
    async findMany({ where, select } = {}) {
      return securityDeposits.filter((d) => matchesWhere(d, where)).map((d) => pickSelect(d, select));
    },
  };

  const refundDelegate = {
    async findMany({ where, select } = {}) {
      return refunds.filter((r) => matchesWhere(r, where)).map((r) => pickSelect(r, select));
    },
  };

  const damageReportDelegate = {
    async count({ where } = {}) {
      return damageReports.filter((r) => matchesWhere(r, where)).length;
    },
    async findMany({ where, select } = {}) {
      return damageReports.filter((r) => matchesWhere(r, where)).map((r) => pickSelect(r, select));
    },
  };

  const latePenaltyDelegate = {
    async findMany({ where, select } = {}) {
      return latePenalties.filter((p) => matchesWhere(p, where)).map((p) => pickSelect(p, select));
    },
  };

  const vehicleHandoverDelegate = {
    async count({ where } = {}) {
      return vehicleHandovers.filter((h) => matchesWhere(h, where)).length;
    },
    async findMany({ where } = {}) {
      return vehicleHandovers.filter((h) => matchesWhere(h, where));
    },
  };

  const damageInspectionDelegate = {
    async count({ where } = {}) {
      return damageInspections.filter((i) => matchesWhere(i, where)).length;
    },
    async findMany({ where } = {}) {
      return damageInspections.filter((i) => matchesWhere(i, where));
    },
  };

  const complaintDelegate = {
    async count({ where } = {}) {
      return complaints.filter((c) => matchesWhere(c, where)).length;
    },
    async findUnique({ where } = {}) {
      return complaints.find((c) => matchesWhere(c, where)) || null;
    },
    async findMany({ where, skip = 0, take } = {}) {
      const list = complaints.filter((c) => matchesWhere(c, where));
      const sliced = take !== undefined ? list.slice(skip, skip + take) : list.slice(skip);
      return sliced.map((c) => ({
        ...c,
        customer: users.find((u) => u.id === c.customerId),
        booking: bookings.find((b) => b.id === c.bookingId),
      }));
    },
    async update({ where, data }) {
      const idx = complaints.findIndex((c) => matchesWhere(c, where));
      if (idx === -1) throw new Error('Complaint not found');
      complaints[idx] = { ...complaints[idx], ...data, updatedAt: new Date() };
      return { ...complaints[idx] };
    },
  };

  const complaintMessageDelegate = {
    async create({ data }) {
      return { id: 1, ...data, createdAt: new Date() };
    },
  };

  const vehicleMaintenanceDelegate = {
    async count({ where } = {}) {
      return vehicleMaintenances.filter((m) => matchesWhere(m, where)).length;
    },
    async findFirst({ where } = {}) {
      return vehicleMaintenances.find((m) => matchesWhere(m, where)) || null;
    },
    async findUnique({ where, include } = {}) {
      const m = vehicleMaintenances.find((item) => matchesWhere(item, where));
      if (!m) return null;
      return {
        ...m,
        vehicle: include?.vehicle ? vehicles.find((v) => v.id === m.vehicleId) : undefined,
      };
    },
    async findMany({ where, skip = 0, take } = {}) {
      const list = vehicleMaintenances.filter((m) => matchesWhere(m, where));
      const sliced = take !== undefined ? list.slice(skip, skip + take) : list.slice(skip);
      return sliced.map((m) => ({
        ...m,
        vehicle: vehicles.find((v) => v.id === m.vehicleId),
      }));
    },
    async create({ data, include }) {
      const now = new Date();
      const created = { id: nextMaintId++, ...data, createdAt: now, updatedAt: now };
      vehicleMaintenances.push(created);
      return {
        ...created,
        vehicle: include?.vehicle ? vehicles.find((v) => v.id === created.vehicleId) : undefined,
      };
    },
    async update({ where, data, include }) {
      const idx = vehicleMaintenances.findIndex((m) => matchesWhere(m, where));
      if (idx === -1) throw new Error('Maintenance not found');
      vehicleMaintenances[idx] = { ...vehicleMaintenances[idx], ...data, updatedAt: new Date() };
      return {
        ...vehicleMaintenances[idx],
        vehicle: include?.vehicle
          ? vehicles.find((v) => v.id === vehicleMaintenances[idx].vehicleId)
          : undefined,
      };
    },
  };

  const notificationDelegate = {
    async findUnique({ where } = {}) {
      return notifications.find((n) => matchesWhere(n, where)) || null;
    },
    async count({ where } = {}) {
      return notifications.filter((n) => matchesWhere(n, where)).length;
    },
    async findMany({ where, skip = 0, take } = {}) {
      const list = notifications.filter((n) => matchesWhere(n, where));
      return take !== undefined ? list.slice(skip, skip + take) : list.slice(skip);
    },
    async create({ data }) {
      if (data.reminderKey && notifications.some((n) => n.reminderKey === data.reminderKey)) {
        const err = new Error('Unique reminderKey');
        err.code = 'P2002';
        throw err;
      }
      const created = { id: nextNotifId++, readAt: null, ...data, createdAt: new Date() };
      notifications.push(created);
      return { ...created };
    },
    async update({ where, data }) {
      const idx = notifications.findIndex((n) => matchesWhere(n, where));
      if (idx === -1) throw new Error('Notification not found');
      notifications[idx] = { ...notifications[idx], ...data };
      return { ...notifications[idx] };
    },
    async updateMany({ where, data }) {
      let count = 0;
      for (let i = 0; i < notifications.length; i += 1) {
        if (matchesWhere(notifications[i], where)) {
          notifications[i] = { ...notifications[i], ...data };
          count += 1;
        }
      }
      return { count };
    },
  };

  const shopLocationDelegate = {
    async findFirst() {
      return shopLocations[0] || null;
    },
    async create({ data }) {
      const created = { id: nextLocId++, ...data, updatedAt: new Date() };
      shopLocations.push(created);
      return { ...created };
    },
    async update({ where, data }) {
      const idx = shopLocations.findIndex((l) => matchesWhere(l, where));
      shopLocations[idx] = { ...shopLocations[idx], ...data, updatedAt: new Date() };
      return { ...shopLocations[idx] };
    },
  };

  const adminAuditLogDelegate = {
    async count({ where } = {}) {
      return adminAuditLogs.filter((l) => matchesWhere(l, where)).length;
    },
    async findMany({ where, skip = 0, take } = {}) {
      const list = adminAuditLogs.filter((l) => matchesWhere(l, where));
      const sliced = take !== undefined ? list.slice(skip, skip + take) : list.slice(skip);
      return sliced.map((l) => ({
        ...l,
        user: users.find((u) => u.id === l.userId) || null,
      }));
    },
    async create({ data }) {
      const created = { id: nextAuditId++, ...data, createdAt: new Date() };
      adminAuditLogs.push(created);
      return { ...created };
    },
  };

  const systemSettingDelegate = {
    async findMany({ where } = {}) {
      return systemSettings.filter((s) => matchesWhere(s, where));
    },
  };

  return {
    vehicles,
    vehicleMaintenances,
    notifications,
    shopLocations,
    adminAuditLogs,
    userDelegate,
    vehicleDelegate,
    bookingDelegate,
    paymentDelegate,
    securityDepositDelegate,
    refundDelegate,
    damageReportDelegate,
    latePenaltyDelegate,
    vehicleHandoverDelegate,
    damageInspectionDelegate,
    complaintDelegate,
    complaintMessageDelegate,
    vehicleMaintenanceDelegate,
    notificationDelegate,
    shopLocationDelegate,
    adminAuditLogDelegate,
    systemSettingDelegate,
  };
}

describe('Step 8 Admin Dashboard, Analytics, Reports & Notifications', () => {
  const originalUser = prisma.user;
  const originalVehicle = prisma.vehicle;
  const originalBooking = prisma.booking;
  const originalPayment = prisma.payment;
  const originalDeposit = prisma.securityDeposit;
  const originalRefund = prisma.refund;
  const originalDamageReport = prisma.damageReport;
  const originalLatePenalty = prisma.latePenalty;
  const originalHandover = prisma.vehicleHandover;
  const originalInspection = prisma.damageInspection;
  const originalComplaint = prisma.complaint;
  const originalComplaintMsg = prisma.complaintMessage;
  const originalMaintenance = prisma.vehicleMaintenance;
  const originalNotification = prisma.notification;
  const originalShopLocation = prisma.shopLocation;
  const originalAdminAuditLog = prisma.adminAuditLog;
  const originalSystemSetting = prisma.systemSetting;
  const originalTransaction = prisma.$transaction;
  const originalQueryRaw = prisma.$queryRaw;

  let store;
  let customer1Token;
  let customer2Token;
  let shopkeeperToken;
  let adminToken;

  beforeEach(() => {
    store = createInMemoryStep8Store();

    prisma.user = store.userDelegate;
    prisma.vehicle = store.vehicleDelegate;
    prisma.booking = store.bookingDelegate;
    prisma.payment = store.paymentDelegate;
    prisma.securityDeposit = store.securityDepositDelegate;
    prisma.refund = store.refundDelegate;
    prisma.damageReport = store.damageReportDelegate;
    prisma.latePenalty = store.latePenaltyDelegate;
    prisma.vehicleHandover = store.vehicleHandoverDelegate;
    prisma.damageInspection = store.damageInspectionDelegate;
    prisma.complaint = store.complaintDelegate;
    prisma.complaintMessage = store.complaintMessageDelegate;
    prisma.vehicleMaintenance = store.vehicleMaintenanceDelegate;
    prisma.notification = store.notificationDelegate;
    prisma.shopLocation = store.shopLocationDelegate;
    prisma.adminAuditLog = store.adminAuditLogDelegate;
    prisma.systemSetting = store.systemSettingDelegate;
    prisma.$transaction = async (fn) =>
      fn({
        vehicle: store.vehicleDelegate,
        vehicleMaintenance: store.vehicleMaintenanceDelegate,
        shopLocation: store.shopLocationDelegate,
        adminAuditLog: store.adminAuditLogDelegate,
        complaint: store.complaintDelegate,
        complaintMessage: store.complaintMessageDelegate,
        financialAuditLog: { create: async () => ({}) },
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
    prisma.securityDeposit = originalDeposit;
    prisma.refund = originalRefund;
    prisma.damageReport = originalDamageReport;
    prisma.latePenalty = originalLatePenalty;
    prisma.vehicleHandover = originalHandover;
    prisma.damageInspection = originalInspection;
    prisma.complaint = originalComplaint;
    prisma.complaintMessage = originalComplaintMsg;
    prisma.vehicleMaintenance = originalMaintenance;
    prisma.notification = originalNotification;
    prisma.shopLocation = originalShopLocation;
    prisma.adminAuditLog = originalAdminAuditLog;
    prisma.systemSetting = originalSystemSetting;
    prisma.$transaction = originalTransaction;
    prisma.$queryRaw = originalQueryRaw;
  });

  it('1, 2, 3, 4, 5, 6, 7, 8. Aggregates dashboard analytics and excludes security deposits from rental revenue', async () => {
    const [overview, custDash, vehDash, bookDash, finDash, revReport] = await Promise.all([
      requestApp('GET', '/api/admin/dashboard/overview', null, { Authorization: `Bearer ${adminToken}` }),
      requestApp('GET', '/api/admin/dashboard/customers', null, { Authorization: `Bearer ${adminToken}` }),
      requestApp('GET', '/api/admin/dashboard/vehicles', null, { Authorization: `Bearer ${adminToken}` }),
      requestApp('GET', '/api/admin/dashboard/bookings', null, { Authorization: `Bearer ${adminToken}` }),
      requestApp('GET', '/api/admin/dashboard/finance', null, { Authorization: `Bearer ${adminToken}` }),
      requestApp('GET', '/api/admin/reports/revenue?preset=today', null, { Authorization: `Bearer ${adminToken}` }),
    ]);

    assert.equal(overview.statusCode, 200);
    assert.equal(custDash.data.data.summary.totalCustomers, 2);
    assert.equal(custDash.data.data.summary.blockedCustomers, 1);
    assert.equal(vehDash.data.data.totalVehicles, 2);
    assert.equal(vehDash.data.data.rentedVehicles, 1);
    assert.equal(bookDash.data.data.totalBookings, 3);

    // Rental base = 200 + 450 + 200 = 850; GST = 36 + 81 + 36 = 153; Collected Rental = 1003 (excludes deposits 3500!)
    assert.equal(finDash.data.data.totalRentalBaseAmount, 850);
    assert.equal(finDash.data.data.totalGstCollected, 153);
    assert.equal(finDash.data.data.totalCollectedRentalAmount, 1003);
    assert.equal(finDash.data.data.totalRefundedRentalAmount, 200);
    assert.equal(finDash.data.data.netRentalReceipts, 650);
    assert.equal(finDash.data.data.securityDepositsHeld, 2300);
    assert.equal(finDash.data.data.securityDepositsRefunded, 1000);
    assert.equal(finDash.data.data.pendingRefunds, 800);
    assert.equal(finDash.data.data.approvedDamageDeductions, 200);
    assert.equal(finDash.data.data.latePenaltiesCollected, 50);

    // Revenue report matches dashboard totals
    assert.equal(revReport.statusCode, 200);
    assert.equal(revReport.data.data.report.totalCollectedRentalAmount, 1003);
  });

  it('9, 10, 11, 12. Generates vehicle, customer, shopkeeper, and support dashboard reports', async () => {
    const [vehRep, custRep, shopProf, shopAct, shopPerf, supportDash] = await Promise.all([
      requestApp('GET', '/api/admin/reports/vehicles', null, { Authorization: `Bearer ${adminToken}` }),
      requestApp('GET', '/api/admin/reports/customers', null, { Authorization: `Bearer ${adminToken}` }),
      requestApp('GET', '/api/admin/shopkeeper/profile', null, { Authorization: `Bearer ${adminToken}` }),
      requestApp('GET', '/api/admin/shopkeeper/activity', null, { Authorization: `Bearer ${adminToken}` }),
      requestApp('GET', '/api/admin/shopkeeper/performance', null, { Authorization: `Bearer ${adminToken}` }),
      requestApp('GET', '/api/admin/support/dashboard', null, { Authorization: `Bearer ${adminToken}` }),
    ]);

    assert.equal(vehRep.statusCode, 200);
    assert.equal(vehRep.data.data.vehicles.length, 2);

    assert.equal(custRep.statusCode, 200);
    assert.equal(custRep.data.data.customers.length, 2);
    assert.equal(JSON.stringify(custRep.data).toLowerCase().includes('aadhaar'), false);

    assert.equal(shopProf.statusCode, 200);
    assert.equal(shopProf.data.data.shopkeeper.role, 'SHOPKEEPER');
    assert.equal(shopAct.statusCode, 200);
    assert.equal(shopPerf.data.data.metrics.totalPickupsProcessed, 1);
    assert.equal(supportDash.data.data.summary.open, 1);
  });

  it('13 & 14. Creates/updates vehicle maintenance and updates vehicle availability safely', async () => {
    const createRes = await requestApp(
      'POST',
      '/api/admin/maintenance',
      {
        vehicleId: 1,
        maintenanceType: 'BRAKE_SERVICE',
        description: 'Replace front brake pads',
        maintenanceCost: 350,
        maintenanceStatus: 'IN_PROGRESS',
      },
      { Authorization: `Bearer ${adminToken}` }
    );
    assert.equal(createRes.statusCode, 201);
    assert.equal(store.vehicles[0].status, 'MAINTENANCE');

    const maintId = createRes.data.data.maintenance.id;
    const completeRes = await requestApp(
      'PATCH',
      `/api/admin/maintenance/${maintId}`,
      { maintenanceStatus: 'COMPLETED', notes: 'Brakes tested OK' },
      { Authorization: `Bearer ${adminToken}` }
    );
    assert.equal(completeRes.statusCode, 200);
    assert.equal(store.vehicles[0].status, 'AVAILABLE');
  });

  it('15, 16, 17, 24. Manages notifications, read/unread state, privacy, and prevents duplicate reminders', async () => {
    await notificationService.createNotification({
      recipientId: 1,
      recipientRole: 'CUSTOMER',
      title: 'Booking Confirmed',
      message: 'Your booking BK-20261210-002 is confirmed.',
      notificationType: 'BOOKING_CONFIRMED',
      relatedBookingId: 2,
    });

    // Customer 1 sees own notification
    const listRes = await requestApp('GET', '/api/notifications', null, {
      Authorization: `Bearer ${customer1Token}`,
    });
    assert.equal(listRes.statusCode, 200);
    assert.equal(listRes.data.data.notifications.length, 1);
    assert.equal(listRes.data.data.unreadCount, 1);

    // Customer 2 cannot mark Customer 1's notification read (403)
    const notifId = listRes.data.data.notifications[0].id;
    const privacyRes = await requestApp('PATCH', `/api/notifications/${notifId}/read`, {}, {
      Authorization: `Bearer ${customer2Token}`,
    });
    assert.equal(privacyRes.statusCode, 403);

    // Customer 1 marks read -> unread count becomes 0
    const readRes = await requestApp('PATCH', `/api/notifications/${notifId}/read`, {}, {
      Authorization: `Bearer ${customer1Token}`,
    });
    assert.equal(readRes.statusCode, 200);
    assert.equal(readRes.data.data.notification.isRead, true);

    // Reminder job creates pickup reminder for CONFIRMED booking 2 (skips CANCELLED booking 3)
    const run1 = await reminderService.dispatchPickupReminders(new Date());
    assert.ok(run1.remindersCreated >= 2);
    const countAfterFirst = store.notifications.length;

    // Running reminder job a second time creates 0 duplicate reminders
    const run2 = await reminderService.dispatchPickupReminders(new Date());
    assert.equal(run2.remindersCreated, 0);
    assert.equal(store.notifications.length, countAfterFirst);
  });

  it('18, 19, 20. Retrieves & updates single-shop Google Maps location and records audit logs', async () => {
    const getLoc = await requestApp('GET', '/api/shop/location');
    assert.equal(getLoc.statusCode, 200);
    assert.match(getLoc.data.data.location.directionsUrl, /google\.com\/maps\/dir/);

    const updateLoc = await requestApp(
      'PATCH',
      '/api/admin/shop/location',
      {
        shopName: 'Pune Bike Rentals HQ',
        address: '45 FC Road, Pune',
        latitude: 18.5289,
        longitude: 73.8415,
      },
      { Authorization: `Bearer ${adminToken}` }
    );
    assert.equal(updateLoc.statusCode, 200);
    assert.equal(updateLoc.data.data.location.shopName, 'Pune Bike Rentals HQ');

    const auditRes = await requestApp(
      'GET',
      '/api/admin/audit-logs?module=SHOP_LOCATION',
      null,
      { Authorization: `Bearer ${adminToken}` }
    );
    assert.equal(auditRes.statusCode, 200);
    assert.equal(auditRes.data.data.logs.length, 1);
    assert.equal(auditRes.data.data.logs[0].action, 'SHOP_LOCATION_UPDATED');
  });

  it('21 & 22. Exports reports in CSV and PDF formats', async () => {
    const csvRes = await requestApp(
      'GET',
      '/api/admin/reports/revenue?preset=today&export=csv',
      null,
      { Authorization: `Bearer ${adminToken}` }
    );
    assert.equal(csvRes.statusCode, 200);
    assert.match(csvRes.headers['content-type'], /text\/csv/);
    assert.match(csvRes.rawText, /Total Rental Base Amount,850/);

    const pdfRes = await requestApp(
      'GET',
      '/api/admin/reports/revenue?preset=today&export=pdf',
      null,
      { Authorization: `Bearer ${adminToken}` }
    );
    assert.equal(pdfRes.statusCode, 200);
    assert.match(pdfRes.headers['content-type'], /application\/pdf/);
    assert.equal(pdfRes.rawBuffer.subarray(0, 4).toString('ascii'), '%PDF');
  });

  it('23 & 25. Enforces Admin authorization and preserves Steps 1-7 APIs', async () => {
    const custDenied = await requestApp('GET', '/api/admin/dashboard/overview', null, {
      Authorization: `Bearer ${customer1Token}`,
    });
    assert.equal(custDenied.statusCode, 403);

    const shopDenied = await requestApp('PATCH', '/api/admin/shop/location', { shopName: 'Hack' }, {
      Authorization: `Bearer ${shopkeeperToken}`,
    });
    assert.equal(shopDenied.statusCode, 403);

    prisma.$queryRaw = async () => [{ 1: 1 }];
    const [health, vehicles, bookings, complaints] = await Promise.all([
      requestApp('GET', '/api/health'),
      requestApp('GET', '/api/vehicles'),
      requestApp('GET', '/api/bookings/my', null, { Authorization: `Bearer ${customer1Token}` }),
      requestApp('GET', '/api/customer/complaints', null, { Authorization: `Bearer ${customer1Token}` }),
    ]);
    assert.equal(health.statusCode, 200);
    assert.equal(vehicles.statusCode, 200);
    assert.equal(bookings.statusCode, 200);
    assert.equal(complaints.statusCode, 200);
  });
});
