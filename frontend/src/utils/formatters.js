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
