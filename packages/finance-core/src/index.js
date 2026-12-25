/**
 * Shared SpendWise financial domain constants, integer-paise arithmetic,
 * accounting aggregations, and brand design tokens.
 * Used across Web (client), Native Mobile (mobile), and Backend (server).
 */

export const ACCOUNT_TYPES = ['bank', 'cash', 'wallet', 'credit_card', 'investment', 'savings', 'other'];
export const TRANSACTION_TYPES = ['income', 'expense', 'transfer'];
export const PAYMENT_METHODS = [
  'cash',
  'upi',
  'debit_card',
  'credit_card',
  'net_banking',
  'bank_transfer',
  'other',
];

export const BRAND_COLORS = {
  primary: '#059669',
  primaryDark: '#10B981',
  primaryHover: '#047857',
  secondary: '#0F172A',
  accent: '#4F46E5',
  accentDark: '#6366F1',
  income: '#059669',
  expense: '#E11D48',
  transfer: '#4F46E5',
  warning: '#D97706',
  light: {
    bg: '#F8FAFC',
    surface: '#FFFFFF',
    elevated: '#F1F5F9',
    border: '#E2E8F0',
    text: '#0F172A',
    textMuted: '#64748B',
  },
  dark: {
    bg: '#090D16',
    surface: '#111827',
    elevated: '#1E293B',
    border: '#1F2937',
    text: '#F8FAFC',
    textMuted: '#94A3B8',
  },
};

const CURRENCY_LOCALES = {
  INR: { locale: 'en-IN', symbol: '₹' },
  USD: { locale: 'en-US', symbol: '$' },
  EUR: { locale: 'en-IE', symbol: '€' },
  GBP: { locale: 'en-GB', symbol: '£' },
};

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
  const numericPaise = Math.round(Number(paise) || 0);
  const rupees = numericPaise / 100;
  const cfg = CURRENCY_LOCALES[currency] || CURRENCY_LOCALES.INR;

  try {
    return new Intl.NumberFormat(cfg.locale, {
      style: 'currency',
      currency,
      minimumFractionDigits: showDecimals && numericPaise % 100 !== 0 ? 2 : 0,
      maximumFractionDigits: showDecimals ? 2 : 0,
    }).format(rupees);
  } catch {
    const absFormatted = Math.abs(rupees).toFixed(numericPaise % 100 !== 0 ? 2 : 0);
    return `${numericPaise < 0 ? '-' : ''}${cfg.symbol}${absFormatted}`;
  }
}

export function getTransactionBalanceDeltas(tx) {
  const deltas = {};
  const add = (id, delta) => {
    if (!id) return;
    const key = String(id);
    deltas[key] = (deltas[key] || 0) + delta;
  };
  const srcId = typeof tx.accountId === 'object' && tx.accountId ? tx.accountId._id || tx.accountId.id : tx.accountId;
  const dstId =
    typeof tx.destinationAccountId === 'object' && tx.destinationAccountId
      ? tx.destinationAccountId._id || tx.destinationAccountId.id
      : tx.destinationAccountId;

  if (tx.type === 'income') {
    add(srcId, tx.amountPaise);
  } else if (tx.type === 'expense') {
    add(srcId, -tx.amountPaise);
  } else if (tx.type === 'transfer') {
    add(srcId, -tx.amountPaise);
    add(dstId, tx.amountPaise);
  }
  return deltas;
}

export function computeAccountSummary(accounts = []) {
  let spendingBalancePaise = 0;
  let investmentBalancePaise = 0;
  let activeCount = 0;

  for (const acc of accounts) {
    if (acc.isArchived) continue;
    activeCount += 1;
    if (acc.isInvestmentAccount || acc.type === 'investment') {
      investmentBalancePaise += Number(acc.currentBalancePaise) || 0;
    } else {
      spendingBalancePaise += Number(acc.currentBalancePaise) || 0;
    }
  }

  return {
    spendingBalancePaise,
    investmentBalancePaise,
    totalNetWorthPaise: spendingBalancePaise + investmentBalancePaise,
    activeCount,
  };
}

/**
 * Computes monthly totals, category breakdown, account breakdown, and payment method breakdown
 * directly from transaction records, strictly excluding transfers from income & expense totals.
 */
export function computeMonthlyReport(transactions = [], monthStr, accounts = []) {
  const accountLookup = new Map();
  for (const acc of accounts) {
    const id = String(acc._id || acc.id);
    accountLookup.set(id, acc);
  }

  let totalIncomePaise = 0;
  let totalExpensesPaise = 0;
  const categoryMap = new Map();
  const accountMap = new Map();
  const methodMap = new Map();
  const dailyMap = new Map();

  for (const tx of transactions) {
    if (tx.isDeleted) continue;
    const d = new Date(tx.date);
    if (Number.isNaN(d.getTime())) continue;
    const txMonth = d.toISOString().slice(0, 7);
    if (txMonth !== monthStr) continue;

    const amt = Number(tx.amountPaise) || 0;
    if (tx.type === 'income') {
      totalIncomePaise += amt;
    } else if (tx.type === 'expense') {
      totalExpensesPaise += amt;
      const cat = tx.categoryName || 'Other';
      const cEntry = categoryMap.get(cat) || { category: cat, totalPaise: 0, count: 0 };
      cEntry.totalPaise += amt;
      cEntry.count += 1;
      categoryMap.set(cat, cEntry);

      const srcId = String(
        typeof tx.accountId === 'object' && tx.accountId ? tx.accountId._id || tx.accountId.id : tx.accountId
      );
      const accObj = typeof tx.accountId === 'object' && tx.accountId ? tx.accountId : accountLookup.get(srcId);
      const aEntry = accountMap.get(srcId) || {
        accountId: srcId,
        accountName: accObj?.name || 'Account',
        color: accObj?.color || '#059669',
        totalPaise: 0,
        count: 0,
      };
      aEntry.totalPaise += amt;
      aEntry.count += 1;
      accountMap.set(srcId, aEntry);

      const method = tx.paymentMethod || 'other';
      const mEntry = methodMap.get(method) || { method, totalPaise: 0, count: 0 };
      mEntry.totalPaise += amt;
      mEntry.count += 1;
      methodMap.set(method, mEntry);

      const dayKey = d.toISOString().slice(0, 10);
      dailyMap.set(dayKey, (dailyMap.get(dayKey) || 0) + amt);
    }
  }

  return {
    month: monthStr,
    totalIncomePaise,
    totalExpensesPaise,
    savingsPaise: totalIncomePaise - totalExpensesPaise,
    categorySpending: Array.from(categoryMap.values()).sort((a, b) => b.totalPaise - a.totalPaise),
    accountExpenses: Array.from(accountMap.values()).sort((a, b) => b.totalPaise - a.totalPaise),
    paymentMethodBreakdown: Array.from(methodMap.values()).sort((a, b) => b.totalPaise - a.totalPaise),
    dailySpendingTrend: Array.from(dailyMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, totalPaise]) => ({ date, day: date.slice(-2), totalPaise })),
  };
}

export function computeBudgetMetrics({
  totalLimitPaise = 200000,
  rolloverAmountPaise = 0,
  rolloverEnabled = false,
  spentPaise = 0,
}) {
  const effectiveLimitPaise = Number(totalLimitPaise) + (rolloverEnabled ? Number(rolloverAmountPaise) || 0 : 0);
  const remainingPaise = effectiveLimitPaise - Number(spentPaise || 0);
  const utilizationPercent =
    effectiveLimitPaise > 0 ? Math.round((Number(spentPaise || 0) / effectiveLimitPaise) * 1000) / 10 : 0;

  return {
    effectiveLimitPaise,
    spentPaise: Number(spentPaise || 0),
    remainingPaise,
    utilizationPercent,
    alertLevel:
      utilizationPercent >= 100 ? 100 : utilizationPercent >= 90 ? 90 : utilizationPercent >= 75 ? 75 : null,
  };
}

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function computeYearlyReport(transactions = [], year) {
  const months = Array.from({ length: 12 }, (_, idx) => ({
    monthNumber: idx + 1,
    month: `${year}-${String(idx + 1).padStart(2, '0')}`,
    label: MONTH_LABELS[idx],
    incomePaise: 0,
    expensePaise: 0,
    savingsPaise: 0,
  }));

  const categoryMap = new Map();

  for (const tx of transactions) {
    if (tx.isDeleted) continue;
    const d = new Date(tx.date);
    if (Number.isNaN(d.getTime()) || d.getUTCFullYear() !== Number(year)) continue;
    const m = months[d.getUTCMonth()];
    const amt = Number(tx.amountPaise) || 0;

    if (tx.type === 'income') m.incomePaise += amt;
    if (tx.type === 'expense') {
      m.expensePaise += amt;
      const cat = tx.categoryName || 'Other';
      const entry = categoryMap.get(cat) || { category: cat, totalPaise: 0, count: 0 };
      entry.totalPaise += amt;
      entry.count += 1;
      categoryMap.set(cat, entry);
    }
  }

  let annualIncomePaise = 0;
  let annualExpensesPaise = 0;
  for (const m of months) {
    m.savingsPaise = m.incomePaise - m.expensePaise;
    annualIncomePaise += m.incomePaise;
    annualExpensesPaise += m.expensePaise;
  }

  const active = months.filter((m) => m.expensePaise > 0);
  const highestSpendingMonth = active.length ? [...active].sort((a, b) => b.expensePaise - a.expensePaise)[0] : null;
  const lowestSpendingMonth = active.length ? [...active].sort((a, b) => a.expensePaise - b.expensePaise)[0] : null;

  return {
    year: Number(year),
    annualIncomePaise,
    annualExpensesPaise,
    annualSavingsPaise: annualIncomePaise - annualExpensesPaise,
    monthlyComparison: months,
    highestSpendingMonth,
    lowestSpendingMonth,
    categoryAnnualSpending: Array.from(categoryMap.values()).sort((a, b) => b.totalPaise - a.totalPaise),
  };
}
