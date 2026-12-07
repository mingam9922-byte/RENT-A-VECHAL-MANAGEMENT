const PDFDocument = require('pdfkit');
const { prisma } = require('../config/database');
const { formatUtcToShopLocal, calculateRentalBreakdown } = require('../utils/datetime');
const { toPaise, paiseToRupees } = require('./payment-calculation.service');
const analyticsService = require('./analytics.service');

/**
 * Escapes a single CSV field according to RFC-4180 and mitigates CSV formula injection.
 */
function escapeCsvCell(value) {
  let str = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Builds a UTF-8 CSV Buffer with BOM from headers and rows.
 */
function exportReportAsCsv({ headers, rows }) {
  const lines = [headers.map(escapeCsvCell).join(',')];
  for (const row of rows) {
    lines.push(row.map(escapeCsvCell).join(','));
  }
  return Buffer.from(`\uFEFF${lines.join('\r\n')}`, 'utf8');
}

/**
 * Builds a clean PDF report Buffer using pdfkit.
 *
 * @param {{ title: string, subtitle?: string, headers: Array<string>, rows: Array<Array<any>>, summaryLines?: Array<string> }} params
 * @returns {Promise<Buffer>}
 */
function exportReportAsPdf({ title, subtitle, headers, rows, summaryLines = [] }) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 40, size: 'A4' });
    const chunks = [];

    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.fontSize(16).font('Helvetica-Bold').text(title);
    if (subtitle) {
      doc.moveDown(0.3).fontSize(10).font('Helvetica').fillColor('#555555').text(subtitle);
    }
    doc.fillColor('#000000').moveDown(0.8);

    if (summaryLines.length > 0) {
      doc.fontSize(11).font('Helvetica-Bold').text('Summary');
      doc.fontSize(10).font('Helvetica');
      for (const line of summaryLines) {
        doc.text(`• ${line}`);
      }
      doc.moveDown(0.8);
    }

    if (headers.length > 0) {
      doc.fontSize(9).font('Helvetica-Bold').text(headers.join(' | '));
      doc.moveDown(0.3);
      doc.font('Helvetica').fontSize(8.5);
      for (const row of rows) {
        doc.text(row.map((cell) => (cell === null || cell === undefined ? '' : String(cell))).join(' | '));
      }
    }

    doc.end();
  });
}

/**
 * Booking Report with date preset / custom range filter.
 */
async function getBookingsReport(dateParams = {}) {
  const dateRange = analyticsService.resolveReportDateRange(dateParams);
  const where = {};
  if (dateRange.startUtc || dateRange.endUtc) {
    where.createdAt = {};
    if (dateRange.startUtc) where.createdAt.gte = dateRange.startUtc;
    if (dateRange.endUtc) where.createdAt.lte = dateRange.endUtc;
  }

  const rows = await prisma.booking.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    include: {
      customer: { select: { id: true, fullName: true } },
      vehicle: { select: { id: true, vehicleName: true, registrationNumber: true } },
    },
  });

  const items = rows.map((b) => {
    const breakdown = calculateRentalBreakdown(
      new Date(b.pickupDateTime),
      new Date(b.returnDateTime),
      b.rentalDuration,
      b.rentalPriceSnapshot
    );

    return {
      bookingNumber: b.bookingNumber,
      customerName: b.customer ? b.customer.fullName : 'Unknown',
      vehicleName: b.vehicle ? b.vehicle.vehicleName : `Vehicle #${b.vehicleId}`,
      bookingDate: formatUtcToShopLocal(b.createdAt),
      pickupDate: formatUtcToShopLocal(b.pickupDateTime),
      returnDate: formatUtcToShopLocal(b.returnDateTime),
      rentalAmount: breakdown.totalAmount,
      bookingStatus: b.bookingStatus,
      paymentStatus: b.paymentStatus,
    };
  });

  return {
    dateFilter: {
      preset: dateRange.preset,
      startDate: dateRange.startUtc || null,
      endDate: dateRange.endUtc || null,
    },
    totalCount: items.length,
    bookings: items,
  };
}

/**
 * Revenue Report matching Dashboard Financial Analytics calculations.
 */
async function getRevenueReport(dateParams = {}) {
  const dateRange = analyticsService.resolveReportDateRange(dateParams);
  const finance = await analyticsService.getFinancialAnalytics(dateRange);

  return {
    dateFilter: {
      preset: dateRange.preset,
      startDate: dateRange.startUtc || null,
      endDate: dateRange.endUtc || null,
    },
    report: finance,
  };
}

/**
 * Vehicle Performance Report (completed rentals, duration, rental revenue, status, utilization).
 */
async function getVehiclesPerformanceReport() {
  const vehicles = await prisma.vehicle.findMany({
    where: { isDeleted: false },
    orderBy: { id: 'asc' },
    include: {
      maintenances: {
        orderBy: [{ startDate: 'desc' }, { id: 'desc' }],
        take: 1,
      },
      bookings: {
        include: {
          payments: {
            where: {
              paymentStatus: { in: ['SUCCESS', 'REFUND_PENDING', 'PARTIALLY_REFUNDED', 'REFUNDED'] },
            },
            select: { rentalAmount: true },
          },
        },
      },
    },
  });

  const report = vehicles.map((v) => {
    const allBookings = v.bookings || [];
    const completedBookings = allBookings.filter((b) => b.bookingStatus === 'COMPLETED');

    let totalHours = 0;
    let totalRevenuePaise = 0;

    for (const b of allBookings) {
      if (Array.isArray(b.payments)) {
        for (const p of b.payments) {
          totalRevenuePaise += toPaise(p.rentalAmount);
        }
      }
      if (b.bookingStatus === 'COMPLETED') {
        const start = new Date(b.actualPickupDateTime || b.pickupDateTime).getTime();
        const end = new Date(b.actualReturnDateTime || b.returnDateTime).getTime();
        totalHours += Math.max(0, (end - start) / (60 * 60 * 1000));
      }
    }

    const activeBookingCount = allBookings.filter((b) =>
      ['CONFIRMED', 'ACTIVE'].includes(b.bookingStatus)
    ).length;
    const latestMaint = Array.isArray(v.maintenances) && v.maintenances[0] ? v.maintenances[0] : null;

    return {
      vehicleId: v.id,
      vehicleName: v.vehicleName,
      model: v.model,
      registrationNumber: v.registrationNumber,
      totalCompletedRentals: completedBookings.length,
      totalRentalDurationHours: Number(totalHours.toFixed(2)),
      totalRentalRevenue: paiseToRupees(totalRevenuePaise),
      currentVehicleStatus: v.status,
      maintenanceStatus: latestMaint ? latestMaint.status : 'NONE',
      bookingUtilizationCount: completedBookings.length + activeBookingCount,
    };
  });

  return { vehicles: report };
}

/**
 * Customer Report (never exposes Aadhaar, driving licence, or password hashes).
 */
async function getCustomersReport() {
  const customers = await prisma.user.findMany({
    where: { role: 'CUSTOMER' },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      fullName: true,
      isActive: true,
      isEmailVerified: true,
      createdAt: true,
      bookings: {
        select: {
          bookingStatus: true,
          payments: {
            select: {
              rentalAmount: true,
              gstAmount: true,
              totalAmount: true,
              paymentStatus: true,
            },
          },
        },
      },
      _count: {
        select: { complaints: true },
      },
    },
  });

  const report = customers.map((c) => {
    const bookings = c.bookings || [];
    const completedBookings = bookings.filter((b) => b.bookingStatus === 'COMPLETED').length;
    const cancelledBookings = bookings.filter((b) => b.bookingStatus === 'CANCELLED').length;

    let rentalSpendingPaise = 0;
    let outstandingPaise = 0;

    for (const b of bookings) {
      for (const p of b.payments || []) {
        if (['SUCCESS', 'REFUND_PENDING', 'PARTIALLY_REFUNDED', 'REFUNDED'].includes(p.paymentStatus)) {
          rentalSpendingPaise += toPaise(p.rentalAmount) + toPaise(p.gstAmount);
        } else if (['CREATED', 'PENDING'].includes(p.paymentStatus)) {
          outstandingPaise += toPaise(p.totalAmount);
        }
      }
    }

    return {
      customerId: c.id,
      customerName: c.fullName,
      registrationDate: formatUtcToShopLocal(c.createdAt),
      numberOfBookings: bookings.length,
      completedBookings,
      cancelledBookings,
      totalRentalSpending: paiseToRupees(rentalSpendingPaise),
      outstandingPayments: paiseToRupees(outstandingPaise),
      complaintCount: c._count ? c._count.complaints : 0,
      accountStatus: c.isActive ? 'ACTIVE' : 'BLOCKED',
    };
  });

  return { customers: report };
}

/**
 * Maintenance History Report for CSV/PDF export.
 */
async function getMaintenanceReport() {
  const rows = await prisma.vehicleMaintenance.findMany({
    orderBy: [{ startDate: 'desc' }, { id: 'desc' }],
    include: {
      vehicle: { select: { vehicleName: true, registrationNumber: true } },
    },
  });

  return {
    maintenances: rows.map((m) => ({
      id: m.id,
      vehicleName: m.vehicle ? m.vehicle.vehicleName : `Vehicle #${m.vehicleId}`,
      registrationNumber: m.vehicle ? m.vehicle.registrationNumber : '',
      maintenanceType: m.maintenanceType || 'ROUTINE',
      description: m.description,
      maintenanceCost: Number(m.maintenanceCost || 0),
      maintenanceDate: formatUtcToShopLocal(m.maintenanceDate || m.startDate),
      nextMaintenanceDate: formatUtcToShopLocal(m.nextMaintenanceDate),
      maintenanceStatus: m.status,
      notes: m.notes || '',
    })),
  };
}

module.exports = {
  exportReportAsCsv,
  exportReportAsPdf,
  getBookingsReport,
  getRevenueReport,
  getVehiclesPerformanceReport,
  getCustomersReport,
  getMaintenanceReport,
};
