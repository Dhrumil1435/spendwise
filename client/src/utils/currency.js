/**
 * Integer-paise monetary helpers for SpendWise (1 INR = 100 paise).
 * Re-exported from @spendwise/finance-core so web and native mobile share identical arithmetic.
 */
export {
  rupeesToPaise,
  paiseToRupees,
  formatCurrency,
  computeAccountSummary,
  computeMonthlyReport,
  computeBudgetMetrics,
  computeYearlyReport,
} from '../../../packages/finance-core/src/index.js';
