const { prisma } = require('../config/database');
const { getShopDateUtcRange, parseApiDateTimeToUtc } = require('../utils/datetime');

/**
 * Records an immutable AdminAuditLog entry.
 *
 * @param {import('@prisma/client').PrismaClient | object} db
 * @param {{
 *   userId?: number | null,
 *   userRole?: string | null,
 *   action: string,
 *   module: string,
 *   entityId?: number | null,
 *   description: string
 * }} entry
 */
async function recordAdminAudit(
  db = prisma,
  { userId = null, userRole = null, action, module, entityId = null, description }
) {
  if (!db || !db.adminAuditLog || typeof db.adminAuditLog.create !== 'function') {
    return null;
  }

  return db.adminAuditLog.create({
    data: {
      userId,
      userRole,
      action,
      module,
      entityId,
      description,
    },
  });
}

/**
 * Queries immutable AdminAuditLog entries with date, user, action, and module filters.
 */
async function listAdminAuditLogs({
  startDate,
  endDate,
  userId,
  action,
  module,
  page = 1,
  limit = 20,
}) {
  const where = {};

  if (userId) where.userId = userId;
  if (action) where.action = { contains: action };
  if (module) where.module = module.toUpperCase();

  if (startDate || endDate) {
    where.createdAt = {};
    if (startDate) {
      const range = getShopDateUtcRange(startDate);
      where.createdAt.gte = range ? range.startUtc : parseApiDateTimeToUtc(startDate);
    }
    if (endDate) {
      const range = getShopDateUtcRange(endDate);
      where.createdAt.lte = range ? range.endUtc : parseApiDateTimeToUtc(endDate);
    }
  }

  const skip = (page - 1) * limit;
  const [total, rows] = await Promise.all([
    prisma.adminAuditLog.count({ where }),
    prisma.adminAuditLog.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        user: {
          select: { id: true, fullName: true, email: true, role: true },
        },
      },
    }),
  ]);

  return {
    logs: rows,
    pagination: {
      page,
      limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / limit),
    },
  };
}

module.exports = {
  recordAdminAudit,
  listAdminAuditLogs,
};
