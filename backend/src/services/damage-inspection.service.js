const { prisma } = require('../config/database');
const AppError = require('../utils/appError');
const {
  cleanupUploadedFiles,
  moveUploadedFile,
} = require('../middleware/upload.middleware');
const damageAiService = require('./damage-ai.service');
const { recordFinancialAudit } = require('./audit.service');

function formatInspection(inspection) {
  return {
    ...inspection,
    images: Array.isArray(inspection.images) ? inspection.images : undefined,
    damageReports: Array.isArray(inspection.damageReports)
      ? inspection.damageReports.map((r) => ({
          ...r,
          aiConfidence: r.aiConfidence !== null ? Number(r.aiConfidence) : null,
          estimatedRepairCost: Number(r.estimatedRepairCost),
          approvedDeduction: Number(r.approvedDeduction),
        }))
      : undefined,
  };
}

/**
 * Creates a PICKUP or RETURN damage inspection record for an authorized booking.
 */
async function createDamageInspection({
  bookingId,
  shopkeeperId,
  inspectionType,
  overallCondition,
  inspectionNotes,
}) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { vehicle: true },
  });

  if (!booking) {
    throw new AppError('Booking not found', 404);
  }

  if (inspectionType === 'PICKUP' && !['CONFIRMED', 'ACTIVE'].includes(booking.bookingStatus)) {
    throw new AppError(
      `PICKUP inspection requires CONFIRMED or ACTIVE booking (current: ${booking.bookingStatus})`,
      400
    );
  }

  if (inspectionType === 'RETURN' && !['ACTIVE', 'COMPLETED'].includes(booking.bookingStatus)) {
    throw new AppError(
      `RETURN inspection requires ACTIVE or COMPLETED booking (current: ${booking.bookingStatus})`,
      400
    );
  }

  const existing = await prisma.damageInspection.findUnique({
    where: {
      bookingId_inspectionType: {
        bookingId,
        inspectionType,
      },
    },
  });

  if (existing) {
    throw new AppError(`A ${inspectionType} inspection already exists for this booking`, 409);
  }

  const inspection = await prisma.$transaction(async (tx) => {
    const created = await tx.damageInspection.create({
      data: {
        bookingId: booking.id,
        vehicleId: booking.vehicleId,
        customerId: booking.customerId,
        shopkeeperId,
        inspectionType,
        overallCondition,
        inspectionNotes: inspectionNotes || null,
      },
      include: { images: true },
    });

    await recordFinancialAudit(tx, {
      actorUserId: shopkeeperId,
      actorRole: 'SHOPKEEPER',
      action: `DAMAGE_INSPECTION_${inspectionType}_CREATED`,
      entityType: 'DAMAGE_INSPECTION',
      entityId: created.id,
      bookingId: booking.id,
      metadata: { vehicleId: booking.vehicleId, overallCondition },
    });

    return created;
  });

  return formatInspection(inspection);
}

/**
 * Organizes and saves BEFORE or AFTER images for an inspection while skipping duplicate hashes.
 */
async function uploadInspectionImages({
  inspectionId,
  shopkeeperId,
  imageType,
  imageCategory = 'GENERAL',
  uploadedImages = [],
}) {
  if (!Array.isArray(uploadedImages) || uploadedImages.length === 0) {
    throw new AppError('Please upload at least one valid JPG, JPEG, PNG, or WEBP image', 400);
  }

  const inspection = await prisma.damageInspection.findUnique({
    where: { id: inspectionId },
    include: { images: true },
  });

  if (!inspection) {
    throw new AppError('Damage inspection record not found', 404);
  }

  if (inspection.inspectionType === 'PICKUP' && imageType !== 'BEFORE') {
    throw new AppError('PICKUP inspections must store BEFORE images', 400);
  }

  if (inspection.inspectionType === 'RETURN' && imageType !== 'AFTER') {
    throw new AppError('RETURN inspections must store AFTER images', 400);
  }

  const existingHashes = new Set((inspection.images || []).map((img) => img.fileHash));
  const uniqueFiles = [];
  const duplicateFiles = [];

  for (const file of uploadedImages) {
    if (existingHashes.has(file.fileHash)) {
      duplicateFiles.push(file);
    } else {
      existingHashes.add(file.fileHash);
      uniqueFiles.push(file);
    }
  }

  // Delete duplicate staged files from disk so no unnecessary duplicates remain
  await cleanupUploadedFiles(duplicateFiles);

  if (uniqueFiles.length === 0) {
    return {
      inspectionId: inspection.id,
      uploadedCount: 0,
      duplicatesSkipped: duplicateFiles.length,
      images: inspection.images,
    };
  }

  const movedFiles = [];
  try {
    for (const file of uniqueFiles) {
      const moved = await moveUploadedFile(file, [
        'inspections',
        `booking-${inspection.bookingId}`,
        imageType,
      ]);
      movedFiles.push({
        ...file,
        path: moved.path,
        imageUrl: moved.imageUrl,
      });
    }

    const updatedInspection = await prisma.$transaction(async (tx) => {
      await tx.damageImage.createMany({
        data: movedFiles.map((file) => ({
          inspectionId: inspection.id,
          imageUrl: file.imageUrl,
          fileName: file.fileName,
          fileHash: file.fileHash,
          imageType,
          imageCategory: imageCategory.toUpperCase(),
        })),
      });

      await recordFinancialAudit(tx, {
        actorUserId: shopkeeperId,
        actorRole: 'SHOPKEEPER',
        action: 'DAMAGE_IMAGES_UPLOADED',
        entityType: 'DAMAGE_INSPECTION',
        entityId: inspection.id,
        bookingId: inspection.bookingId,
        metadata: {
          imageType,
          uploadedCount: movedFiles.length,
          duplicatesSkipped: duplicateFiles.length,
        },
      });

      return tx.damageInspection.findUnique({
        where: { id: inspection.id },
        include: { images: true },
      });
    });

    return {
      inspectionId: updatedInspection.id,
      uploadedCount: movedFiles.length,
      duplicatesSkipped: duplicateFiles.length,
      images: updatedInspection.images,
    };
  } catch (error) {
    await cleanupUploadedFiles(movedFiles);
    throw error;
  }
}

/**
 * Compares PICKUP (BEFORE) and RETURN (AFTER) inspection images via damageAiService
 * and records suggested DamageReports awaiting manual shopkeeper review.
 */
async function analyzeReturnInspection({ inspectionId, shopkeeperId, simulatedFindings }) {
  const returnInspection = await prisma.damageInspection.findUnique({
    where: { id: inspectionId },
    include: {
      images: true,
      vehicle: true,
      booking: true,
    },
  });

  if (!returnInspection) {
    throw new AppError('Damage inspection not found', 404);
  }

  if (returnInspection.inspectionType !== 'RETURN') {
    throw new AppError('Damage comparison can only be run on a RETURN inspection', 400);
  }

  const pickupInspection = await prisma.damageInspection.findUnique({
    where: {
      bookingId_inspectionType: {
        bookingId: returnInspection.bookingId,
        inspectionType: 'PICKUP',
      },
    },
    include: { images: true },
  });

  const beforeImages = pickupInspection
    ? pickupInspection.images.filter((img) => img.imageType === 'BEFORE')
    : [];
  const afterImages = returnInspection.images.filter((img) => img.imageType === 'AFTER');

  const aiResult = await damageAiService.analyzeDamageComparison({
    vehicle: returnInspection.vehicle,
    pickupNotes: pickupInspection ? pickupInspection.inspectionNotes : '',
    returnNotes: returnInspection.inspectionNotes || '',
    beforeImages,
    afterImages,
    simulatedFindings,
  });

  if (!aiResult.success) {
    return {
      ...aiResult,
      reportsCreated: [],
    };
  }

  const createdReports = await prisma.$transaction(async (tx) => {
    const savedReports = [];
    for (const item of aiResult.analysis) {
      const report = await tx.damageReport.create({
        data: {
          bookingId: returnInspection.bookingId,
          vehicleId: returnInspection.vehicleId,
          inspectionId: returnInspection.id,
          damageDescription: item.description,
          damageCategory: item.damageCategory,
          severity: item.severity,
          isNewDamage: item.isNewDamage,
          aiConfidence: item.confidence.toFixed(3),
          estimatedRepairCost: '0.00',
          approvedDeduction: '0.00',
          deductionApplied: false,
          status: 'PENDING_SHOPKEEPER_REVIEW',
        },
      });
      savedReports.push({
        ...report,
        aiConfidence: report.aiConfidence !== null ? Number(report.aiConfidence) : null,
        estimatedRepairCost: Number(report.estimatedRepairCost),
        approvedDeduction: Number(report.approvedDeduction),
      });
    }

    await recordFinancialAudit(tx, {
      actorUserId: shopkeeperId,
      actorRole: 'SHOPKEEPER',
      action: 'AI_DAMAGE_ANALYSIS_RUN',
      entityType: 'DAMAGE_INSPECTION',
      entityId: returnInspection.id,
      bookingId: returnInspection.bookingId,
      metadata: {
        provider: aiResult.provider,
        isMockAnalysis: Boolean(aiResult.isMockAnalysis),
        suggestionsCount: savedReports.length,
      },
    });

    return savedReports;
  });

  return {
    ...aiResult,
    reportsCreated: createdReports,
  };
}

module.exports = {
  formatInspection,
  createDamageInspection,
  uploadInspectionImages,
  analyzeReturnInspection,
};
