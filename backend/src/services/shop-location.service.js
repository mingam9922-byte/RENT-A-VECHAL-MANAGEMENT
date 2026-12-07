const env = require('../config/environment');
const { prisma } = require('../config/database');
const { recordAdminAudit } = require('./audit-log.service');

function formatShopLocation(loc) {
  const lat = Number(loc.latitude);
  const lng = Number(loc.longitude);
  return {
    id: loc.id,
    shopName: loc.shopName,
    address: loc.address,
    latitude: lat,
    longitude: lng,
    directionsUrl: `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`,
    googleMapsConfigured: Boolean(env.operations.googleMapsApiKey),
    updatedAt: loc.updatedAt,
  };
}

/**
 * Retrieves the single rental shop's location (or configured environment default).
 * Never exposes private server-side keys.
 */
async function getShopLocation() {
  const existing = await prisma.shopLocation.findFirst({
    orderBy: { id: 'asc' },
  });

  if (existing) {
    return formatShopLocation(existing);
  }

  return formatShopLocation({
    id: 1,
    shopName: env.operations.defaultShopName,
    address: env.operations.defaultShopAddress,
    latitude: env.operations.defaultShopLatitude,
    longitude: env.operations.defaultShopLongitude,
    updatedAt: null,
  });
}

/**
 * Updates the single rental shop's location (ADMIN only) and records an audit entry.
 */
async function updateShopLocation({ adminId, shopName, address, latitude, longitude }) {
  const current = await getShopLocation();

  const nextData = {
    shopName: shopName !== undefined ? shopName : current.shopName,
    address: address !== undefined ? address : current.address,
    latitude: latitude !== undefined ? Number(latitude).toFixed(7) : Number(current.latitude).toFixed(7),
    longitude: longitude !== undefined ? Number(longitude).toFixed(7) : Number(current.longitude).toFixed(7),
    updatedByAdminId: adminId,
  };

  const saved = await prisma.$transaction(async (tx) => {
    const existing = await tx.shopLocation.findFirst({ orderBy: { id: 'asc' } });
    const record = existing
      ? await tx.shopLocation.update({
          where: { id: existing.id },
          data: nextData,
        })
      : await tx.shopLocation.create({
          data: nextData,
        });

    await recordAdminAudit(tx, {
      userId: adminId,
      userRole: 'ADMIN',
      action: 'SHOP_LOCATION_UPDATED',
      module: 'SHOP_LOCATION',
      entityId: record.id,
      description: `Updated single rental shop location to ${record.shopName} (${record.latitude}, ${record.longitude})`,
    });

    return record;
  });

  return formatShopLocation(saved);
}

module.exports = {
  getShopLocation,
  updateShopLocation,
};
