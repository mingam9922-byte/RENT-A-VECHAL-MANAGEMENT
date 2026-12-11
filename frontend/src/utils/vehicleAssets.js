/**
 * Verified local photograph mapping for the 6 agreed Indian two-wheeler models.
 * Photos live under frontend/public/images/vehicles/ (served at /images/vehicles/... in dev & prod).
 *
 * Never returns a different model's photo for an unmatched model; unmatched models fall back to
 * the neutral "Image coming soon" state in <VehicleImage />.
 */

export const VERIFIED_VEHICLE_PHOTOS = [
  {
    slug: 'royal-enfield-classic-350',
    brand: 'royal enfield',
    modelKeywords: ['classic 350', 'classic-350'],
    imageUrl: '/images/vehicles/royal-enfield-classic-350.jpg',
    alt: 'Royal Enfield Classic 350 motorcycle',
  },
  {
    slug: 'bajaj-pulsar-150',
    brand: 'bajaj',
    modelKeywords: ['pulsar 150', 'pulsar-150'],
    imageUrl: '/images/vehicles/bajaj-pulsar-150.jpg',
    alt: 'Bajaj Pulsar 150 motorcycle',
  },
  {
    slug: 'hero-splendor-plus',
    brand: 'hero',
    modelKeywords: ['splendor plus', 'splendor+', 'splendor-plus'],
    imageUrl: '/images/vehicles/hero-splendor-plus.jpg',
    alt: 'Hero Splendor Plus motorcycle',
  },
  {
    slug: 'tvs-apache-rtr-160',
    brand: 'tvs',
    modelKeywords: ['apache rtr 160', 'apache-rtr-160', 'apache 160'],
    imageUrl: '/images/vehicles/tvs-apache-rtr-160.jpg',
    alt: 'TVS Apache RTR 160 motorcycle',
  },
  {
    slug: 'honda-activa-6g',
    brand: 'honda',
    modelKeywords: ['activa 6g', 'activa-6g'],
    imageUrl: '/images/vehicles/honda-activa-6g.jpg',
    alt: 'Honda Activa 6G scooter',
  },
  {
    slug: 'tvs-jupiter-125',
    brand: 'tvs',
    modelKeywords: ['jupiter 125', 'jupiter-125', 'jupiter'],
    imageUrl: '/images/vehicles/tvs-jupiter-125.jpg',
    alt: 'TVS Jupiter scooter',
  },
];

export const VEHICLE_CATEGORY_IMAGES = {
  BIKE: {
    imageUrl: '/images/vehicles/royal-enfield-classic-350.jpg',
    alt: 'Royal Enfield Classic 350 Indian motorcycle',
  },
  SCOOTER: {
    imageUrl: '/images/vehicles/honda-activa-6g.jpg',
    alt: 'Honda Activa 6G Indian scooter',
  },
};

/**
 * Resolves a verified local image URL strictly matching an existing agreed Indian model.
 *
 * @param {object} vehicle
 * @returns {string}
 */
export function resolveVerifiedVehiclePhoto(vehicle) {
  if (!vehicle || typeof vehicle !== 'object') return '';
  const combined = `${vehicle.brand || ''} ${vehicle.model || ''} ${vehicle.vehicleName || vehicle.name || ''}`
    .toLowerCase()
    .trim();

  if (!combined) return '';

  const match = VERIFIED_VEHICLE_PHOTOS.find((entry) => {
    const brandMatched = combined.includes(entry.brand);
    const modelMatched = entry.modelKeywords.some((kw) => combined.includes(kw));
    return brandMatched && modelMatched;
  });

  return match ? match.imageUrl : '';
}
