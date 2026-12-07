const { describe, it, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

// Ensure safe test env defaults before loading application modules
process.env.NODE_ENV = process.env.NODE_ENV || 'test';
process.env.DATABASE_URL =
  process.env.DATABASE_URL || 'mysql://root:test_password@localhost:3306/rent_vehicle_db';
process.env.JWT_SECRET =
  process.env.JWT_SECRET || 'test_jwt_secret_for_automated_suite_32chars';

const app = require('../src/app');
const { prisma } = require('../src/config/database');
const { sanitizeSensitiveText } = require('../src/utils/sanitize');

/**
 * Starts the Express app on an ephemeral port and executes an HTTP request.
 *
 * @param {string} method
 * @param {string} path
 * @param {string|null} [body]
 * @param {Record<string, string>} [headers]
 * @returns {Promise<{statusCode: number, data: any}>}
 */
async function requestApp(method, path, body = null, headers = {}) {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

  try {
    const { port } = server.address();
    return await new Promise((resolve, reject) => {
      const req = http.request(
        {
          hostname: '127.0.0.1',
          port,
          path,
          method,
          headers,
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
      if (body !== null) {
        req.write(body);
      }
      req.end();
    });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

describe('Step 1 Backend Setup & Health API', () => {
  const originalQueryRaw = prisma.$queryRaw;

  afterEach(() => {
    prisma.$queryRaw = originalQueryRaw;
  });

  it('redacts database credentials from sensitive error text', () => {
    const raw = 'Error connecting to mysql://root:supersecret123@localhost:3306/rent_vehicle_db';
    const sanitized = sanitizeSensitiveText(raw);

    assert.equal(sanitized.includes('supersecret123'), false);
    assert.equal(sanitized.includes('[REDACTED]'), true);
  });

  it('GET /api/health returns 200 and connected status when MySQL query succeeds', async () => {
    prisma.$queryRaw = async () => [{ 1: 1 }];

    const res = await requestApp('GET', '/api/health');

    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.data, {
      success: true,
      message: 'Rent a Vehicle Management System Backend is running',
      database: 'connected',
    });
  });

  it('GET /api/health returns 503 and disconnected status when MySQL query fails', async () => {
    prisma.$queryRaw = async () => {
      throw new Error('Can not connect to mysql://root:secret@localhost:3306/rent_vehicle_db');
    };

    const res = await requestApp('GET', '/api/health');

    assert.equal(res.statusCode, 503);
    assert.equal(res.data.success, false);
    assert.equal(res.data.database, 'disconnected');
    assert.equal(JSON.stringify(res.data).includes('secret'), false);
  });

  it('returns 404 JSON response for unknown routes', async () => {
    const res = await requestApp('GET', '/api/does-not-exist');

    assert.equal(res.statusCode, 404);
    assert.equal(res.data.success, false);
    assert.match(res.data.message, /Route not found/);
  });

  it('returns 400 JSON response for malformed JSON bodies', async () => {
    const res = await requestApp('POST', '/api/health', '{bad json', {
      'Content-Type': 'application/json',
    });

    assert.equal(res.statusCode, 400);
    assert.equal(res.data.success, false);
    assert.equal(res.data.message, 'Invalid JSON payload in request body');
  });
});
