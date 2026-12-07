const env = require('../config/environment');
const { toPaise, paiseToDecimalString } = require('./payment-calculation.service');

/**
 * Resolves the configured minimum retained fuel volume (default 500 ml).
 *
 * @param {import('@prisma/client').PrismaClient | object} db
 * @returns {Promise<number>}
 */
async function getMinimumRetainedFuelMl(db) {
  if (db.systemSetting && typeof db.systemSetting.findUnique === 'function') {
    const setting = await db.systemSetting.findUnique({
      where: { key: 'MIN_RETAINED_FUEL_ML' },
    });
    if (setting && Number.isInteger(Number(setting.value))) {
      return Number(setting.value);
    }
  }
  return env.operations.minRetainedFuelMl;
}

/**
 * Records a manual fuel adjustment entry during vehicle return.
 * Never automatically charges the customer.
 *
 * @param {import('@prisma/client').PrismaClient | object} db
 * @param {{
 *   handoverId: number,
 *   bookingId: number,
 *   shopkeeperId: number,
 *   pickupFuelLevel: string,
 *   returnFuelLevel: string,
 *   estimatedDifferenceMl?: number | null,
 *   compensationAmount?: number | string,
 *   adjustmentReason?: string
 * }} params
 */
async function recordFuelAdjustment(
  db,
  {
    handoverId,
    bookingId,
    shopkeeperId,
    pickupFuelLevel,
    returnFuelLevel,
    estimatedDifferenceMl = null,
    compensationAmount = 0,
    adjustmentReason,
  }
) {
  const minimumRetainedFuelMl = await getMinimumRetainedFuelMl(db);
  const compensationPaise = toPaise(compensationAmount);

  const created = await db.fuelAdjustment.create({
    data: {
      handoverId,
      bookingId,
      recordedByShopkeeperId: shopkeeperId,
      pickupFuelLevel,
      returnFuelLevel,
      estimatedDifferenceMl,
      minimumRetainedFuelMl,
      compensationAmount: paiseToDecimalString(compensationPaise),
      adjustmentReason:
        adjustmentReason ||
        `Manual fuel record on return (${minimumRetainedFuelMl} ml minimum retained policy)`,
    },
  });

  return {
    ...created,
    compensationAmount: Number(created.compensationAmount),
  };
}

module.exports = {
  getMinimumRetainedFuelMl,
  recordFuelAdjustment,
};
