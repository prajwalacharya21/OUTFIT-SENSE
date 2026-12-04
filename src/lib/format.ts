/**
 * Format integer paise as Indian Rupees (INR) using en-IN grouping.
 * Always operate in integer paise for monetary math before formatting.
 */
export function formatInrFromPaise(paise: number): string {
  if (!Number.isFinite(paise) || !Number.isInteger(paise)) {
    throw new RangeError(`Expected integer paise value, received: ${String(paise)}`);
  }

  const rupees = paise / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: paise % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(rupees);
}
