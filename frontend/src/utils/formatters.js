import { resolveVerifiedVehiclePhoto } from './vehicleAssets';

export function formatCurrency(amount, { decimals = 0 } = {}) {
  const numericAmount = Number(amount);
  if (Number.isNaN(numericAmount)) return '₹0';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals === 0 ? 0 : 2,
  }).format(numericAmount);
}

export function formatCurrencyExact(amount) {
  const numericAmount = Number(amount);
  if (Number.isNaN(numericAmount)) return '₹0.00';
  const hasFraction = Math.abs(numericAmount % 1) > 0.001;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(numericAmount);
}

export function formatEnumLabel(value) {
  if (!value || typeof value !== 'string') return '';
  return value
    .toLowerCase()
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export function formatRentalUnit(rentalDuration) {
  if (rentalDuration === 'HOURLY') return 'hour';
  if (rentalDuration === 'DAILY') return 'day';
  return rentalDuration ? rentalDuration.toLowerCase() : 'day';
}

export function getVehiclePrimaryImage(vehicle) {
  if (!vehicle) return '';
  if (Array.isArray(vehicle.images) && vehicle.images.length > 0) {
    const primary = vehicle.images.find((img) => img.isPrimary) || vehicle.images[0];
    if (primary?.imageUrl) return primary.imageUrl;
  }
  return vehicle.image || vehicle.imageUrl || resolveVerifiedVehiclePhoto(vehicle) || '';
}

export function getVehicleGalleryImages(vehicle) {
  if (!vehicle) return [];
  const urls = [];

  if (Array.isArray(vehicle.images)) {
    vehicle.images.forEach((img) => {
      if (img?.imageUrl && !urls.includes(img.imageUrl)) {
        urls.push(img.imageUrl);
      }
    });
  }

  const primaryField = vehicle.image || vehicle.imageUrl || resolveVerifiedVehiclePhoto(vehicle);
  if (primaryField && !urls.includes(primaryField)) {
    urls.unshift(primaryField);
  }

  return urls;
}

/**
 * Formats an ISO/Date string in Asia/Kolkata shop time cleanly for display.
 */
export function formatShopDateTime(dateInput) {
  if (!dateInput) return '—';
  const parsed = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(parsed.getTime())) return String(dateInput);

  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(parsed);
}

/**
 * Combines YYYY-MM-DD and HH:mm into a shop-timezone (+05:30) ISO string matching backend expectations.
 */
export function combineShopDateTimeIso(dateStr, timeStr) {
  if (!dateStr || !timeStr) return '';
  return `${dateStr}T${timeStr}:00+05:30`;
}

/**
 * Returns today's YYYY-MM-DD date string in Asia/Kolkata timezone.
 */
export function getTodayShopDateString() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const map = {};
  parts.forEach((p) => {
    if (p.type !== 'literal') map[p.type] = p.value;
  });
  return `${map.year}-${map.month}-${map.day}`;
}

/**
 * Estimates rental duration units and base rental total matching backend calculateRentalBreakdown logic.
 * Final checkout GST & grand total are ALWAYS determined authoritatively by the backend.
 */
export function estimateRentalCharge({
  pickupIso,
  returnIso,
  rentalDuration = 'DAILY',
  unitPrice = 0,
}) {
  if (!pickupIso || !returnIso) return null;
  const start = new Date(pickupIso);
  const end = new Date(returnIso);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;

  const diffMs = end.getTime() - start.getTime();
  if (diffMs <= 0) return null;

  const unitMs = rentalDuration === 'HOURLY' ? 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
  const durationUnits = Math.max(1, Math.ceil(diffMs / unitMs));
  const totalHours = Number((diffMs / (60 * 60 * 1000)).toFixed(2));
  const unitPaise = Math.round(Number(unitPrice || 0) * 100);
  const baseRentalPaise = durationUnits * unitPaise;

  return {
    durationUnits,
    totalHours,
    rentalDuration,
    baseRentalAmount: baseRentalPaise / 100,
  };
}
