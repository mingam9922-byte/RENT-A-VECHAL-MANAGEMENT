export function formatCurrency(amount) {
  const numericAmount = Number(amount);
  if (Number.isNaN(numericAmount)) return '₹0';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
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
  return vehicle.image || vehicle.imageUrl || '';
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

  const primaryField = vehicle.image || vehicle.imageUrl;
  if (primaryField && !urls.includes(primaryField)) {
    urls.unshift(primaryField);
  }

  return urls;
}
