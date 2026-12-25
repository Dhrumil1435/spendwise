/**
 * Integer-paise monetary helpers for SpendWise (1 INR = 100 paise).
 * Eliminates floating-point drift across balances, transfers, and budgets.
 */

export function rupeesToPaise(amount) {
  if (amount === '' || amount === null || amount === undefined) return 0;
  const parsed = Number(amount);
  if (!Number.isFinite(parsed)) return 0;
  return Math.round(parsed * 100);
}

export function paiseToRupees(paise) {
  const value = Number(paise) || 0;
  return value / 100;
}

export function formatCurrency(paise, { currency = 'INR', showDecimals = true } = {}) {
  const rupees = paiseToRupees(paise);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    minimumFractionDigits: showDecimals && paise % 100 !== 0 ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(rupees);
}
