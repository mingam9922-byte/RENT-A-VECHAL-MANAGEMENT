/**
 * Records an immutable entry in FinancialAuditLog.
 *
 * @param {import('@prisma/client').PrismaClient | object} db
 * @param {{
 *   actorUserId?: number | null,
 *   actorRole?: string | null,
 *   action: string,
 *   entityType: string,
 *   entityId: number,
 *   bookingId?: number | null,
 *   amount?: number | string | null,
 *   metadata?: object | null
 * }} entry
 */
async function recordFinancialAudit(
  db,
  { actorUserId = null, actorRole = null, action, entityType, entityId, bookingId = null, amount = null, metadata = null }
) {
  return db.financialAuditLog.create({
    data: {
      actorUserId,
      actorRole,
      action,
      entityType,
      entityId,
      bookingId,
      amount,
      metadata,
    },
  });
}

module.exports = {
  recordFinancialAudit,
};
