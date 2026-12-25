import { describe, it, expect } from 'vitest';
import {
  rupeesToPaise,
  paiseToRupees,
  formatCurrency,
  computeAccountSummary,
  computeMonthlyReport,
  computeBudgetMetrics,
  computeYearlyReport,
} from '../src/index.js';

describe('@spendwise/finance-core shared accounting logic', () => {
  it('handles exact paise arithmetic and formatting', () => {
    expect(rupeesToPaise(19.99)).toBe(1999);
    expect(paiseToRupees(125050)).toBe(1250.5);
    expect(formatCurrency(200000)).toBe('₹2,000');
  });

  it('separates investment accounts from spending balance', () => {
    const summary = computeAccountSummary([
      { _id: '1', type: 'bank', currentBalancePaise: 1000000 },
      { _id: '2', type: 'cash', currentBalancePaise: 500000 },
      { _id: '3', type: 'investment', isInvestmentAccount: true, currentBalancePaise: 2500000 },
      { _id: '4', type: 'bank', isArchived: true, currentBalancePaise: 999999 },
    ]);
    expect(summary.spendingBalancePaise).toBe(1500000);
    expect(summary.investmentBalancePaise).toBe(2500000);
    expect(summary.totalNetWorthPaise).toBe(4000000);
    expect(summary.activeCount).toBe(3);
  });

  it('computes monthly, budget, and yearly metrics excluding transfers', () => {
    const txs = [
      { type: 'income', amountPaise: 2000000, accountId: 'a1', date: '2026-12-01T10:00:00Z' },
      { type: 'expense', amountPaise: 125000, accountId: 'a1', categoryName: 'Food', paymentMethod: 'upi', date: '2026-12-05T10:00:00Z' },
      { type: 'transfer', amountPaise: 100000, accountId: 'a1', destinationAccountId: 'a2', date: '2026-12-06T10:00:00Z' },
      { type: 'expense', amountPaise: 50000, accountId: 'a2', categoryName: 'Travel', paymentMethod: 'cash', date: '2026-11-10T10:00:00Z' },
    ];

    const monthly = computeMonthlyReport(txs, '2026-12');
    expect(monthly.totalIncomePaise).toBe(2000000);
    expect(monthly.totalExpensesPaise).toBe(125000);
    expect(monthly.savingsPaise).toBe(1875000);

    const budget = computeBudgetMetrics({ totalLimitPaise: 200000, spentPaise: monthly.totalExpensesPaise });
    expect(budget.remainingPaise).toBe(75000);
    expect(budget.utilizationPercent).toBe(62.5);
    expect(budget.alertLevel).toBeNull();

    const yearly = computeYearlyReport(txs, 2026);
    expect(yearly.annualIncomePaise).toBe(2000000);
    expect(yearly.annualExpensesPaise).toBe(175000);
    expect(yearly.highestSpendingMonth.month).toBe('2026-12');
    expect(yearly.lowestSpendingMonth.month).toBe('2026-11');
  });
});
