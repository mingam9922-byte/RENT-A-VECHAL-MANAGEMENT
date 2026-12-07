const env = require('../config/environment');
const AppError = require('../utils/appError');

const MONEY_REGEX = /^(-)?(\d+)(?:\.(\d+))?$/;

/**
 * Converts a rupee value (number, numeric string, or Prisma Decimal) into integer paise
 * without floating-point arithmetic.
 *
 * @param {number | string | { toString: () => string }} amountInput
 * @returns {number}
 */
function toPaise(amountInput) {
  if (amountInput === null || amountInput === undefined) {
    throw new AppError('Monetary amount is required', 400);
  }

  const raw = typeof amountInput === 'number' ? amountInput.toFixed(2) : String(amountInput).trim();
  const match = MONEY_REGEX.exec(raw);
  if (!match) {
    throw new AppError('Invalid monetary amount format', 400);
  }

  const sign = match[1] ? -1 : 1;
  const whole = Number(match[2]);
  const fracRaw = match[3] || '';
  const padded = fracRaw.padEnd(3, '0');
  let paiseFraction = Number(padded.slice(0, 2));

  // Half-up rounding if more than 2 decimal places were supplied
  if (Number(padded[2]) >= 5) {
    paiseFraction += 1;
  }

  return sign * (whole * 100 + paiseFraction);
}

/**
 * Formats integer paise into an exact 2-decimal rupee string (e.g., 111800 -> "1118.00").
 *
 * @param {number} paise
 * @returns {string}
 */
function paiseToDecimalString(paise) {
  if (!Number.isInteger(paise)) {
    throw new AppError('Paise value must be an integer', 500);
  }

  const sign = paise < 0 ? '-' : '';
  const abs = Math.abs(paise);
  const whole = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, '0');
  return `${sign}${whole}.${frac}`;
}

/**
 * Converts integer paise to an exact 2-decimal number for API display.
 *
 * @param {number} paise
 * @returns {number}
 */
function paiseToRupees(paise) {
  return Number(paiseToDecimalString(paise));
}

/**
 * Calculates checkout breakdown (rental base, configurable GST, security deposit, and total)
 * using integer paise arithmetic.
 *
 * @param {{
 *   pickupDateTime: Date,
 *   returnDateTime: Date,
 *   rentalDuration: 'HOURLY' | 'DAILY',
 *   unitPrice: number | string,
 *   securityDeposit: number | string,
 *   taxConfig?: { gstEnabled: boolean, gstRateBps: number, gstRatePercent: number, gstApplyOnDeposit: boolean }
 * }} params
 */
function calculateCheckoutBreakdown({
  pickupDateTime,
  returnDateTime,
  rentalDuration,
  unitPrice,
  securityDeposit,
  taxConfig = env.tax,
}) {
  const diffMs = new Date(returnDateTime).getTime() - new Date(pickupDateTime).getTime();
  if (diffMs <= 0) {
    throw new AppError('Return date/time must be later than pickup date/time', 400);
  }

  const unitMs = rentalDuration === 'HOURLY' ? 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
  const durationUnits = Math.max(1, Math.ceil(diffMs / unitMs));

  const unitPricePaise = toPaise(unitPrice);
  const rentalAmountPaise = durationUnits * unitPricePaise;
  const depositAmountPaise = toPaise(securityDeposit);

  const gstBasePaise = taxConfig.gstApplyOnDeposit
    ? rentalAmountPaise + depositAmountPaise
    : rentalAmountPaise;

  const gstAmountPaise = taxConfig.gstEnabled
    ? Math.round((gstBasePaise * taxConfig.gstRateBps) / 10000)
    : 0;

  const totalAmountPaise = rentalAmountPaise + gstAmountPaise + depositAmountPaise;

  return {
    durationUnits,
    gstRatePercent: taxConfig.gstEnabled ? taxConfig.gstRatePercent : 0,
    rentalAmountPaise,
    gstAmountPaise,
    depositAmountPaise,
    totalAmountPaise,
    rentalAmount: paiseToDecimalString(rentalAmountPaise),
    gstAmount: paiseToDecimalString(gstAmountPaise),
    depositAmount: paiseToDecimalString(depositAmountPaise),
    totalAmount: paiseToDecimalString(totalAmountPaise),
  };
}

/**
 * Calculates cancellation refund components (rental, GST adjustment, and 100% deposit)
 * according to the configured tax and cancellation policy.
 *
 * @param {{
 *   rentalAmount: number | string,
 *   gstAmount: number | string,
 *   depositAmount: number | string,
 *   taxConfig?: { cancellationRentalRefundBps: number, cancellationGstRefundPolicy: 'PROPORTIONAL' | 'FULL' | 'NONE' }
 * }} params
 */
function calculateCancellationRefundBreakdown({
  rentalAmount,
  gstAmount,
  depositAmount,
  taxConfig = env.tax,
}) {
  const rentalPaise = toPaise(rentalAmount);
  const gstPaise = toPaise(gstAmount);
  const depositPaise = toPaise(depositAmount);

  const rentalRefundPaise = Math.round(
    (rentalPaise * taxConfig.cancellationRentalRefundBps) / 10000
  );

  let gstAdjustmentPaise = 0;
  if (taxConfig.cancellationGstRefundPolicy === 'FULL') {
    gstAdjustmentPaise = gstPaise;
  } else if (taxConfig.cancellationGstRefundPolicy === 'PROPORTIONAL') {
    gstAdjustmentPaise =
      rentalPaise > 0 ? Math.round((gstPaise * rentalRefundPaise) / rentalPaise) : 0;
  }

  // On eligible cancellation, 100% of the refundable security deposit is returned.
  const depositRefundPaise = depositPaise;
  const totalRefundPaise = rentalRefundPaise + gstAdjustmentPaise + depositRefundPaise;

  return {
    rentalRefundPaise,
    gstAdjustmentPaise,
    depositRefundPaise,
    totalRefundPaise,
    rentalRefundAmount: paiseToDecimalString(rentalRefundPaise),
    gstAdjustmentAmount: paiseToDecimalString(gstAdjustmentPaise),
    depositRefundAmount: paiseToDecimalString(depositRefundPaise),
    totalRefundAmount: paiseToDecimalString(totalRefundPaise),
  };
}

/**
 * Calculates security deposit refund after applying an approved deduction amount.
 *
 * @param {{ originalDeposit: number | string, approvedDeduction?: number | string }} params
 */
function calculateDepositRefundBreakdown({ originalDeposit, approvedDeduction = 0 }) {
  const originalPaise = toPaise(originalDeposit);
  const deductedPaise = toPaise(approvedDeduction);

  if (deductedPaise < 0) {
    throw new AppError('Approved deduction amount cannot be negative', 400);
  }

  if (deductedPaise > originalPaise) {
    throw new AppError(
      'Approved deduction amount cannot exceed the original security deposit',
      400
    );
  }

  const refundablePaise = originalPaise - deductedPaise;

  return {
    originalPaise,
    deductedPaise,
    refundablePaise,
    originalAmount: paiseToDecimalString(originalPaise),
    deductedAmount: paiseToDecimalString(deductedPaise),
    refundableAmount: paiseToDecimalString(refundablePaise),
  };
}

module.exports = {
  toPaise,
  paiseToDecimalString,
  paiseToRupees,
  calculateCheckoutBreakdown,
  calculateCancellationRefundBreakdown,
  calculateDepositRefundBreakdown,
};
