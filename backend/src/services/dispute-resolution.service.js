const { prisma } = require('../config/database');
const AppError = require('../utils/appError');
const { toPaise, paiseToDecimalString } = require('./payment-calculation.service');
const gatewayService = require('./payment-gateway.service');
const { generateRefundReference, formatRefund } = require('./refund.service');
const { formatComplaint } = require('./complaint.service');
const { formatDamageReport } = require('./damage-report.service');
const { recordFinancialAudit } = require('./audit.service');

/**
 * Admin lists all complaints with category, status, and search filters.
 */
async function listAdminComplaints({ category, status, search, page = 1, limit = 10 }) {
  const where = {};
  if (category) where.complaintCategory = category;
  if (status) where.complaintStatus = status;
  if (search) {
    where.OR = [
      { complaintNumber: { contains: search } },
      { subject: { contains: search } },
      { booking: { bookingNumber: { contains: search } } },
    ];
  }

  const skip = (page - 1) * limit;
  const [total, rows] = await Promise.all([
    prisma.complaint.count({ where }),
    prisma.complaint.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        customer: { select: { id: true, fullName: true, email: true } },
        booking: { select: { id: true, bookingNumber: true, bookingStatus: true } },
      },
    }),
  ]);

  return {
    complaints: rows.map(formatComplaint),
    pagination: {
      page,
      limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / limit),
    },
  };
}

/**
 * Admin views complete dispute investigation context: booking, customer,
 * pickup/return inspection photos, AI damage reports, late penalty, fuel adjustments,
 * deposit, payments, refunds, and message history.
 */
async function getAdminComplaintDetails(complaintId) {
  const complaint = await prisma.complaint.findUnique({
    where: { id: complaintId },
    include: {
      customer: { select: { id: true, fullName: true, email: true, phone: true } },
      messages: { orderBy: { createdAt: 'asc' } },
      booking: {
        include: {
          vehicle: true,
          damageInspections: {
            include: { images: true },
          },
          damageReports: {
            orderBy: { createdAt: 'desc' },
          },
          latePenalty: true,
          fuelAdjustments: true,
          securityDeposit: true,
          payments: true,
          refunds: true,
        },
      },
    },
  });

  if (!complaint) {
    throw new AppError('Complaint not found', 404);
  }

  return {
    ...formatComplaint(complaint),
    booking: complaint.booking
      ? {
          ...complaint.booking,
          rentalPriceSnapshot: Number(complaint.booking.rentalPriceSnapshot),
          damageReports: (complaint.booking.damageReports || []).map(formatDamageReport),
          latePenalty: complaint.booking.latePenalty
            ? {
                ...complaint.booking.latePenalty,
                hourlyRate: Number(complaint.booking.latePenalty.hourlyRate),
                calculatedPenalty: Number(complaint.booking.latePenalty.calculatedPenalty),
                finalPenalty: Number(complaint.booking.latePenalty.finalPenalty),
              }
            : null,
          securityDeposit: complaint.booking.securityDeposit
            ? {
                ...complaint.booking.securityDeposit,
                originalAmount: Number(complaint.booking.securityDeposit.originalAmount),
                deductedAmount: Number(complaint.booking.securityDeposit.deductedAmount),
                refundableAmount: Number(complaint.booking.securityDeposit.refundableAmount),
              }
            : null,
        }
      : null,
  };
}

/**
 * Admin updates complaint review status and optional response.
 */
async function updateComplaintStatus({ complaintId, adminId, complaintStatus, adminResponse }) {
  const complaint = await prisma.complaint.findUnique({
    where: { id: complaintId },
  });

  if (!complaint) {
    throw new AppError('Complaint not found', 404);
  }

  const updated = await prisma.$transaction(async (tx) => {
    const saved = await tx.complaint.update({
      where: { id: complaintId },
      data: {
        complaintStatus,
        ...(adminResponse !== undefined ? { adminResponse } : {}),
        ...(complaintStatus === 'CLOSED' ? { resolvedByAdminId: adminId, resolvedAt: new Date() } : {}),
      },
      include: {
        messages: { orderBy: { createdAt: 'asc' } },
      },
    });

    if (adminResponse) {
      await tx.complaintMessage.create({
        data: {
          complaintId: saved.id,
          senderUserId: adminId,
          senderRole: 'ADMIN',
          message: adminResponse,
        },
      });
    }

    await recordFinancialAudit(tx, {
      actorUserId: adminId,
      actorRole: 'ADMIN',
      action: 'COMPLAINT_STATUS_UPDATED',
      entityType: 'COMPLAINT',
      entityId: saved.id,
      bookingId: saved.bookingId,
      metadata: { complaintStatus },
    });

    return saved;
  });

  return formatComplaint(updated);
}

/**
 * Admin resolves a complaint/dispute:
 * - Overturns/rejects or approves disputed damage reports (adjusting HELD deposit if reversed)
 * - Optionally waives disputed late penalties
 * - Optionally initiates an authorized refund through Step 5's payment gateway (PROCESSING until webhook)
 */
async function resolveComplaintDispute({
  complaintId,
  adminId,
  resolutionNotes,
  adminResponse,
  approveDamageReportIds = [],
  rejectDamageReportIds = [],
  waiveLatePenalty = false,
  approvedRefundAmount = 0,
  finalStatus = 'RESOLVED',
}) {
  const complaint = await prisma.complaint.findUnique({
    where: { id: complaintId },
    include: {
      booking: {
        include: {
          securityDeposit: true,
          latePenalty: true,
          payments: {
            where: { paymentStatus: { in: ['SUCCESS', 'PARTIALLY_REFUNDED', 'REFUND_PENDING'] } },
            orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          },
          damageReports: true,
        },
      },
    },
  });

  if (!complaint) {
    throw new AppError('Complaint not found', 404);
  }

  if (['RESOLVED', 'CLOSED'].includes(complaint.complaintStatus)) {
    throw new AppError(`Complaint is already ${complaint.complaintStatus}`, 409);
  }

  const refundPaise = toPaise(approvedRefundAmount);
  const paidPayment =
    complaint.booking && Array.isArray(complaint.booking.payments)
      ? complaint.booking.payments[0]
      : null;

  if (refundPaise > 0) {
    if (!paidPayment || !paidPayment.gatewayPaymentId) {
      throw new AppError('No verified paid transaction found to issue dispute refund', 400);
    }

    const totalPaidPaise = toPaise(paidPayment.totalAmount);
    if (refundPaise > totalPaidPaise) {
      throw new AppError('Approved dispute refund cannot exceed total amount paid by customer', 400);
    }
  }

  const resolvedComplaint = await prisma.$transaction(async (tx) => {
    const deposit = complaint.booking ? complaint.booking.securityDeposit : null;
    let currentDeductedPaise = deposit ? toPaise(deposit.deductedAmount || 0) : 0;

    for (const reportId of rejectDamageReportIds) {
      const target = (complaint.booking?.damageReports || []).find((r) => r.id === reportId);
      if (target) {
        if (target.deductionApplied && deposit && deposit.depositStatus === 'HELD') {
          currentDeductedPaise = Math.max(
            0,
            currentDeductedPaise - toPaise(target.approvedDeduction || 0)
          );
        }

        await tx.damageReport.update({
          where: { id: reportId },
          data: {
            status: 'REJECTED',
            deductionApplied: false,
            approvedDeduction: '0.00',
            adminDecision: resolutionNotes,
          },
        });
      }
    }

    for (const reportId of approveDamageReportIds) {
      await tx.damageReport.updateMany({
        where: { id: reportId, bookingId: complaint.bookingId },
        data: {
          status: 'RESOLVED',
          adminDecision: resolutionNotes,
        },
      });
    }

    if (deposit && deposit.depositStatus === 'HELD') {
      const originalPaise = toPaise(deposit.originalAmount);
      const refundablePaise = Math.max(0, originalPaise - currentDeductedPaise);
      await tx.securityDeposit.update({
        where: { id: deposit.id },
        data: {
          deductedAmount: paiseToDecimalString(currentDeductedPaise),
          refundableAmount: paiseToDecimalString(refundablePaise),
        },
      });
    }

    if (
      waiveLatePenalty &&
      complaint.booking?.latePenalty &&
      complaint.booking.latePenalty.status !== 'PAID'
    ) {
      await tx.latePenalty.update({
        where: { id: complaint.booking.latePenalty.id },
        data: {
          finalPenalty: '0.00',
          status: 'WAIVED',
          waiverReason: resolutionNotes,
        },
      });
    }

    const now = new Date();
    const updated = await tx.complaint.update({
      where: { id: complaintId },
      data: {
        complaintStatus: finalStatus,
        resolutionNotes,
        adminResponse: adminResponse || resolutionNotes,
        refundAmount: paiseToDecimalString(refundPaise),
        resolvedByAdminId: adminId,
        resolvedAt: now,
      },
      include: {
        messages: { orderBy: { createdAt: 'asc' } },
      },
    });

    await tx.complaintMessage.create({
      data: {
        complaintId: updated.id,
        senderUserId: adminId,
        senderRole: 'ADMIN',
        message: adminResponse || resolutionNotes,
      },
    });

    await recordFinancialAudit(tx, {
      actorUserId: adminId,
      actorRole: 'ADMIN',
      action: 'COMPLAINT_DISPUTE_RESOLVED',
      entityType: 'COMPLAINT',
      entityId: updated.id,
      bookingId: complaint.bookingId,
      amount: paiseToDecimalString(refundPaise),
      metadata: {
        finalStatus,
        approveDamageReportIds,
        rejectDamageReportIds,
        waiveLatePenalty,
      },
    });

    return updated;
  });

  // If Admin authorized a monetary refund, initiate via Step 5's gateway & Refund ledger (stays PROCESSING until webhook)
  let initiatedRefund = null;
  if (refundPaise > 0 && paidPayment) {
    const refundReference = generateRefundReference();
    const refundRecord = await prisma.refund.create({
      data: {
        paymentId: paidPayment.id,
        bookingId: complaint.bookingId,
        refundReference,
        rentalRefundAmount: '0.00',
        gstAdjustmentAmount: '0.00',
        depositRefundAmount: paiseToDecimalString(refundPaise),
        totalRefundAmount: paiseToDecimalString(refundPaise),
        refundReason: `Admin dispute resolution for ${complaint.complaintNumber}: ${resolutionNotes}`,
        refundType: 'COMPLAINT_RESOLUTION',
        refundStatus: 'INITIATED',
      },
    });

    try {
      const gatewayRefund = await gatewayService.initiateGatewayRefund({
        gatewayPaymentId: paidPayment.gatewayPaymentId,
        amountPaise: refundPaise,
        receipt: refundReference,
        notes: {
          bookingId: String(complaint.bookingId),
          complaintId: String(complaint.id),
          refundType: 'COMPLAINT_RESOLUTION',
        },
      });

      const savedRefund = await prisma.$transaction(async (tx) => {
        const updatedRefund = await tx.refund.update({
          where: { id: refundRecord.id },
          data: {
            gatewayRefundId: gatewayRefund.refundId,
            refundStatus: 'PROCESSING',
          },
          include: { booking: true },
        });

        await recordFinancialAudit(tx, {
          actorUserId: adminId,
          actorRole: 'ADMIN',
          action: 'COMPLAINT_REFUND_INITIATED',
          entityType: 'REFUND',
          entityId: updatedRefund.id,
          bookingId: complaint.bookingId,
          amount: updatedRefund.totalRefundAmount,
          metadata: {
            complaintNumber: complaint.complaintNumber,
            refundReference,
            gatewayRefundId: gatewayRefund.refundId,
          },
        });

        return updatedRefund;
      });

      initiatedRefund = formatRefund(savedRefund);
    } catch (error) {
      await prisma.refund.update({
        where: { id: refundRecord.id },
        data: {
          refundStatus: 'FAILED',
          failureReason: error.message || 'Gateway dispute refund failed',
        },
      });
      throw error;
    }
  }

  return {
    complaint: formatComplaint(resolvedComplaint),
    refund: initiatedRefund,
  };
}

module.exports = {
  listAdminComplaints,
  getAdminComplaintDetails,
  updateComplaintStatus,
  resolveComplaintDispute,
};
