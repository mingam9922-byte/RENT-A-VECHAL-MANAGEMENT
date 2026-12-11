const { prisma } = require('../config/database');
const AppError = require('../utils/appError');

/**
 * Restricts DEMO Admin accounts strictly to read-only overview access.
 * Mutating requests (POST, PUT, PATCH, DELETE) are rejected server-side.
 */
function blockDemoAdminMutations(req, res, next) {
  if (req.user?.isDemo && req.user.role === 'ADMIN' && req.method !== 'GET') {
    return next(
      new AppError(
        'Demo Admin accounts have read-only overview access and cannot modify production settings, complaints, penalties, or fleet records.',
        403
      )
    );
  }
  return next();
}

/**
 * Prevents DEMO Shopkeeper accounts from mutating production fleet definitions
 * or altering bookings belonging to real (non-demo) customers.
 */
async function guardDemoShopkeeperMutations(req, res, next) {
  if (!req.user?.isDemo || req.user.role !== 'SHOPKEEPER' || req.method === 'GET') {
    return next();
  }

  try {
    const path = req.path || '';

    // Prevent demo shopkeeper from altering production vehicle catalog definitions or deleting vehicles
    if (path.startsWith('/vehicles')) {
      return next(
        new AppError(
          'Demo Shopkeeper accounts cannot alter or delete shop fleet inventory records.',
          403
        )
      );
    }

    // Check booking ownership scope on /bookings/:id/* actions
    const bookingMatch = /^\/bookings\/(\d+)\b/.exec(path);
    if (bookingMatch) {
      const bookingId = Number(bookingMatch[1]);
      const booking = await prisma.booking.findUnique({
        where: { id: bookingId },
        select: { customer: { select: { isDemo: true } } },
      });
      if (booking && !booking.customer?.isDemo) {
        return next(
          new AppError(
            'Demo Shopkeeper accounts can only operate on isolated demo customer bookings.',
            403
          )
        );
      }
    }

    // Check QR verify booking scope
    if (path.startsWith('/qr/') && req.body?.bookingId) {
      const booking = await prisma.booking.findUnique({
        where: { id: Number(req.body.bookingId) },
        select: { customer: { select: { isDemo: true } } },
      });
      if (booking && !booking.customer?.isDemo) {
        return next(
          new AppError(
            'Demo Shopkeeper accounts can only verify QR/OTPs for isolated demo bookings.',
            403
          )
        );
      }
    }

    // Check damage inspection creation / uploads / analysis scope
    if (path === '/damage-inspections' && req.body?.bookingId) {
      const booking = await prisma.booking.findUnique({
        where: { id: Number(req.body.bookingId) },
        select: { customer: { select: { isDemo: true } } },
      });
      if (booking && !booking.customer?.isDemo) {
        return next(
          new AppError(
            'Demo Shopkeeper accounts can only inspect isolated demo bookings.',
            403
          )
        );
      }
    }

    const inspectionMatch = /^\/damage-inspections\/(\d+)\b/.exec(path);
    if (inspectionMatch) {
      const inspection = await prisma.damageInspection.findUnique({
        where: { id: Number(inspectionMatch[1]) },
        select: { customer: { select: { isDemo: true } } },
      });
      if (inspection && !inspection.customer?.isDemo) {
        return next(
          new AppError(
            'Demo Shopkeeper accounts cannot modify inspections belonging to real customer accounts.',
            403
          )
        );
      }
    }

    const reportMatch = /^\/damage-reports\/(\d+)\b/.exec(path);
    if (reportMatch) {
      const report = await prisma.damageReport.findUnique({
        where: { id: Number(reportMatch[1]) },
        select: { booking: { select: { customer: { select: { isDemo: true } } } } },
      });
      if (report && !report.booking?.customer?.isDemo) {
        return next(
          new AppError(
            'Demo Shopkeeper accounts cannot decide damage deductions for real customer bookings.',
            403
          )
        );
      }
    }

    return next();
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  blockDemoAdminMutations,
  guardDemoShopkeeperMutations,
};
