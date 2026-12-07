const crypto = require('crypto');
const { prisma } = require('../config/database');
const AppError = require('../utils/appError');
const { formatUtcToShopLocal } = require('../utils/datetime');
const {
  cleanupUploadedFiles,
  moveUploadedFile,
} = require('../middleware/upload.middleware');
const { recordFinancialAudit } = require('./audit.service');

function generateComplaintNumber() {
  const datePart = (formatUtcToShopLocal(new Date()) || new Date().toISOString())
    .slice(0, 10)
    .replace(/-/g, '');
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `CMP-${datePart}-${suffix}`;
}

function formatComplaint(complaint) {
  return {
    ...complaint,
    refundAmount: Number(complaint.refundAmount || 0),
  };
}

/**
 * Customer files a complaint for their own booking with optional evidence images.
 * Never automatically triggers a refund on submission.
 */
async function createComplaint({
  customerId,
  bookingId,
  complaintCategory,
  subject,
  description,
  damageReportId,
  latePenaltyId,
  uploadedImages = [],
}) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      latePenalty: true,
      damageReports: true,
    },
  });

  if (!booking) {
    await cleanupUploadedFiles(uploadedImages);
    throw new AppError('Booking not found', 404);
  }

  if (booking.customerId !== customerId) {
    await cleanupUploadedFiles(uploadedImages);
    throw new AppError('You do not have permission to file a complaint for this booking', 403);
  }

  const movedFiles = [];
  try {
    for (const file of uploadedImages) {
      const moved = await moveUploadedFile(file, ['complaints', `booking-${bookingId}`]);
      movedFiles.push({
        fileName: file.fileName,
        imageUrl: moved.imageUrl,
        path: moved.path,
        uploadedAt: new Date().toISOString(),
      });
    }

    const complaintNumber = generateComplaintNumber();
    const evidenceImagesPayload = movedFiles.map(({ fileName, imageUrl, uploadedAt }) => ({
      fileName,
      imageUrl,
      uploadedAt,
    }));

    const created = await prisma.$transaction(async (tx) => {
      const complaint = await tx.complaint.create({
        data: {
          complaintNumber,
          customerId,
          bookingId,
          complaintCategory,
          subject,
          description,
          evidenceImages: evidenceImagesPayload.length > 0 ? evidenceImagesPayload : [],
          complaintStatus: 'OPEN',
          refundAmount: '0.00',
        },
      });

      await tx.complaintMessage.create({
        data: {
          complaintId: complaint.id,
          senderUserId: customerId,
          senderRole: 'CUSTOMER',
          message: description,
          attachments: evidenceImagesPayload.length > 0 ? evidenceImagesPayload : null,
        },
      });

      // Mark disputed damage report(s) or late penalty if referenced/disputed
      if (damageReportId) {
        await tx.damageReport.updateMany({
          where: { id: damageReportId, bookingId },
          data: { status: 'DISPUTED' },
        });
      } else if (complaintCategory === 'VEHICLE_DAMAGE_DISPUTE') {
        await tx.damageReport.updateMany({
          where: {
            bookingId,
            status: { in: ['PENDING_SHOPKEEPER_REVIEW', 'APPROVED'] },
          },
          data: { status: 'DISPUTED' },
        });
      }

      if (latePenaltyId) {
        await tx.latePenalty.updateMany({
          where: { id: latePenaltyId, bookingId, status: { not: 'PAID' } },
          data: { status: 'DISPUTED', disputeReason: subject },
        });
      } else if (
        complaintCategory === 'EXTRA_CHARGE' &&
        booking.latePenalty &&
        booking.latePenalty.status !== 'PAID'
      ) {
        await tx.latePenalty.update({
          where: { id: booking.latePenalty.id },
          data: { status: 'DISPUTED', disputeReason: subject },
        });
      }

      await recordFinancialAudit(tx, {
        actorUserId: customerId,
        actorRole: 'CUSTOMER',
        action: 'COMPLAINT_CREATED',
        entityType: 'COMPLAINT',
        entityId: complaint.id,
        bookingId,
        metadata: { complaintNumber, complaintCategory },
      });

      return tx.complaint.findUnique({
        where: { id: complaint.id },
        include: {
          messages: { orderBy: { createdAt: 'asc' } },
          booking: { select: { id: true, bookingNumber: true, bookingStatus: true } },
        },
      });
    });

    return formatComplaint(created);
  } catch (error) {
    await cleanupUploadedFiles(movedFiles);
    throw error;
  }
}

/**
 * Customer lists their own complaints.
 */
async function listCustomerComplaints({ customerId, status, category, page = 1, limit = 10 }) {
  const where = { customerId };
  if (status) where.complaintStatus = status;
  if (category) where.complaintCategory = category;

  const skip = (page - 1) * limit;
  const [total, rows] = await Promise.all([
    prisma.complaint.count({ where }),
    prisma.complaint.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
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
 * Customer views details and message history of their own complaint.
 */
async function getCustomerComplaintById({ complaintId, customerId }) {
  const complaint = await prisma.complaint.findUnique({
    where: { id: complaintId },
    include: {
      booking: { select: { id: true, bookingNumber: true, bookingStatus: true } },
      messages: { orderBy: { createdAt: 'asc' } },
    },
  });

  if (!complaint) {
    throw new AppError('Complaint not found', 404);
  }

  if (complaint.customerId !== customerId) {
    throw new AppError('You do not have permission to view this complaint', 403);
  }

  return formatComplaint(complaint);
}

/**
 * Customer replies to an open/active complaint without altering admin decisions.
 */
async function replyToComplaint({ complaintId, customerId, message, uploadedImages = [] }) {
  const complaint = await prisma.complaint.findUnique({
    where: { id: complaintId },
  });

  if (!complaint) {
    await cleanupUploadedFiles(uploadedImages);
    throw new AppError('Complaint not found', 404);
  }

  if (complaint.customerId !== customerId) {
    await cleanupUploadedFiles(uploadedImages);
    throw new AppError('You do not have permission to reply to this complaint', 403);
  }

  if (['RESOLVED', 'REJECTED', 'CLOSED'].includes(complaint.complaintStatus)) {
    await cleanupUploadedFiles(uploadedImages);
    throw new AppError(
      `Cannot reply to a complaint that is already ${complaint.complaintStatus}`,
      400
    );
  }

  const movedFiles = [];
  try {
    for (const file of uploadedImages) {
      const moved = await moveUploadedFile(file, [
        'complaints',
        `booking-${complaint.bookingId}`,
      ]);
      movedFiles.push({
        fileName: file.fileName,
        imageUrl: moved.imageUrl,
        path: moved.path,
        uploadedAt: new Date().toISOString(),
      });
    }

    const attachmentsPayload = movedFiles.map(({ fileName, imageUrl, uploadedAt }) => ({
      fileName,
      imageUrl,
      uploadedAt,
    }));

    const updated = await prisma.$transaction(async (tx) => {
      await tx.complaintMessage.create({
        data: {
          complaintId: complaint.id,
          senderUserId: customerId,
          senderRole: 'CUSTOMER',
          message,
          attachments: attachmentsPayload.length > 0 ? attachmentsPayload : null,
        },
      });

      const nextStatus =
        complaint.complaintStatus === 'WAITING_FOR_CUSTOMER'
          ? 'UNDER_REVIEW'
          : complaint.complaintStatus;

      return tx.complaint.update({
        where: { id: complaint.id },
        data: { complaintStatus: nextStatus },
        include: {
          messages: { orderBy: { createdAt: 'asc' } },
          booking: { select: { id: true, bookingNumber: true, bookingStatus: true } },
        },
      });
    });

    return formatComplaint(updated);
  } catch (error) {
    await cleanupUploadedFiles(movedFiles);
    throw error;
  }
}

module.exports = {
  formatComplaint,
  createComplaint,
  listCustomerComplaints,
  getCustomerComplaintById,
  replyToComplaint,
};
