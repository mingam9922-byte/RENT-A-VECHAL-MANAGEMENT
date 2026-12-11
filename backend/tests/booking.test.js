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
const { expirePendingBookings } = require('../src/jobs/expire-pending-bookings');

/**
 * Executes an HTTP request against the Express app on an ephemeral port.
 */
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

/**
 * Generates future ISO timestamps in Asia/Kolkata (+05:30) relative to now.
 */
function futureIsoIST(hoursFromNow) {
  const targetMs = Date.now() + hoursFromNow * 60 * 60 * 1000;
  // Format in +05:30
  const istDate = new Date(targetMs + 5.5 * 60 * 60 * 1000);
  return `${istDate.toISOString().slice(0, 19)}+05:30`;
}

/**
 * In-memory Prisma mock matching MySQL comparison semantics for Step 4 tests.
 */
function createInMemoryBookingStore() {
  let nextBookingId = 1;
  let nextExtensionId = 1;

  const users = [
    {
      id: 1,
      fullName: 'Customer One',
      email: 'cust1@example.com',
      phone: '+919000000101',
      role: 'CUSTOMER',
      isEmailVerified: true,
      isActive: true,
      createdAt: new Date(),
    },
    {
      id: 2,
      fullName: 'Customer Two',
      email: 'cust2@example.com',
      phone: '+919000000102',
      role: 'CUSTOMER',
      isEmailVerified: true,
      isActive: true,
      createdAt: new Date(),
    },
    {
      id: 3,
      fullName: 'Shopkeeper One',
      email: 'shop@example.com',
      phone: '+919000000103',
      role: 'SHOPKEEPER',
      isEmailVerified: true,
      isActive: true,
      createdAt: new Date(),
    },
    {
      id: 4,
      fullName: 'Admin One',
      email: 'admin@example.com',
      phone: '+919000000104',
      role: 'ADMIN',
      isEmailVerified: true,
      isActive: true,
      createdAt: new Date(),
    },
  ];

  const vehicles = [
    {
      id: 1,
      vehicleName: 'Honda Activa 6G #1',
      brand: 'Honda',
      model: 'Activa 6G',
      registrationNumber: 'MH12AB1001',
      vehicleType: 'SCOOTER',
      fuelType: 'PETROL',
      rentalPrice: 100,
      rentalDuration: 'HOURLY',
      securityDeposit: 1000,
      image: null,
      status: 'AVAILABLE',
      isDeleted: false,
    },
    {
      id: 2,
      vehicleName: 'Honda Activa 6G #2',
      brand: 'Honda',
      model: 'Activa 6G',
      registrationNumber: 'MH12AB1002',
      vehicleType: 'SCOOTER',
      fuelType: 'PETROL',
      rentalPrice: 100,
      rentalDuration: 'HOURLY',
      securityDeposit: 1000,
      image: null,
      status: 'AVAILABLE',
      isDeleted: false,
    },
    {
      id: 3,
      vehicleName: 'Bajaj Pulsar 150',
      brand: 'Bajaj',
      model: 'Pulsar 150',
      registrationNumber: 'MH12AB1003',
      vehicleType: 'BIKE',
      fuelType: 'PETROL',
      rentalPrice: 150,
      rentalDuration: 'HOURLY',
      securityDeposit: 1500,
      image: null,
      status: 'RENTED',
      isDeleted: false,
    },
    {
      id: 4,
      vehicleName: 'TVS Apache RTR',
      brand: 'TVS',
      model: 'Apache RTR 160',
      registrationNumber: 'MH12AB1004',
      vehicleType: 'BIKE',
      fuelType: 'PETROL',
      rentalPrice: 180,
      rentalDuration: 'HOURLY',
      securityDeposit: 2000,
      image: null,
      status: 'MAINTENANCE',
      isDeleted: false,
    },
    {
      id: 5,
      vehicleName: 'Hero Splendor Plus',
      brand: 'Hero',
      model: 'Splendor Plus',
      registrationNumber: 'MH12AB1005',
      vehicleType: 'BIKE',
      fuelType: 'PETROL',
      rentalPrice: 90,
      rentalDuration: 'HOURLY',
      securityDeposit: 1000,
      image: null,
      status: 'INACTIVE',
      isDeleted: false,
    },
  ];

  const vehicleMaintenances = [
    {
      id: 1,
      vehicleId: 4,
      description: 'Clutch plate replacement',
      startDate: new Date(Date.now() - 3600 * 1000),
      completionDate: null,
      status: 'IN_PROGRESS',
    },
  ];

  const bookings = [];
  const bookingExtensions = [];

  function toComparable(v) {
    if (v instanceof Date) return v.getTime();
    return v;
  }

  function matchesCondition(value, cond) {
    if (cond && typeof cond === 'object' && !Array.isArray(cond) && !(cond instanceof Date)) {
      if ('in' in cond) {
        return cond.in.includes(value);
      }
      if ('not' in cond) {
        return value !== cond.not;
      }
      if ('contains' in cond) {
        return String(value || '').toLowerCase().includes(String(cond.contains).toLowerCase());
      }
      if ('lt' in cond) {
        if (value === null || value === undefined) return false;
        if (!(toComparable(value) < toComparable(cond.lt))) return false;
      }
      if ('lte' in cond) {
        if (value === null || value === undefined) return false;
        if (!(toComparable(value) <= toComparable(cond.lte))) return false;
      }
      if ('gt' in cond) {
        if (value === null || value === undefined) return false;
        if (!(toComparable(value) > toComparable(cond.gt))) return false;
      }
      if ('gte' in cond) {
        if (value === null || value === undefined) return false;
        if (!(toComparable(value) >= toComparable(cond.gte))) return false;
      }
      return true;
    }
    return value === cond;
  }

  function matchesWhere(record, where = {}) {
    if (!where) return true;
    return Object.entries(where).every(([key, cond]) => {
      if (cond === undefined) return true;
      if (key === 'OR') {
        return cond.some((clause) => matchesWhere(record, clause));
      }
      if (key === 'AND') {
        return cond.every((clause) => matchesWhere(record, clause));
      }
      return matchesCondition(record[key], cond);
    });
  }

  function attachBookingRelations(booking, include = {}) {
    if (!booking) return null;
    const out = { ...booking };
    if (include.vehicle) {
      const v = vehicles.find((item) => item.id === booking.vehicleId);
      out.vehicle = v ? { ...v } : null;
    }
    if (include.customer) {
      const u = users.find((item) => item.id === booking.customerId);
      out.customer = u ? { ...u } : null;
    }
    if (include.extensions) {
      out.extensions = bookingExtensions
        .filter((e) => e.bookingId === booking.id)
        .map((e) => ({ ...e }))
        .sort((a, b) => b.createdAt - a.createdAt);
    }
    return out;
  }

  const userDelegate = {
    async findUnique({ where, select }) {
      const user = users.find((u) => matchesWhere(u, where));
      if (!user) return null;
      if (!select) return { ...user };
      const out = {};
      for (const [k, v] of Object.entries(select)) {
        if (v) out[k] = user[k];
      }
      return out;
    },
  };

  const vehicleDelegate = {
    async findFirst({ where, select } = {}) {
      const v = vehicles.find((item) => matchesWhere(item, where));
      if (!v) return null;
      if (select) {
        const out = {};
        for (const [k, enabled] of Object.entries(select)) {
          if (enabled) out[k] = v[k];
        }
        return out;
      }
      return { ...v };
    },
  };

  const vehicleMaintenanceDelegate = {
    async findFirst({ where } = {}) {
      const found = vehicleMaintenances.find((m) => matchesWhere(m, where));
      return found ? { ...found } : null;
    },
  };

  const bookingDelegate = {
    async findFirst({ where, select } = {}) {
      const found = bookings.find((b) => matchesWhere(b, where));
      if (!found) return null;
      if (select) {
        const out = {};
        for (const [k, enabled] of Object.entries(select)) {
          if (enabled) out[k] = found[k];
        }
        return out;
      }
      return { ...found };
    },
    async findUnique({ where, select, include } = {}) {
      const found = bookings.find((b) => matchesWhere(b, where));
      if (!found) return null;
      if (select) {
        const out = {};
        for (const [k, enabled] of Object.entries(select)) {
          if (enabled) out[k] = found[k];
        }
        return out;
      }
      return attachBookingRelations(found, include);
    },
    async count({ where } = {}) {
      return bookings.filter((b) => matchesWhere(b, where)).length;
    },
    async findMany({ where, skip = 0, take, orderBy, include } = {}) {
      let list = bookings.filter((b) => matchesWhere(b, where));
      if (orderBy && orderBy.createdAt) {
        list = [...list].sort((a, b) =>
          orderBy.createdAt === 'asc'
            ? a.createdAt - b.createdAt || a.id - b.id
            : b.createdAt - a.createdAt || b.id - a.id
        );
      }
      const sliced = take !== undefined ? list.slice(skip, skip + take) : list.slice(skip);
      return sliced.map((b) => attachBookingRelations(b, include));
    },
    async create(input = {}) {
      const data = input && input.data ? input.data : input;
      const include = input ? input.include : undefined;
      const now = new Date();
      const created = {
        id: nextBookingId++,
        actualPickupDateTime: null,
        actualReturnDateTime: null,
        cancelledAt: null,
        cancellationReason: null,
        ...data,
        createdAt: now,
        updatedAt: now,
      };
      bookings.push(created);
      return attachBookingRelations(created, include);
    },
    async update({ where, data, include }) {
      const idx = bookings.findIndex((b) => matchesWhere(b, where));
      if (idx === -1) throw new Error('Booking not found');
      bookings[idx] = { ...bookings[idx], ...data, updatedAt: new Date() };
      return attachBookingRelations(bookings[idx], include);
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

  const bookingExtensionDelegate = {
    async create({ data }) {
      const now = new Date();
      const created = {
        id: nextExtensionId++,
        ...data,
        createdAt: now,
        updatedAt: now,
      };
      bookingExtensions.push(created);
      return { ...created };
    },
  };

  return {
    vehicles,
    bookings,
    bookingExtensions,
    userDelegate,
    vehicleDelegate,
    vehicleMaintenanceDelegate,
    bookingDelegate,
    bookingExtensionDelegate,
  };
}

describe('Step 4 Booking & Availability Management', () => {
  const originalUser = prisma.user;
  const originalVehicle = prisma.vehicle;
  const originalVehicleMaintenance = prisma.vehicleMaintenance;
  const originalBooking = prisma.booking;
  const originalBookingExtension = prisma.bookingExtension;
  const originalTransaction = prisma.$transaction;

  let store;
  let customer1Token;
  let customer2Token;
  let shopkeeperToken;
  let adminToken;

  beforeEach(() => {
    store = createInMemoryBookingStore();

    prisma.user = store.userDelegate;
    prisma.vehicle = store.vehicleDelegate;
    prisma.vehicleMaintenance = store.vehicleMaintenanceDelegate;
    prisma.booking = store.bookingDelegate;
    prisma.bookingExtension = store.bookingExtensionDelegate;
    prisma.$transaction = async (fn) =>
      fn({
        vehicle: store.vehicleDelegate,
        vehicleMaintenance: store.vehicleMaintenanceDelegate,
        booking: store.bookingDelegate,
        bookingExtension: store.bookingExtensionDelegate,
        $queryRaw: async () => [],
      });

    customer1Token = jwt.sign({ userId: 1, role: 'CUSTOMER' }, env.jwtSecret, { expiresIn: '1h' });
    customer2Token = jwt.sign({ userId: 2, role: 'CUSTOMER' }, env.jwtSecret, { expiresIn: '1h' });
    shopkeeperToken = jwt.sign({ userId: 3, role: 'SHOPKEEPER' }, env.jwtSecret, { expiresIn: '1h' });
    adminToken = jwt.sign({ userId: 4, role: 'ADMIN' }, env.jwtSecret, { expiresIn: '1h' });
  });

  afterEach(() => {
    prisma.user = originalUser;
    prisma.vehicle = originalVehicle;
    prisma.vehicleMaintenance = originalVehicleMaintenance;
    prisma.booking = originalBooking;
    prisma.bookingExtension = originalBookingExtension;
    prisma.$transaction = originalTransaction;
  });

  it('1. Customer creates a booking with PENDING_PAYMENT status and price snapshot', async () => {
    const res = await requestApp(
      'POST',
      '/api/bookings',
      {
        vehicleId: 1,
        pickupDateTime: futureIsoIST(2),
        returnDateTime: futureIsoIST(5),
      },
      { Authorization: `Bearer ${customer1Token}` }
    );

    assert.equal(res.statusCode, 201);
    assert.equal(res.data.success, true);
    assert.equal(res.data.data.booking.bookingStatus, 'PENDING_PAYMENT');
    assert.equal(res.data.data.booking.paymentStatus, 'UNPAID');
    assert.equal(res.data.data.booking.rentalPriceSnapshot, 100);
    assert.equal(res.data.data.booking.durationUnits, 3);
    assert.equal(res.data.data.booking.estimatedRentalAmount, 300);
    assert.ok(res.data.data.booking.bookingNumber.startsWith('BK-'));

    // Changing vehicle rentalPrice later does not alter existing booking snapshot
    store.vehicles[0].rentalPrice = 250;
    const detailRes = await requestApp(
      'GET',
      `/api/bookings/${res.data.data.booking.id}`,
      null,
      { Authorization: `Bearer ${customer1Token}` }
    );
    assert.equal(detailRes.data.data.booking.rentalPriceSnapshot, 100);
  });

  it('2, 3, 4. Rejects booking for unavailable (RENTED), MAINTENANCE, and INACTIVE vehicles', async () => {
    const rentedRes = await requestApp(
      'POST',
      '/api/bookings',
      { vehicleId: 3, pickupDateTime: futureIsoIST(2), returnDateTime: futureIsoIST(4) },
      { Authorization: `Bearer ${customer1Token}` }
    );
    assert.equal(rentedRes.statusCode, 400);

    const maintRes = await requestApp(
      'POST',
      '/api/bookings',
      { vehicleId: 4, pickupDateTime: futureIsoIST(2), returnDateTime: futureIsoIST(4) },
      { Authorization: `Bearer ${customer1Token}` }
    );
    assert.equal(maintRes.statusCode, 400);
    assert.match(maintRes.data.message, /maintenance/i);

    const inactiveRes = await requestApp(
      'POST',
      '/api/bookings',
      { vehicleId: 5, pickupDateTime: futureIsoIST(2), returnDateTime: futureIsoIST(4) },
      { Authorization: `Bearer ${customer1Token}` }
    );
    assert.equal(inactiveRes.statusCode, 400);
    assert.match(inactiveRes.data.message, /inactive/i);
  });

  it('5 & 6. Rejects past pickup date and return time earlier than pickup time', async () => {
    const pastRes = await requestApp(
      'POST',
      '/api/bookings',
      { vehicleId: 1, pickupDateTime: futureIsoIST(-2), returnDateTime: futureIsoIST(2) },
      { Authorization: `Bearer ${customer1Token}` }
    );
    assert.equal(pastRes.statusCode, 400);

    const invalidRangeRes = await requestApp(
      'POST',
      '/api/bookings',
      { vehicleId: 1, pickupDateTime: futureIsoIST(5), returnDateTime: futureIsoIST(3) },
      { Authorization: `Bearer ${customer1Token}` }
    );
    assert.equal(invalidRangeRes.statusCode, 400);
  });

  it('7. Blocks overlapping bookings on the same vehicle with 409 and reports unavailable', async () => {
    const first = await requestApp(
      'POST',
      '/api/bookings',
      { vehicleId: 1, pickupDateTime: futureIsoIST(10), returnDateTime: futureIsoIST(14) },
      { Authorization: `Bearer ${customer1Token}` }
    );
    assert.equal(first.statusCode, 201);

    const availRes = await requestApp(
      'GET',
      `/api/vehicles/1/availability?pickupDateTime=${encodeURIComponent(futureIsoIST(12))}&returnDateTime=${encodeURIComponent(futureIsoIST(16))}`
    );
    assert.equal(availRes.statusCode, 200);
    assert.equal(availRes.data.available, false);

    const overlap = await requestApp(
      'POST',
      '/api/bookings',
      { vehicleId: 1, pickupDateTime: futureIsoIST(12), returnDateTime: futureIsoIST(16) },
      { Authorization: `Bearer ${customer2Token}` }
    );
    assert.equal(overlap.statusCode, 409);
  });

  it('8. Allows non-overlapping bookings on the same vehicle', async () => {
    const first = await requestApp(
      'POST',
      '/api/bookings',
      { vehicleId: 1, pickupDateTime: futureIsoIST(10), returnDateTime: futureIsoIST(14) },
      { Authorization: `Bearer ${customer1Token}` }
    );
    assert.equal(first.statusCode, 201);

    const second = await requestApp(
      'POST',
      '/api/bookings',
      { vehicleId: 1, pickupDateTime: futureIsoIST(14), returnDateTime: futureIsoIST(18) },
      { Authorization: `Bearer ${customer2Token}` }
    );
    assert.equal(second.statusCode, 201);
  });

  it('9. Allows two different physical vehicles of the same model to be booked simultaneously', async () => {
    const pickup = futureIsoIST(10);
    const ret = futureIsoIST(14);

    const [res1, res2] = await Promise.all([
      requestApp(
        'POST',
        '/api/bookings',
        { vehicleId: 1, pickupDateTime: pickup, returnDateTime: ret },
        { Authorization: `Bearer ${customer1Token}` }
      ),
      requestApp(
        'POST',
        '/api/bookings',
        { vehicleId: 2, pickupDateTime: pickup, returnDateTime: ret },
        { Authorization: `Bearer ${customer2Token}` }
      ),
    ]);

    assert.equal(res1.statusCode, 201);
    assert.equal(res2.statusCode, 201);
  });

  it('10. Prevents concurrent double-booking for the same physical vehicle', async () => {
    const pickup = futureIsoIST(20);
    const ret = futureIsoIST(24);

    const [res1, res2] = await Promise.all([
      requestApp(
        'POST',
        '/api/bookings',
        { vehicleId: 1, pickupDateTime: pickup, returnDateTime: ret },
        { Authorization: `Bearer ${customer1Token}` }
      ),
      requestApp(
        'POST',
        '/api/bookings',
        { vehicleId: 1, pickupDateTime: pickup, returnDateTime: ret },
        { Authorization: `Bearer ${customer2Token}` }
      ),
    ]);

    const statuses = [res1.statusCode, res2.statusCode].sort();
    assert.deepEqual(statuses, [201, 409]);
    assert.equal(store.bookings.length, 1);
  });

  it('11 & 12. Expires unpaid temporary reservations while never expiring paid/confirmed bookings', async () => {
    const unpaidRes = await requestApp(
      'POST',
      '/api/bookings',
      { vehicleId: 1, pickupDateTime: futureIsoIST(10), returnDateTime: futureIsoIST(14) },
      { Authorization: `Bearer ${customer1Token}` }
    );
    const confirmedRes = await requestApp(
      'POST',
      '/api/bookings',
      { vehicleId: 2, pickupDateTime: futureIsoIST(10), returnDateTime: futureIsoIST(14) },
      { Authorization: `Bearer ${customer2Token}` }
    );

    // Simulate expired reservation timestamp on booking 1, and paid+confirmed on booking 2
    store.bookings[0].reservationExpiresAt = new Date(Date.now() - 1000);
    store.bookings[1].bookingStatus = 'CONFIRMED';
    store.bookings[1].paymentStatus = 'PAID';
    store.bookings[1].reservationExpiresAt = new Date(Date.now() - 1000);

    const jobResult = await expirePendingBookings(new Date());
    assert.equal(jobResult.expiredBookingsCount, 1);
    assert.equal(store.bookings[0].bookingStatus, 'EXPIRED');
    assert.equal(store.bookings[1].bookingStatus, 'CONFIRMED');

    // Released slot on Vehicle 1 can now be booked again
    const rebookRes = await requestApp(
      'POST',
      '/api/bookings',
      { vehicleId: 1, pickupDateTime: futureIsoIST(10), returnDateTime: futureIsoIST(14) },
      { Authorization: `Bearer ${customer2Token}` }
    );
    assert.equal(rebookRes.statusCode, 201);
    assert.equal(unpaidRes.data.data.booking.id !== rebookRes.data.data.booking.id, true);
    assert.ok(confirmedRes.data.data.booking.id);
  });

  it('13 & 14. Customer views own booking history and cannot view another customer booking', async () => {
    const created = await requestApp(
      'POST',
      '/api/bookings',
      { vehicleId: 1, pickupDateTime: futureIsoIST(6), returnDateTime: futureIsoIST(8) },
      { Authorization: `Bearer ${customer1Token}` }
    );

    const historyRes = await requestApp(
      'GET',
      '/api/bookings/my?category=UPCOMING&page=1&limit=10',
      null,
      { Authorization: `Bearer ${customer1Token}` }
    );
    assert.equal(historyRes.statusCode, 200);
    assert.equal(historyRes.data.data.bookings.length, 1);

    const forbiddenRes = await requestApp(
      'GET',
      `/api/bookings/${created.data.data.booking.id}`,
      null,
      { Authorization: `Bearer ${customer2Token}` }
    );
    assert.equal(forbiddenRes.statusCode, 403);
  });

  it('15 & 16. Customer cancels eligible booking and cannot cancel a completed booking', async () => {
    const b1 = await requestApp(
      'POST',
      '/api/bookings',
      { vehicleId: 1, pickupDateTime: futureIsoIST(6), returnDateTime: futureIsoIST(8) },
      { Authorization: `Bearer ${customer1Token}` }
    );

    const cancelRes = await requestApp(
      'POST',
      `/api/bookings/${b1.data.data.booking.id}/cancel`,
      { reason: 'Change of travel plans' },
      { Authorization: `Bearer ${customer1Token}` }
    );
    assert.equal(cancelRes.statusCode, 200);
    assert.equal(cancelRes.data.data.booking.bookingStatus, 'CANCELLED');

    // Re-booking released slot works
    const rebook = await requestApp(
      'POST',
      '/api/bookings',
      { vehicleId: 1, pickupDateTime: futureIsoIST(6), returnDateTime: futureIsoIST(8) },
      { Authorization: `Bearer ${customer2Token}` }
    );
    assert.equal(rebook.statusCode, 201);

    // Completed booking cannot be cancelled
    store.bookings[1].bookingStatus = 'COMPLETED';
    const completedCancel = await requestApp(
      'POST',
      `/api/bookings/${rebook.data.data.booking.id}/cancel`,
      {},
      { Authorization: `Bearer ${customer2Token}` }
    );
    assert.equal(completedCancel.statusCode, 400);
  });

  it('17 & 18. Allows extension when vehicle is free and blocks extension when another booking conflicts', async () => {
    const activeBooking = await store.bookingDelegate.create({
      bookingNumber: 'BK-20261210-ACT001',
      customerId: 1,
      vehicleId: 1,
      pickupDateTime: new Date(Date.now() - 2 * 3600 * 1000),
      returnDateTime: new Date(Date.now() + 4 * 3600 * 1000),
      rentalPriceSnapshot: 100,
      rentalDuration: 'HOURLY',
      bookingStatus: 'ACTIVE',
      paymentStatus: 'PAID',
      reservationExpiresAt: null,
    });

    // Free extension from +4h to +6h succeeds and leaves booking.returnDateTime unchanged until payment
    const freeExtendRes = await requestApp(
      'POST',
      `/api/bookings/${activeBooking.id}/extend`,
      { requestedReturnDateTime: futureIsoIST(6) },
      { Authorization: `Bearer ${customer1Token}` }
    );
    assert.equal(freeExtendRes.statusCode, 201);
    assert.equal(freeExtendRes.data.available, true);
    assert.equal(freeExtendRes.data.data.extension.status, 'PENDING_PAYMENT');
    assert.equal(
      new Date(store.bookings[0].returnDateTime).getTime(),
      new Date(activeBooking.returnDateTime).getTime()
    );

    // Another customer books from +8h to +12h
    await store.bookingDelegate.create({
      bookingNumber: 'BK-20261210-CON002',
      customerId: 2,
      vehicleId: 1,
      pickupDateTime: new Date(Date.now() + 8 * 3600 * 1000),
      returnDateTime: new Date(Date.now() + 12 * 3600 * 1000),
      rentalPriceSnapshot: 100,
      rentalDuration: 'HOURLY',
      bookingStatus: 'CONFIRMED',
      paymentStatus: 'PAID',
      reservationExpiresAt: null,
    });

    // Extension beyond +8h (to +10h) is blocked with 409
    const blockedExtendRes = await requestApp(
      'POST',
      `/api/bookings/${activeBooking.id}/extend`,
      { requestedReturnDateTime: futureIsoIST(10) },
      { Authorization: `Bearer ${customer1Token}` }
    );
    assert.equal(blockedExtendRes.statusCode, 409);
  });

  it('19 & 20. Shopkeeper and Admin view bookings with filters and search', async () => {
    const b1 = await requestApp(
      'POST',
      '/api/bookings',
      { vehicleId: 1, pickupDateTime: futureIsoIST(10), returnDateTime: futureIsoIST(12) },
      { Authorization: `Bearer ${customer1Token}` }
    );
    await requestApp(
      'POST',
      '/api/bookings',
      { vehicleId: 2, pickupDateTime: futureIsoIST(10), returnDateTime: futureIsoIST(12) },
      { Authorization: `Bearer ${customer2Token}` }
    );

    const shopRes = await requestApp(
      'GET',
      '/api/shopkeeper/bookings?vehicleId=1&bookingStatus=PENDING_PAYMENT',
      null,
      { Authorization: `Bearer ${shopkeeperToken}` }
    );
    assert.equal(shopRes.statusCode, 200);
    assert.equal(shopRes.data.data.bookings.length, 1);

    const bookingNo = b1.data.data.booking.bookingNumber;
    const adminRes = await requestApp(
      'GET',
      `/api/admin/bookings?search=${encodeURIComponent(bookingNo)}`,
      null,
      { Authorization: `Bearer ${adminToken}` }
    );
    assert.equal(adminRes.statusCode, 200);
    assert.equal(adminRes.data.data.bookings.length, 1);
    assert.equal(adminRes.data.data.bookings[0].bookingNumber, bookingNo);

    // Customer cannot access shopkeeper or admin booking lists
    const customerBlocked = await requestApp(
      'GET',
      '/api/shopkeeper/bookings',
      null,
      { Authorization: `Bearer ${customer1Token}` }
    );
    assert.equal(customerBlocked.statusCode, 403);
  });
});
