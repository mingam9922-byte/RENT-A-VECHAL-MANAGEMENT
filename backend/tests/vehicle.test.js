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

const app = require('../src/app');
const env = require('../src/config/environment');
const { prisma } = require('../src/config/database');
const { VEHICLE_UPLOAD_DIR } = require('../src/middleware/upload.middleware');

// Minimal valid 1x1 PNG and JPEG headers for magic-byte verification tests
const VALID_PNG_BUFFER = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);
const VALID_JPEG_BUFFER = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
]);
const FAKE_EXE_BUFFER = Buffer.from('MZ\x90\x00ThisIsAnExecutableNotAnImage');

/**
 * Executes an HTTP request against the Express app on an ephemeral port.
 */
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

/**
 * Builds a multipart/form-data payload buffer for file upload tests.
 */
function buildMultipartPayload(fields = {}, files = []) {
  const boundary = `----TestBoundary${Date.now()}${Math.random().toString(16).slice(2)}`;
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

/**
 * In-memory Prisma mock covering User, Vehicle, VehicleImage, and VehicleMaintenance.
 */
function createInMemoryVehicleStore() {
  let nextVehicleId = 1;
  let nextImageId = 1;
  let nextMaintenanceId = 1;

  const users = [
    {
      id: 1,
      fullName: 'Customer User',
      email: 'customer@example.com',
      phone: '+919000000011',
      role: 'CUSTOMER',
      isEmailVerified: true,
      isActive: true,
      createdAt: new Date(),
    },
    {
      id: 2,
      fullName: 'Shopkeeper User',
      email: 'shopkeeper@example.com',
      phone: '+919000000012',
      role: 'SHOPKEEPER',
      isEmailVerified: true,
      isActive: true,
      createdAt: new Date(),
    },
    {
      id: 3,
      fullName: 'Admin User',
      email: 'admin@example.com',
      phone: '+919000000013',
      role: 'ADMIN',
      isEmailVerified: true,
      isActive: true,
      createdAt: new Date(),
    },
  ];

  const vehicles = [];
  const vehicleImages = [];
  const vehicleMaintenances = [];

  function matchesCondition(value, cond) {
    if (cond && typeof cond === 'object' && !Array.isArray(cond) && !(cond instanceof Date)) {
      if ('contains' in cond) {
        return String(value || '').toLowerCase().includes(String(cond.contains).toLowerCase());
      }
      if ('gte' in cond && Number(value) < Number(cond.gte)) return false;
      if ('lte' in cond && Number(value) > Number(cond.lte)) return false;
      return true;
    }
    return value === cond;
  }

  function matchesWhere(record, where = {}) {
    if (!where) return true;
    return Object.entries(where).every(([key, cond]) => {
      if (cond === undefined) return true;
      if (key === 'OR') {
        return cond.some((subWhere) => matchesWhere(record, subWhere));
      }
      return matchesCondition(record[key], cond);
    });
  }

  function attachRelations(vehicle, include = {}) {
    const out = { ...vehicle };
    if (include.images) {
      out.images = vehicleImages
        .filter((img) => img.vehicleId === vehicle.id)
        .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary) || a.id - b.id);
    }
    if (include.maintenances) {
      out.maintenances = vehicleMaintenances
        .filter((m) => m.vehicleId === vehicle.id)
        .sort((a, b) => b.startDate - a.startDate || b.id - a.id);
    }
    if (include._count && include._count.select) {
      out._count = {};
      if (include._count.select.maintenances) {
        out._count.maintenances = vehicleMaintenances.filter((m) => m.vehicleId === vehicle.id).length;
      }
      if (include._count.select.images) {
        out._count.images = vehicleImages.filter((img) => img.vehicleId === vehicle.id).length;
      }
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
    async findUnique({ where, select, include }) {
      const v = vehicles.find((item) => matchesWhere(item, where));
      if (!v) return null;
      if (select) {
        const out = {};
        for (const [k, enabled] of Object.entries(select)) {
          if (enabled) out[k] = v[k];
        }
        return out;
      }
      return attachRelations(v, include);
    },
    async findFirst({ where, select, include }) {
      const v = vehicles.find((item) => matchesWhere(item, where));
      if (!v) return null;
      if (select) {
        const out = {};
        for (const [k, enabled] of Object.entries(select)) {
          if (enabled) out[k] = v[k];
        }
        return out;
      }
      return attachRelations(v, include);
    },
    async count({ where } = {}) {
      return vehicles.filter((v) => matchesWhere(v, where)).length;
    },
    async findMany({ where, skip = 0, take, orderBy, include } = {}) {
      let list = vehicles.filter((v) => matchesWhere(v, where));
      if (orderBy) {
        const [[field, dir]] = Object.entries(orderBy);
        list = [...list].sort((a, b) => {
          const av = field === 'rentalPrice' ? Number(a[field]) : new Date(a[field]).getTime();
          const bv = field === 'rentalPrice' ? Number(b[field]) : new Date(b[field]).getTime();
          return dir === 'asc' ? av - bv : bv - av;
        });
      }
      const sliced = take !== undefined ? list.slice(skip, skip + take) : list.slice(skip);
      return sliced.map((v) => attachRelations(v, include));
    },
    async create({ data }) {
      const now = new Date();
      const created = {
        id: nextVehicleId++,
        ...data,
        isDeleted: false,
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
      };
      vehicles.push(created);
      return { ...created };
    },
    async update({ where, data, include }) {
      const idx = vehicles.findIndex((v) => matchesWhere(v, where));
      if (idx === -1) throw new Error('Vehicle not found');
      vehicles[idx] = { ...vehicles[idx], ...data, updatedAt: new Date() };
      return attachRelations(vehicles[idx], include);
    },
    async delete({ where }) {
      const idx = vehicles.findIndex((v) => matchesWhere(v, where));
      if (idx === -1) throw new Error('Vehicle not found');
      const [removed] = vehicles.splice(idx, 1);
      return removed;
    },
  };

  const vehicleImageDelegate = {
    async createMany({ data }) {
      for (const row of data) {
        vehicleImages.push({
          id: nextImageId++,
          ...row,
          createdAt: new Date(),
        });
      }
      return { count: data.length };
    },
  };

  const vehicleMaintenanceDelegate = {
    async findFirst({ where, orderBy, select } = {}) {
      let list = vehicleMaintenances.filter((m) => matchesWhere(m, where));
      if (Array.isArray(orderBy) && orderBy.length > 0) {
        list = [...list].sort((a, b) => b.startDate - a.startDate || b.id - a.id);
      }
      const found = list[0];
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
    async findMany({ where, orderBy } = {}) {
      let list = vehicleMaintenances.filter((m) => matchesWhere(m, where));
      if (Array.isArray(orderBy) && orderBy.length > 0) {
        list = [...list].sort((a, b) => b.startDate - a.startDate || b.id - a.id);
      }
      return list.map((m) => ({ ...m }));
    },
    async create({ data }) {
      const now = new Date();
      const created = {
        id: nextMaintenanceId++,
        completionDate: null,
        ...data,
        createdAt: now,
        updatedAt: now,
      };
      vehicleMaintenances.push(created);
      return { ...created };
    },
    async update({ where, data }) {
      const idx = vehicleMaintenances.findIndex((m) => matchesWhere(m, where));
      if (idx === -1) throw new Error('Maintenance record not found');
      vehicleMaintenances[idx] = { ...vehicleMaintenances[idx], ...data, updatedAt: new Date() };
      return { ...vehicleMaintenances[idx] };
    },
  };

  return {
    vehicles,
    vehicleImages,
    vehicleMaintenances,
    userDelegate,
    vehicleDelegate,
    vehicleImageDelegate,
    vehicleMaintenanceDelegate,
  };
}

describe('Step 3 Vehicle Management Module', () => {
  const originalUser = prisma.user;
  const originalVehicle = prisma.vehicle;
  const originalVehicleImage = prisma.vehicleImage;
  const originalVehicleMaintenance = prisma.vehicleMaintenance;
  const originalTransaction = prisma.$transaction;
  const originalQueryRaw = prisma.$queryRaw;

  let store;
  let customerToken;
  let shopkeeperToken;
  let adminToken;
  let filesBeforeTest;

  const bikePayload = {
    vehicleName: 'Hero Splendor Plus',
    brand: 'Hero',
    model: 'Splendor Plus XTEC',
    registrationNumber: 'MH12AB1234',
    vehicleType: 'BIKE',
    fuelType: 'PETROL',
    engineCapacity: '97.2cc',
    manufacturingYear: 2024,
    color: 'Black',
    description: 'Fuel-efficient commuter bike for daily city rides.',
    rentalPrice: 450,
    rentalDuration: 'DAILY',
    securityDeposit: 1500,
  };

  const scooterPayload = {
    vehicleName: 'Honda Activa 6G',
    brand: 'Honda',
    model: 'Activa 6G DLX',
    registrationNumber: 'DL01CA4321',
    vehicleType: 'SCOOTER',
    fuelType: 'PETROL',
    engineCapacity: '109.51cc',
    manufacturingYear: 2024,
    color: 'Matte Grey',
    description: 'Smooth automatic scooter ideal for city errands.',
    rentalPrice: 400,
    rentalDuration: 'DAILY',
    securityDeposit: 1000,
  };

  beforeEach(() => {
    store = createInMemoryVehicleStore();
    prisma.user = store.userDelegate;
    prisma.vehicle = store.vehicleDelegate;
    prisma.vehicleImage = store.vehicleImageDelegate;
    prisma.vehicleMaintenance = store.vehicleMaintenanceDelegate;
    prisma.$transaction = async (fn) =>
      fn({
        vehicle: store.vehicleDelegate,
        vehicleImage: store.vehicleImageDelegate,
        vehicleMaintenance: store.vehicleMaintenanceDelegate,
      });

    customerToken = jwt.sign({ userId: 1, role: 'CUSTOMER' }, env.jwtSecret, { expiresIn: '1h' });
    shopkeeperToken = jwt.sign({ userId: 2, role: 'SHOPKEEPER' }, env.jwtSecret, { expiresIn: '1h' });
    adminToken = jwt.sign({ userId: 3, role: 'ADMIN' }, env.jwtSecret, { expiresIn: '1h' });

    fs.mkdirSync(VEHICLE_UPLOAD_DIR, { recursive: true });
    filesBeforeTest = new Set(fs.readdirSync(VEHICLE_UPLOAD_DIR));
  });

  afterEach(() => {
    prisma.user = originalUser;
    prisma.vehicle = originalVehicle;
    prisma.vehicleImage = originalVehicleImage;
    prisma.vehicleMaintenance = originalVehicleMaintenance;
    prisma.$transaction = originalTransaction;
    prisma.$queryRaw = originalQueryRaw;

    // Clean up any image files written during the test
    if (fs.existsSync(VEHICLE_UPLOAD_DIR)) {
      for (const file of fs.readdirSync(VEHICLE_UPLOAD_DIR)) {
        if (!filesBeforeTest.has(file)) {
          fs.unlinkSync(path.join(VEHICLE_UPLOAD_DIR, file));
        }
      }
    }
  });

  it('1 & 2. allows Shopkeeper to add a bike and a scooter', async () => {
    const bikeRes = await requestApp('POST', '/api/shopkeeper/vehicles', bikePayload, {
      Authorization: `Bearer ${shopkeeperToken}`,
    });
    assert.equal(bikeRes.statusCode, 201);
    assert.equal(bikeRes.data.data.vehicle.vehicleType, 'BIKE');
    assert.equal(bikeRes.data.data.vehicle.registrationNumber, 'MH12AB1234');

    const scooterRes = await requestApp('POST', '/api/shopkeeper/vehicles', scooterPayload, {
      Authorization: `Bearer ${shopkeeperToken}`,
    });
    assert.equal(scooterRes.statusCode, 201);
    assert.equal(scooterRes.data.data.vehicle.vehicleType, 'SCOOTER');
    assert.equal(scooterRes.data.data.vehicle.registrationNumber, 'DL01CA4321');
  });

  it('3. rejects duplicate registration number with 409', async () => {
    await requestApp('POST', '/api/shopkeeper/vehicles', bikePayload, {
      Authorization: `Bearer ${shopkeeperToken}`,
    });

    const dupRes = await requestApp(
      'POST',
      '/api/shopkeeper/vehicles',
      { ...scooterPayload, registrationNumber: 'mh-12 ab 1234' },
      { Authorization: `Bearer ${shopkeeperToken}` }
    );

    assert.equal(dupRes.statusCode, 409);
    assert.match(dupRes.data.message, /registration number/i);
  });

  it('4. rejects invalid rental price with 400', async () => {
    const res = await requestApp(
      'POST',
      '/api/shopkeeper/vehicles',
      { ...bikePayload, rentalPrice: -50 },
      { Authorization: `Bearer ${shopkeeperToken}` }
    );

    assert.equal(res.statusCode, 400);
    assert.equal(res.data.success, false);
  });

  it('5. allows Customer to view only AVAILABLE vehicles and blocks non-AVAILABLE filter', async () => {
    await requestApp('POST', '/api/shopkeeper/vehicles', bikePayload, {
      Authorization: `Bearer ${shopkeeperToken}`,
    });
    await requestApp(
      'POST',
      '/api/shopkeeper/vehicles',
      { ...scooterPayload, status: 'MAINTENANCE', maintenanceDescription: 'Brake service' },
      { Authorization: `Bearer ${shopkeeperToken}` }
    );

    const listRes = await requestApp('GET', '/api/vehicles', null, {
      Authorization: `Bearer ${customerToken}`,
    });
    assert.equal(listRes.statusCode, 200);
    assert.equal(listRes.data.data.vehicles.length, 1);
    assert.equal(listRes.data.data.vehicles[0].status, 'AVAILABLE');

    const forbiddenFilterRes = await requestApp('GET', '/api/vehicles?status=MAINTENANCE', null, {
      Authorization: `Bearer ${customerToken}`,
    });
    assert.equal(forbiddenFilterRes.statusCode, 403);
  });

  it('6 & 7. forbids Customer from adding or updating vehicles (403)', async () => {
    const createRes = await requestApp('POST', '/api/shopkeeper/vehicles', bikePayload, {
      Authorization: `Bearer ${customerToken}`,
    });
    assert.equal(createRes.statusCode, 403);

    const added = await requestApp('POST', '/api/shopkeeper/vehicles', bikePayload, {
      Authorization: `Bearer ${shopkeeperToken}`,
    });
    const vehicleId = added.data.data.vehicle.id;

    const updateRes = await requestApp(
      'PUT',
      `/api/shopkeeper/vehicles/${vehicleId}`,
      { rentalPrice: 500 },
      { Authorization: `Bearer ${customerToken}` }
    );
    assert.equal(updateRes.statusCode, 403);
  });

  it('8. allows Shopkeeper to update vehicle details', async () => {
    const created = await requestApp('POST', '/api/shopkeeper/vehicles', bikePayload, {
      Authorization: `Bearer ${shopkeeperToken}`,
    });
    const vehicleId = created.data.data.vehicle.id;

    const updateRes = await requestApp(
      'PUT',
      `/api/shopkeeper/vehicles/${vehicleId}`,
      { rentalPrice: 525, color: 'Matte Black' },
      { Authorization: `Bearer ${shopkeeperToken}` }
    );

    assert.equal(updateRes.statusCode, 200);
    assert.equal(updateRes.data.data.vehicle.rentalPrice, 525);
    assert.equal(updateRes.data.data.vehicle.color, 'Matte Black');
  });

  it('9. allows Admin to view all vehicles across all statuses', async () => {
    await requestApp('POST', '/api/shopkeeper/vehicles', bikePayload, {
      Authorization: `Bearer ${shopkeeperToken}`,
    });
    await requestApp(
      'POST',
      '/api/shopkeeper/vehicles',
      { ...scooterPayload, status: 'MAINTENANCE' },
      { Authorization: `Bearer ${shopkeeperToken}` }
    );

    const adminListRes = await requestApp('GET', '/api/admin/vehicles', null, {
      Authorization: `Bearer ${adminToken}`,
    });

    assert.equal(adminListRes.statusCode, 200);
    assert.equal(adminListRes.data.data.vehicles.length, 2);
  });

  it('10. updates vehicle status successfully', async () => {
    const created = await requestApp('POST', '/api/shopkeeper/vehicles', bikePayload, {
      Authorization: `Bearer ${shopkeeperToken}`,
    });
    const vehicleId = created.data.data.vehicle.id;

    const statusRes = await requestApp(
      'PATCH',
      `/api/shopkeeper/vehicles/${vehicleId}/status`,
      { status: 'INACTIVE' },
      { Authorization: `Bearer ${shopkeeperToken}` }
    );

    assert.equal(statusRes.statusCode, 200);
    assert.equal(statusRes.data.data.vehicle.status, 'INACTIVE');
  });

  it('11 & 12. starts and completes vehicle maintenance, preserving history and soft-deleting', async () => {
    const created = await requestApp('POST', '/api/shopkeeper/vehicles', bikePayload, {
      Authorization: `Bearer ${shopkeeperToken}`,
    });
    const vehicleId = created.data.data.vehicle.id;

    // Start maintenance
    const startRes = await requestApp(
      'PATCH',
      `/api/shopkeeper/vehicles/${vehicleId}/maintenance`,
      { action: 'START', description: 'Engine oil change and chain tightening' },
      { Authorization: `Bearer ${shopkeeperToken}` }
    );
    assert.equal(startRes.statusCode, 200);
    assert.equal(startRes.data.data.vehicle.status, 'MAINTENANCE');
    assert.equal(startRes.data.data.maintenance.status, 'IN_PROGRESS');

    // Customer cannot see vehicle while under maintenance
    const customerList = await requestApp('GET', '/api/vehicles');
    assert.equal(customerList.data.data.vehicles.length, 0);

    // Direct status change to AVAILABLE while maintenance is IN_PROGRESS is blocked
    const bypassRes = await requestApp(
      'PATCH',
      `/api/shopkeeper/vehicles/${vehicleId}/status`,
      { status: 'AVAILABLE' },
      { Authorization: `Bearer ${shopkeeperToken}` }
    );
    assert.equal(bypassRes.statusCode, 400);

    // Complete maintenance
    const completeRes = await requestApp(
      'PATCH',
      `/api/shopkeeper/vehicles/${vehicleId}/maintenance`,
      { action: 'COMPLETE', description: 'Road tested OK' },
      { Authorization: `Bearer ${shopkeeperToken}` }
    );
    assert.equal(completeRes.statusCode, 200);
    assert.equal(completeRes.data.data.vehicle.status, 'AVAILABLE');
    assert.equal(completeRes.data.data.maintenance.status, 'COMPLETED');
    assert.ok(completeRes.data.data.maintenance.completionDate);

    // Maintenance history preserved
    const historyRes = await requestApp(
      'GET',
      `/api/shopkeeper/vehicles/${vehicleId}/maintenance`,
      null,
      { Authorization: `Bearer ${shopkeeperToken}` }
    );
    assert.equal(historyRes.statusCode, 200);
    assert.equal(historyRes.data.data.history.length, 1);

    // Deleting vehicle with maintenance history performs soft deletion
    const deleteRes = await requestApp(
      'DELETE',
      `/api/shopkeeper/vehicles/${vehicleId}`,
      null,
      { Authorization: `Bearer ${adminToken}` }
    );
    assert.equal(deleteRes.statusCode, 200);
    assert.equal(deleteRes.data.data.deletionType, 'soft');
    assert.equal(store.vehicles[0].isDeleted, true);
  });

  it('13. rejects invalid/executable image upload (extension and magic bytes)', async () => {
    const created = await requestApp('POST', '/api/shopkeeper/vehicles', bikePayload, {
      Authorization: `Bearer ${shopkeeperToken}`,
    });
    const vehicleId = created.data.data.vehicle.id;

    // 13a. Disallowed executable extension
    const exeMultipart = buildMultipartPayload({}, [
      {
        fieldName: 'images',
        filename: 'malware.exe',
        contentType: 'application/x-msdownload',
        buffer: FAKE_EXE_BUFFER,
      },
    ]);
    const exeRes = await requestApp(
      'POST',
      `/api/shopkeeper/vehicles/${vehicleId}/images`,
      exeMultipart.buffer,
      {
        Authorization: `Bearer ${shopkeeperToken}`,
        'Content-Type': exeMultipart.contentType,
      }
    );
    assert.equal(exeRes.statusCode, 400);

    // 13b. Spoofed .jpg extension with non-image content (magic-byte check)
    const spoofMultipart = buildMultipartPayload({}, [
      {
        fieldName: 'images',
        filename: 'spoofed.jpg',
        contentType: 'image/jpeg',
        buffer: FAKE_EXE_BUFFER,
      },
    ]);
    const spoofRes = await requestApp(
      'POST',
      `/api/shopkeeper/vehicles/${vehicleId}/images`,
      spoofMultipart.buffer,
      {
        Authorization: `Bearer ${shopkeeperToken}`,
        'Content-Type': spoofMultipart.contentType,
      }
    );
    assert.equal(spoofRes.statusCode, 400);
    assert.equal(store.vehicleImages.length, 0);
  });

  it('14. uploads multiple valid vehicle images and saves references in MySQL', async () => {
    const created = await requestApp('POST', '/api/shopkeeper/vehicles', bikePayload, {
      Authorization: `Bearer ${shopkeeperToken}`,
    });
    const vehicleId = created.data.data.vehicle.id;

    const multipart = buildMultipartPayload({}, [
      {
        fieldName: 'images',
        filename: 'front.png',
        contentType: 'image/png',
        buffer: VALID_PNG_BUFFER,
      },
      {
        fieldName: 'images',
        filename: 'side.jpg',
        contentType: 'image/jpeg',
        buffer: VALID_JPEG_BUFFER,
      },
    ]);

    const uploadRes = await requestApp(
      'POST',
      `/api/shopkeeper/vehicles/${vehicleId}/images`,
      multipart.buffer,
      {
        Authorization: `Bearer ${shopkeeperToken}`,
        'Content-Type': multipart.contentType,
      }
    );

    assert.equal(uploadRes.statusCode, 200);
    assert.equal(uploadRes.data.data.vehicle.images.length, 2);
    assert.ok(uploadRes.data.data.vehicle.image.startsWith('/uploads/vehicles/'));
  });

  it('15. supports pagination, search, type/fuel/price filters, and rentalPrice sorting', async () => {
    const vehiclesToCreate = [
      { ...bikePayload, vehicleName: 'Royal Enfield Classic 350', brand: 'Royal Enfield', model: 'Classic 350', registrationNumber: 'KA01AA1111', rentalPrice: 1200 },
      { ...scooterPayload, vehicleName: 'TVS Jupiter', brand: 'TVS', model: 'Jupiter ZX', registrationNumber: 'KA01AA2222', rentalPrice: 380 },
      { ...scooterPayload, vehicleName: 'Ola S1 Pro', brand: 'Ola', model: 'S1 Pro', registrationNumber: 'KA01AA3333', fuelType: 'ELECTRIC', rentalPrice: 420 },
      { ...bikePayload, vehicleName: 'Bajaj Pulsar 150', brand: 'Bajaj', model: 'Pulsar 150', registrationNumber: 'KA01AA4444', rentalPrice: 600 },
    ];

    for (const v of vehiclesToCreate) {
      await requestApp('POST', '/api/shopkeeper/vehicles', v, {
        Authorization: `Bearer ${shopkeeperToken}`,
      });
    }

    // Filter scooters with price 350..450 sorted by rentalPrice asc
    const filterRes = await requestApp(
      'GET',
      '/api/vehicles?vehicleType=SCOOTER&minPrice=350&maxPrice=450&sortBy=rentalPrice&sortOrder=asc'
    );
    assert.equal(filterRes.statusCode, 200);
    assert.equal(filterRes.data.data.vehicles.length, 2);
    assert.equal(filterRes.data.data.vehicles[0].rentalPrice, 380);
    assert.equal(filterRes.data.data.vehicles[1].rentalPrice, 420);

    // Search by brand/model + pagination
    const searchRes = await requestApp('GET', '/api/vehicles?search=Royal&page=1&limit=1');
    assert.equal(searchRes.statusCode, 200);
    assert.equal(searchRes.data.data.vehicles.length, 1);
    assert.equal(searchRes.data.data.pagination.total, 1);

    // Page 2 with limit 2 across all 4 vehicles
    const pageRes = await requestApp('GET', '/api/vehicles?page=2&limit=2&sortBy=rentalPrice&sortOrder=asc');
    assert.equal(pageRes.statusCode, 200);
    assert.equal(pageRes.data.data.vehicles.length, 2);
    assert.equal(pageRes.data.data.pagination.totalPages, 2);
  });

  it('16. preserves existing Step 1 health check and Step 2 auth profile routes', async () => {
    prisma.$queryRaw = async () => [{ 1: 1 }];

    const healthRes = await requestApp('GET', '/api/health');
    assert.equal(healthRes.statusCode, 200);
    assert.equal(healthRes.data.database, 'connected');

    const customerProfileRes = await requestApp('GET', '/api/customer/profile', null, {
      Authorization: `Bearer ${customerToken}`,
    });
    assert.equal(customerProfileRes.statusCode, 200);
    assert.equal(customerProfileRes.data.data.user.role, 'CUSTOMER');

    const adminProfileRes = await requestApp('GET', '/api/admin/profile', null, {
      Authorization: `Bearer ${adminToken}`,
    });
    assert.equal(adminProfileRes.statusCode, 200);
    assert.equal(adminProfileRes.data.data.user.role, 'ADMIN');
  });
});
