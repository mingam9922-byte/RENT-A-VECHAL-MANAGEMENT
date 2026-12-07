const { prisma } = require('../config/database');
const AppError = require('../utils/appError');
const { formatVehicle } = require('./vehicle.service');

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

module.exports = {
  handleVehicleMaintenance,
  getMaintenanceHistory,
};
