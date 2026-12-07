const { prisma } = require('../config/database');
const AppError = require('../utils/appError');
const { formatVehicle } = require('./vehicle.service');
const { toPaise, paiseToDecimalString } = require('./payment-calculation.service');
const { recordAdminAudit } = require('./audit-log.service');
const notificationService = require('./notification.service');

/**
 * Starts or completes vehicle maintenance while maintaining a full maintenance history.
 *
 * @param {number} vehicleId
 * @param {{ action: 'START' | 'COMPLETE', description?: string, startDate?: Date, completionDate?: Date }} payload
 * @returns {Promise<{ vehicle: object, maintenance: object }>}
 */
async function handleVehicleMaintenance(vehicleId, { action, description, startDate, completionDate }) {
  const vehicle = await prisma.vehicle.findFirst({
    where: { id: vehicleId, isDeleted: false },
    select: { id: true, status: true },
  });

  if (!vehicle) {
    throw new AppError('Vehicle not found', 404);
  }

  if (action === 'START') {
    if (vehicle.status === 'RENTED') {
      throw new AppError('Cannot mark a currently rented vehicle under maintenance', 400);
    }

    const activeRecord = await prisma.vehicleMaintenance.findFirst({
      where: { vehicleId, status: 'IN_PROGRESS' },
      select: { id: true },
    });

    if (activeRecord) {
      throw new AppError('Vehicle already has an active maintenance record in progress', 409);
    }

    const effectiveStartDate = startDate || new Date();

    const result = await prisma.$transaction(async (tx) => {
      const maintenance = await tx.vehicleMaintenance.create({
        data: {
          vehicleId,
          description,
          startDate: effectiveStartDate,
          status: 'IN_PROGRESS',
        },
      });

      const updatedVehicle = await tx.vehicle.update({
        where: { id: vehicleId },
        data: {
          status: 'MAINTENANCE',
          maintenanceDescription: description,
        },
        include: {
          images: {
            orderBy: [{ isPrimary: 'desc' }, { id: 'asc' }],
          },
        },
      });

      return { updatedVehicle, maintenance };
    });

    return {
      vehicle: formatVehicle(result.updatedVehicle),
      maintenance: result.maintenance,
    };
  }

  // action === 'COMPLETE'
  const activeMaintenance = await prisma.vehicleMaintenance.findFirst({
    where: { vehicleId, status: 'IN_PROGRESS' },
    orderBy: [{ startDate: 'desc' }, { id: 'desc' }],
  });

  if (!activeMaintenance) {
    throw new AppError('No active maintenance record found for this vehicle', 400);
  }

  const effectiveCompletionDate = completionDate || new Date();
  if (effectiveCompletionDate < activeMaintenance.startDate) {
    throw new AppError('Completion date cannot be earlier than maintenance start date', 400);
  }

  const nextDescription = description
    ? `${activeMaintenance.description} | Completion note: ${description}`
    : activeMaintenance.description;

  const nextStatus = vehicle.status === 'MAINTENANCE' ? 'AVAILABLE' : vehicle.status;

  const result = await prisma.$transaction(async (tx) => {
    const maintenance = await tx.vehicleMaintenance.update({
      where: { id: activeMaintenance.id },
      data: {
        status: 'COMPLETED',
        completionDate: effectiveCompletionDate,
        description: nextDescription,
      },
    });

    const updatedVehicle = await tx.vehicle.update({
      where: { id: vehicleId },
      data: {
        status: nextStatus,
        maintenanceDescription: null,
      },
      include: {
        images: {
          orderBy: [{ isPrimary: 'desc' }, { id: 'asc' }],
        },
      },
    });

    return { updatedVehicle, maintenance };
  });

  return {
    vehicle: formatVehicle(result.updatedVehicle),
    maintenance: result.maintenance,
  };
}

/**
 * Retrieves complete maintenance history for a vehicle.
 *
 * @param {number} vehicleId
 * @returns {Promise<Array<object>>}
 */
async function getMaintenanceHistory(vehicleId) {
  const vehicle = await prisma.vehicle.findFirst({
    where: { id: vehicleId, isDeleted: false },
    select: { id: true },
  });

  if (!vehicle) {
    throw new AppError('Vehicle not found', 404);
  }

  return prisma.vehicleMaintenance.findMany({
    where: { vehicleId },
    orderBy: [{ startDate: 'desc' }, { id: 'desc' }],
  });
}

/**
 * Admin creates a scheduled or active vehicle maintenance entry without removing history.
 */
async function createAdminMaintenance({
  vehicleId,
  maintenanceType = 'ROUTINE',
  description,
  maintenanceCost = 0,
  maintenanceDate,
  nextMaintenanceDate,
  maintenanceStatus = 'SCHEDULED',
  notes,
  adminId,
}) {
  const vehicle = await prisma.vehicle.findFirst({
    where: { id: vehicleId, isDeleted: false },
    select: { id: true, vehicleName: true, registrationNumber: true, status: true },
  });

  if (!vehicle) {
    throw new AppError('Vehicle not found', 404);
  }

  if (maintenanceStatus === 'IN_PROGRESS' && vehicle.status === 'RENTED') {
    throw new AppError('Cannot mark a currently rented vehicle as IN_PROGRESS maintenance', 400);
  }

  const costPaise = toPaise(maintenanceCost);
  const startDt = maintenanceDate ? new Date(maintenanceDate) : new Date();

  const record = await prisma.$transaction(async (tx) => {
    const created = await tx.vehicleMaintenance.create({
      data: {
        vehicleId,
        maintenanceType,
        description,
        maintenanceCost: paiseToDecimalString(costPaise),
        maintenanceDate: startDt,
        nextMaintenanceDate: nextMaintenanceDate ? new Date(nextMaintenanceDate) : null,
        startDate: startDt,
        completionDate: maintenanceStatus === 'COMPLETED' ? new Date() : null,
        status: maintenanceStatus,
        notes: notes || null,
      },
      include: {
        vehicle: { select: { id: true, vehicleName: true, registrationNumber: true, status: true } },
      },
    });

    if (maintenanceStatus === 'IN_PROGRESS') {
      await tx.vehicle.update({
        where: { id: vehicleId },
        data: { status: 'MAINTENANCE', maintenanceDescription: description },
      });
    }

    await recordAdminAudit(tx, {
      userId: adminId,
      userRole: 'ADMIN',
      action: 'MAINTENANCE_CREATED',
      module: 'MAINTENANCE',
      entityId: created.id,
      description: `Created ${maintenanceStatus} maintenance (${maintenanceType}) for ${vehicle.vehicleName}`,
    });

    return created;
  });

  await notificationService.notifyRoleUsers('SHOPKEEPER', {
    title: 'Vehicle Maintenance Scheduled/Updated',
    message: `${vehicle.vehicleName} (${vehicle.registrationNumber}) maintenance status: ${maintenanceStatus}.`,
    notificationType: 'VEHICLE_MAINTENANCE',
  });

  return {
    ...record,
    maintenanceCost: Number(record.maintenanceCost || 0),
    maintenanceStatus: record.status,
  };
}

/**
 * Admin lists maintenance records with optional vehicle and status filters.
 */
async function listAdminMaintenance({ status, vehicleId, page = 1, limit = 10 }) {
  const where = {};
  if (status) where.status = status;
  if (vehicleId) where.vehicleId = vehicleId;

  const skip = (page - 1) * limit;
  const [total, rows] = await Promise.all([
    prisma.vehicleMaintenance.count({ where }),
    prisma.vehicleMaintenance.findMany({
      where,
      skip,
      take: limit,
      orderBy: [{ maintenanceDate: 'desc' }, { id: 'desc' }],
      include: {
        vehicle: { select: { id: true, vehicleName: true, registrationNumber: true, status: true } },
      },
    }),
  ]);

  return {
    maintenances: rows.map((m) => ({
      ...m,
      maintenanceCost: Number(m.maintenanceCost || 0),
      maintenanceStatus: m.status,
    })),
    pagination: {
      page,
      limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / limit),
    },
  };
}

/**
 * Admin updates maintenance status/details and restores vehicle availability only when completed
 * and no other IN_PROGRESS maintenance remains.
 */
async function updateAdminMaintenance({
  maintenanceId,
  maintenanceStatus,
  description,
  maintenanceCost,
  nextMaintenanceDate,
  notes,
  restoreVehicleAvailability = true,
  adminId,
}) {
  const existing = await prisma.vehicleMaintenance.findUnique({
    where: { id: maintenanceId },
    include: { vehicle: true },
  });

  if (!existing) {
    throw new AppError('Maintenance record not found', 404);
  }

  if (maintenanceStatus === 'IN_PROGRESS' && existing.vehicle?.status === 'RENTED') {
    throw new AppError('Cannot start maintenance on a currently rented vehicle', 400);
  }

  const updateData = {};
  if (maintenanceStatus !== undefined) updateData.status = maintenanceStatus;
  if (description !== undefined) updateData.description = description;
  if (maintenanceCost !== undefined) {
    updateData.maintenanceCost = paiseToDecimalString(toPaise(maintenanceCost));
  }
  if (nextMaintenanceDate !== undefined) {
    updateData.nextMaintenanceDate = nextMaintenanceDate ? new Date(nextMaintenanceDate) : null;
  }
  if (notes !== undefined) updateData.notes = notes;
  if (maintenanceStatus === 'COMPLETED') {
    updateData.completionDate = new Date();
  }

  const updated = await prisma.$transaction(async (tx) => {
    const saved = await tx.vehicleMaintenance.update({
      where: { id: maintenanceId },
      data: updateData,
      include: {
        vehicle: { select: { id: true, vehicleName: true, registrationNumber: true, status: true } },
      },
    });

    if (maintenanceStatus === 'IN_PROGRESS') {
      await tx.vehicle.update({
        where: { id: existing.vehicleId },
        data: {
          status: 'MAINTENANCE',
          maintenanceDescription: saved.description,
        },
      });
    } else if (maintenanceStatus === 'COMPLETED' && restoreVehicleAvailability) {
      const otherActive = await tx.vehicleMaintenance.findFirst({
        where: {
          vehicleId: existing.vehicleId,
          status: 'IN_PROGRESS',
          id: { not: maintenanceId },
        },
        select: { id: true },
      });

      if (!otherActive && existing.vehicle?.status === 'MAINTENANCE') {
        await tx.vehicle.update({
          where: { id: existing.vehicleId },
          data: { status: 'AVAILABLE', maintenanceDescription: null },
        });
      }
    }

    await recordAdminAudit(tx, {
      userId: adminId,
      userRole: 'ADMIN',
      action: 'MAINTENANCE_UPDATED',
      module: 'MAINTENANCE',
      entityId: saved.id,
      description: `Updated maintenance #${saved.id} to status ${saved.status}`,
    });

    return saved;
  });

  return {
    ...updated,
    maintenanceCost: Number(updated.maintenanceCost || 0),
    maintenanceStatus: updated.status,
  };
}

module.exports = {
  handleVehicleMaintenance,
  getMaintenanceHistory,
  createAdminMaintenance,
  listAdminMaintenance,
  updateAdminMaintenance,
};
