export declare const ACCOUNT_TYPES: readonly ['bank', 'cash', 'wallet', 'credit_card', 'investment', 'savings', 'other'];
export declare const TRANSACTION_TYPES: readonly ['income', 'expense', 'transfer'];
export declare const PAYMENT_METHODS: readonly ['cash', 'upi', 'debit_card', 'credit_card', 'net_banking', 'bank_transfer', 'other'];

export declare const BRAND_COLORS: {
  primary: string;
  primaryDark: string;
  primaryHover: string;
  secondary: string;
  accent: string;
  accentDark: string;
  income: string;
  expense: string;
  transfer: string;
  warning: string;
  light: {
    bg: string;
    surface: string;
    elevated: string;
    border: string;
    text: string;
    textMuted: string;
  };
  dark: {
    bg: string;
    surface: string;
    elevated: string;
    border: string;
    text: string;
    textMuted: string;
  };
};

export interface AccountLike {
  _id?: string;
  id?: string;
  name?: string;
  type?: string;
  color?: string;
  isInvestmentAccount?: boolean;
  isArchived?: boolean;
  currentBalancePaise?: number;
}

export interface TransactionLike {
  _id?: string;
  id?: string;
  type: 'income' | 'expense' | 'transfer';
  amountPaise: number;
  accountId: string | { _id?: string; id?: string; name?: string; color?: string };
  destinationAccountId?: string | { _id?: string; id?: string; name?: string; color?: string } | null;
  categoryName?: string;
  paymentMethod?: string;
  date: string | Date;
  isDeleted?: boolean;
}

export function rupeesToPaise(amount: number | string | null | undefined): number;
export function paiseToRupees(paise: number | string | null | undefined): number;
export function formatCurrency(
  paise: number,
  options?: { currency?: string; showDecimals?: boolean }
): string;
export function getTransactionBalanceDeltas(tx: Omit<TransactionLike, 'date'> & { date?: string | Date }): Record<string, number>;
export function computeAccountSummary(accounts: AccountLike[]): {
  spendingBalancePaise: number;
  investmentBalancePaise: number;
  totalNetWorthPaise: number;
  activeCount: number;
};
export function computeMonthlyReport(
  transactions: TransactionLike[],
  monthStr: string,
  accounts?: AccountLike[]
): {
  month: string;
  totalIncomePaise: number;
  totalExpensesPaise: number;
  savingsPaise: number;
  categorySpending: Array<{ category: string; totalPaise: number; count: number }>;
  accountExpenses: Array<{ accountId: string; accountName: string; color: string; totalPaise: number; count: number }>;
  paymentMethodBreakdown: Array<{ method: string; totalPaise: number; count: number }>;
  dailySpendingTrend: Array<{ date: string; day: string; totalPaise: number }>;
};
export function computeBudgetMetrics(input: {
  totalLimitPaise?: number;
  rolloverAmountPaise?: number;
  rolloverEnabled?: boolean;
  spentPaise?: number;
}): {
  effectiveLimitPaise: number;
  spentPaise: number;
  remainingPaise: number;
  utilizationPercent: number;
  alertLevel: 75 | 90 | 100 | null;
};
export function computeYearlyReport(
  transactions: TransactionLike[],
  year: number
): {
  year: number;
  annualIncomePaise: number;
  annualExpensesPaise: number;
  annualSavingsPaise: number;
  monthlyComparison: Array<{
    monthNumber: number;
    month: string;
    label: string;
    incomePaise: number;
    expensePaise: number;
    savingsPaise: number;
  }>;
  highestSpendingMonth: { month: string; label: string; expensePaise: number } | null;
  lowestSpendingMonth: { month: string; label: string; expensePaise: number } | null;
  categoryAnnualSpending: Array<{ category: string; totalPaise: number; count: number }>;
};
