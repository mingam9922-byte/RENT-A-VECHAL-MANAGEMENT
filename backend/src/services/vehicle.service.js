const path = require('path');
const { prisma } = require('../config/database');
const AppError = require('../utils/appError');
const { cleanupUploadedFiles, VEHICLE_UPLOAD_DIR } = require('../middleware/upload.middleware');

/**
 * Formats Prisma Decimal and internal fields into a clean API vehicle object.
 *
 * @param {object} vehicle
 * @returns {object}
 */
function formatVehicle(vehicle) {
  const formatted = {
    id: vehicle.id,
    vehicleName: vehicle.vehicleName,
    brand: vehicle.brand,
    model: vehicle.model,
    registrationNumber: vehicle.registrationNumber,
    vehicleType: vehicle.vehicleType,
    fuelType: vehicle.fuelType,
    engineCapacity: vehicle.engineCapacity,
    manufacturingYear: vehicle.manufacturingYear,
    color: vehicle.color,
    description: vehicle.description,
    rentalPrice: Number(vehicle.rentalPrice),
    rentalDuration: vehicle.rentalDuration,
    securityDeposit: Number(vehicle.securityDeposit),
    image: vehicle.image,
    status: vehicle.status,
    maintenanceDescription: vehicle.maintenanceDescription,
    createdAt: vehicle.createdAt,
    updatedAt: vehicle.updatedAt,
  };

  if (Array.isArray(vehicle.images)) {
    formatted.images = vehicle.images;
  }

  if (Array.isArray(vehicle.maintenances)) {
    formatted.maintenances = vehicle.maintenances;
  }

  return formatted;
}

/**
 * Creates a new vehicle along with optional uploaded images.
 *
 * @param {object} data
 * @param {Array<object>} [uploadedImages=[]]
 * @returns {Promise<object>}
 */
async function createVehicle(data, uploadedImages = []) {
  const existing = await prisma.vehicle.findUnique({
    where: { registrationNumber: data.registrationNumber },
    select: { id: true },
  });

  if (existing) {
    throw new AppError('A vehicle with this registration number already exists', 409);
  }

  const primaryImageUrl = uploadedImages.length > 0 ? uploadedImages[0].imageUrl : null;

  const created = await prisma.$transaction(async (tx) => {
    const vehicle = await tx.vehicle.create({
      data: {
        vehicleName: data.vehicleName,
        brand: data.brand,
        model: data.model,
        registrationNumber: data.registrationNumber,
        vehicleType: data.vehicleType,
        fuelType: data.fuelType,
        engineCapacity: data.engineCapacity || null,
        manufacturingYear: data.manufacturingYear,
        color: data.color,
        description: data.description || null,
        rentalPrice: data.rentalPrice,
        rentalDuration: data.rentalDuration || 'DAILY',
        securityDeposit: data.securityDeposit,
        image: primaryImageUrl,
        status: data.status || 'AVAILABLE',
        maintenanceDescription:
          data.status === 'MAINTENANCE'
            ? data.maintenanceDescription || 'Vehicle marked under maintenance'
            : null,
      },
    });

    if (uploadedImages.length > 0) {
      await tx.vehicleImage.createMany({
        data: uploadedImages.map((img, index) => ({
          vehicleId: vehicle.id,
          imageUrl: img.imageUrl,
          fileName: img.fileName,
          mimeType: img.mimeType,
          sizeBytes: img.sizeBytes,
          isPrimary: index === 0,
        })),
      });
    }

    if (vehicle.status === 'MAINTENANCE') {
      await tx.vehicleMaintenance.create({
        data: {
          vehicleId: vehicle.id,
          description: vehicle.maintenanceDescription || 'Vehicle marked under maintenance',
          startDate: new Date(),
          status: 'IN_PROGRESS',
        },
      });
    }

    return tx.vehicle.findUnique({
      where: { id: vehicle.id },
      include: {
        images: {
          orderBy: [{ isPrimary: 'desc' }, { id: 'asc' }],
        },
      },
    });
  });

  return formatVehicle(created);
}

/**
 * Lists vehicles with pagination, search, filtering, and sorting.
 * Public and CUSTOMER requests are strictly restricted to AVAILABLE vehicles.
 *
 * @param {object} query
 * @param {string|null} viewerRole
 * @returns {Promise<{ vehicles: Array<object>, pagination: object }>}
 */
async function listVehicles(query, viewerRole = null) {
  const isStaff = viewerRole === 'SHOPKEEPER' || viewerRole === 'ADMIN';

  if (!isStaff && query.status && query.status !== 'AVAILABLE') {
    throw new AppError('Only shopkeepers and admins can view non-available vehicle statuses', 403);
  }

  const where = {
    isDeleted: false,
    status: isStaff ? query.status || undefined : 'AVAILABLE',
  };

  if (query.vehicleType) {
    where.vehicleType = query.vehicleType;
  }

  if (query.fuelType) {
    where.fuelType = query.fuelType;
  }

  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    where.rentalPrice = {};
    if (query.minPrice !== undefined) {
      where.rentalPrice.gte = query.minPrice;
    }
    if (query.maxPrice !== undefined) {
      where.rentalPrice.lte = query.maxPrice;
    }
  }

  if (query.search) {
    where.OR = [
      { vehicleName: { contains: query.search } },
      { brand: { contains: query.search } },
      { model: { contains: query.search } },
    ];
  }

  const page = query.page || 1;
  const limit = query.limit || 10;
  const skip = (page - 1) * limit;
  const sortBy = query.sortBy === 'rentalPrice' ? 'rentalPrice' : 'createdAt';
  const sortOrder = query.sortOrder === 'asc' ? 'asc' : 'desc';

  const [total, rows] = await Promise.all([
    prisma.vehicle.count({ where }),
    prisma.vehicle.findMany({
      where,
      skip,
      take: limit,
      orderBy: { [sortBy]: sortOrder },
      include: {
        images: {
          orderBy: [{ isPrimary: 'desc' }, { id: 'asc' }],
        },
      },
    }),
  ]);

  return {
    vehicles: rows.map(formatVehicle),
    pagination: {
      page,
      limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / limit),
    },
  };
}

/**
 * Fetches complete details for a single non-deleted vehicle.
 *
 * @param {number} vehicleId
 * @param {string|null} viewerRole
 * @returns {Promise<object>}
 */
async function getVehicleById(vehicleId, viewerRole = null) {
  const isStaff = viewerRole === 'SHOPKEEPER' || viewerRole === 'ADMIN';

  const vehicle = await prisma.vehicle.findFirst({
    where: {
      id: vehicleId,
      isDeleted: false,
    },
    include: {
      images: {
        orderBy: [{ isPrimary: 'desc' }, { id: 'asc' }],
      },
      ...(isStaff
        ? {
            maintenances: {
              orderBy: [{ startDate: 'desc' }, { id: 'desc' }],
            },
          }
        : {}),
    },
  });

  if (!vehicle) {
    throw new AppError('Vehicle not found', 404);
  }

  return formatVehicle(vehicle);
}

/**
 * Updates vehicle details and optionally appends uploaded images.
 * Updating rentalPrice does not alter any future booking price snapshots.
 *
 * @param {number} vehicleId
 * @param {object} data
 * @param {Array<object>} [uploadedImages=[]]
 * @returns {Promise<object>}
 */
async function updateVehicle(vehicleId, data, uploadedImages = []) {
  const existing = await prisma.vehicle.findFirst({
    where: { id: vehicleId, isDeleted: false },
    select: { id: true, registrationNumber: true, image: true },
  });

  if (!existing) {
    throw new AppError('Vehicle not found', 404);
  }

  if (data.registrationNumber && data.registrationNumber !== existing.registrationNumber) {
    const duplicate = await prisma.vehicle.findUnique({
      where: { registrationNumber: data.registrationNumber },
      select: { id: true },
    });

    if (duplicate && duplicate.id !== vehicleId) {
      throw new AppError('A vehicle with this registration number already exists', 409);
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
    const updateData = { ...data };
    if (!existing.image && uploadedImages.length > 0) {
      updateData.image = uploadedImages[0].imageUrl;
    }

    await tx.vehicle.update({
      where: { id: vehicleId },
      data: updateData,
    });

    if (uploadedImages.length > 0) {
      const hasPrimary = Boolean(existing.image);
      await tx.vehicleImage.createMany({
        data: uploadedImages.map((img, index) => ({
          vehicleId,
          imageUrl: img.imageUrl,
          fileName: img.fileName,
          mimeType: img.mimeType,
          sizeBytes: img.sizeBytes,
          isPrimary: !hasPrimary && index === 0,
        })),
      });
    }

    return tx.vehicle.findUnique({
      where: { id: vehicleId },
      include: {
        images: {
          orderBy: [{ isPrimary: 'desc' }, { id: 'asc' }],
        },
      },
    });
  });

  return formatVehicle(updated);
}

/**
 * Attaches one or more uploaded images to an existing vehicle.
 *
 * @param {number} vehicleId
 * @param {Array<object>} uploadedImages
 * @returns {Promise<object>}
 */
async function addVehicleImages(vehicleId, uploadedImages) {
  if (!Array.isArray(uploadedImages) || uploadedImages.length === 0) {
    throw new AppError('Please upload at least one valid image (JPG, JPEG, PNG, or WEBP)', 400);
  }

  const existing = await prisma.vehicle.findFirst({
    where: { id: vehicleId, isDeleted: false },
    select: { id: true, image: true },
  });

  if (!existing) {
    throw new AppError('Vehicle not found', 404);
  }

  const updated = await prisma.$transaction(async (tx) => {
    const hasPrimary = Boolean(existing.image);

    await tx.vehicleImage.createMany({
      data: uploadedImages.map((img, index) => ({
        vehicleId,
        imageUrl: img.imageUrl,
        fileName: img.fileName,
        mimeType: img.mimeType,
        sizeBytes: img.sizeBytes,
        isPrimary: !hasPrimary && index === 0,
      })),
    });

    if (!hasPrimary) {
      await tx.vehicle.update({
        where: { id: vehicleId },
        data: { image: uploadedImages[0].imageUrl },
      });
    }

    return tx.vehicle.findUnique({
      where: { id: vehicleId },
      include: {
        images: {
          orderBy: [{ isPrimary: 'desc' }, { id: 'asc' }],
        },
      },
    });
  });

  return formatVehicle(updated);
}

/**
 * Updates vehicle status while preventing bypassing active maintenance records.
 *
 * @param {number} vehicleId
 * @param {string} status
 * @returns {Promise<object>}
 */
async function updateVehicleStatus(vehicleId, status) {
  const existing = await prisma.vehicle.findFirst({
    where: { id: vehicleId, isDeleted: false },
    select: { id: true, status: true },
  });

  if (!existing) {
    throw new AppError('Vehicle not found', 404);
  }

  if (status === 'AVAILABLE') {
    const activeMaintenance = await prisma.vehicleMaintenance.findFirst({
      where: {
        vehicleId,
        status: 'IN_PROGRESS',
      },
      select: { id: true },
    });

    if (activeMaintenance) {
      throw new AppError(
        'Complete active maintenance before setting vehicle status to AVAILABLE',
        400
      );
    }
  }

  const updated = await prisma.vehicle.update({
    where: { id: vehicleId },
    data: { status },
    include: {
      images: {
        orderBy: [{ isPrimary: 'desc' }, { id: 'asc' }],
      },
    },
  });

  return formatVehicle(updated);
}

/**
 * Safely deletes a vehicle. Uses soft deletion if historical records exist so
 * maintenance/booking/payment history is never destroyed.
 *
 * @param {number} vehicleId
 * @returns {Promise<{ deletionType: 'soft' | 'hard', message: string }>}
 */
async function deleteVehicle(vehicleId) {
  const existing = await prisma.vehicle.findFirst({
    where: { id: vehicleId, isDeleted: false },
    include: {
      images: {
        select: { fileName: true },
      },
      _count: {
        select: {
          maintenances: true,
          bookings: true,
        },
      },
    },
  });

  if (!existing) {
    throw new AppError('Vehicle not found', 404);
  }

  if (existing._count.maintenances > 0 || existing._count.bookings > 0) {
    await prisma.vehicle.update({
      where: { id: vehicleId },
      data: {
        isDeleted: true,
        deletedAt: new Date(),
        status: 'INACTIVE',
      },
    });

    return {
      deletionType: 'soft',
      message: 'Vehicle has existing history records and was safely archived (soft deleted)',
    };
  }

  await prisma.vehicle.delete({
    where: { id: vehicleId },
  });

  await cleanupUploadedFiles(
    (existing.images || []).map((img) => ({
      path: path.join(VEHICLE_UPLOAD_DIR, img.fileName),
    }))
  );

  return {
    deletionType: 'hard',
    message: 'Vehicle deleted successfully',
  };
}

module.exports = {
  formatVehicle,
  createVehicle,
  listVehicles,
  getVehicleById,
  updateVehicle,
  addVehicleImages,
  updateVehicleStatus,
  deleteVehicle,
};
