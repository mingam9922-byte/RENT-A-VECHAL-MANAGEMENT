const reportService = require('../services/report.service');

function buildSafeFilename(prefix, ext) {
  const stamp = new Date().toISOString().slice(0, 10);
  return `${prefix}-${stamp}.${ext}`;
}

async function sendFormattedReport(res, format, filePrefix, reportSpec) {
  if (format === 'csv') {
    const buffer = reportService.exportReportAsCsv({
      headers: reportSpec.headers,
      rows: reportSpec.rows,
    });
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${buildSafeFilename(filePrefix, 'csv')}"`
    );
    return res.status(200).send(buffer);
  }

  if (format === 'pdf') {
    const buffer = await reportService.exportReportAsPdf({
      title: reportSpec.title,
      subtitle: reportSpec.subtitle,
      headers: reportSpec.headers,
      rows: reportSpec.rows,
      summaryLines: reportSpec.summaryLines,
    });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${buildSafeFilename(filePrefix, 'pdf')}"`
    );
    return res.status(200).send(buffer);
  }

  return res.status(200).json({
    success: true,
    message: reportSpec.jsonMessage,
    data: reportSpec.jsonData,
  });
}

async function getBookingsReport(req, res, next) {
  try {
    const data = await reportService.getBookingsReport(req.query);
    const headers = [
      'Booking Number',
      'Customer',
      'Vehicle',
      'Booking Date',
      'Pickup Date',
      'Return Date',
      'Rental Amount',
      'Booking Status',
      'Payment Status',
    ];
    const rows = data.bookings.map((b) => [
      b.bookingNumber,
      b.customerName,
      b.vehicleName,
      b.bookingDate,
      b.pickupDate,
      b.returnDate,
      b.rentalAmount,
      b.bookingStatus,
      b.paymentStatus,
    ]);

    return await sendFormattedReport(res, req.query.export, 'bookings-report', {
      title: 'Rent a Vehicle - Bookings Report',
      subtitle: `Filter: ${data.dateFilter.preset}`,
      headers,
      rows,
      summaryLines: [`Total Bookings: ${data.totalCount}`],
      jsonMessage: 'Bookings report generated successfully',
      jsonData: data,
    });
  } catch (error) {
    return next(error);
  }
}

async function getRevenueReport(req, res, next) {
  try {
    const data = await reportService.getRevenueReport(req.query);
    const r = data.report;
    const headers = ['Metric', 'Amount (INR)'];
    const rows = [
      ['Total Rental Base Amount', r.totalRentalBaseAmount],
      ['Applicable GST Collected', r.totalGstCollected],
      ['Total Collected Rental (Incl. GST)', r.totalCollectedRentalAmount],
      ['Total Refunded Rental Amount', r.totalRefundedRentalAmount],
      ['Net Rental Receipts', r.netRentalReceipts],
      ['Security Deposits Collected', r.securityDepositsCollected],
      ['Security Deposits Refunded', r.securityDepositsRefunded],
      ['Outstanding Deposit Liabilities', r.outstandingSecurityDepositLiabilities],
      ['Approved Damage Deductions', r.approvedDamageDeductions],
      ['Late Penalties Collected', r.latePenaltiesCollected],
      ['Pending Payments', r.pendingPayments],
      ['Pending Refunds', r.pendingRefunds],
    ];

    return await sendFormattedReport(res, req.query.export, 'revenue-report', {
      title: 'Rent a Vehicle - Revenue & Liabilities Report',
      subtitle: `Filter: ${data.dateFilter.preset} | Currency: ${r.currency}`,
      headers,
      rows,
      summaryLines: [
        `Net Rental Receipts (Excl. Deposits): INR ${r.netRentalReceipts}`,
        `Outstanding Security Deposit Liability: INR ${r.outstandingSecurityDepositLiabilities}`,
      ],
      jsonMessage: 'Revenue report generated successfully',
      jsonData: data,
    });
  } catch (error) {
    return next(error);
  }
}

async function getVehiclesReport(req, res, next) {
  try {
    const data = await reportService.getVehiclesPerformanceReport();
    const headers = [
      'Vehicle',
      'Model',
      'Reg Number',
      'Completed Rentals',
      'Duration (Hrs)',
      'Rental Revenue',
      'Status',
      'Maintenance',
    ];
    const rows = data.vehicles.map((v) => [
      v.vehicleName,
      v.model,
      v.registrationNumber,
      v.totalCompletedRentals,
      v.totalRentalDurationHours,
      v.totalRentalRevenue,
      v.currentVehicleStatus,
      v.maintenanceStatus,
    ]);

    return await sendFormattedReport(res, req.query.export, 'vehicles-performance-report', {
      title: 'Rent a Vehicle - Vehicle Performance Report',
      headers,
      rows,
      summaryLines: [`Total Fleet Vehicles: ${data.vehicles.length}`],
      jsonMessage: 'Vehicle performance report generated successfully',
      jsonData: data,
    });
  } catch (error) {
    return next(error);
  }
}

async function getCustomersReport(req, res, next) {
  try {
    const data = await reportService.getCustomersReport();
    const headers = [
      'Customer Name',
      'Registered',
      'Bookings',
      'Completed',
      'Cancelled',
      'Rental Spending',
      'Outstanding',
      'Complaints',
      'Status',
    ];
    const rows = data.customers.map((c) => [
      c.customerName,
      c.registrationDate,
      c.numberOfBookings,
      c.completedBookings,
      c.cancelledBookings,
      c.totalRentalSpending,
      c.outstandingPayments,
      c.complaintCount,
      c.accountStatus,
    ]);

    return await sendFormattedReport(res, req.query.export, 'customers-report', {
      title: 'Rent a Vehicle - Customer Report',
      headers,
      rows,
      summaryLines: [`Total Registered Customers: ${data.customers.length}`],
      jsonMessage: 'Customer report generated successfully',
      jsonData: data,
    });
  } catch (error) {
    return next(error);
  }
}

async function getMaintenanceReport(req, res, next) {
  try {
    const data = await reportService.getMaintenanceReport();
    const headers = [
      'ID',
      'Vehicle',
      'Reg Number',
      'Type',
      'Cost',
      'Date',
      'Next Date',
      'Status',
    ];
    const rows = data.maintenances.map((m) => [
      m.id,
      m.vehicleName,
      m.registrationNumber,
      m.maintenanceType,
      m.maintenanceCost,
      m.maintenanceDate,
      m.nextMaintenanceDate || '-',
      m.maintenanceStatus,
    ]);

    return await sendFormattedReport(res, req.query.export, 'maintenance-report', {
      title: 'Rent a Vehicle - Maintenance History Report',
      headers,
      rows,
      summaryLines: [`Total Maintenance Records: ${data.maintenances.length}`],
      jsonMessage: 'Maintenance report generated successfully',
      jsonData: data,
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getBookingsReport,
  getRevenueReport,
  getVehiclesReport,
  getCustomersReport,
  getMaintenanceReport,
};
