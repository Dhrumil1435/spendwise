export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP';
export type ThemePreference = 'light' | 'dark' | 'system';
export type AccountType = 'bank' | 'cash' | 'wallet' | 'credit_card' | 'investment' | 'savings' | 'other';
export type TransactionType = 'income' | 'expense' | 'transfer';
export type PaymentMethod =
  | 'cash'
  | 'upi'
  | 'debit_card'
  | 'credit_card'
  | 'net_banking'
  | 'bank_transfer'
  | 'other';

export interface User {
  id: string;
  name: string;
  email: string;
  currency: CurrencyCode;
  themePreference: ThemePreference;
  defaultMonthlyBudgetPaise: number;
  emailVerified: boolean;
  appLockEnabled: boolean;
  notificationPreferences: {
    budgetAlerts: boolean;
    syncStatusAlerts: boolean;
    recurringReminders: boolean;
  };
  lastLoginAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Account {
  _id: string;
  userId?: string;
  name: string;
  type: AccountType;
  isInvestmentAccount: boolean;
  openingBalancePaise: number;
  currentBalancePaise: number;
  currency: CurrencyCode;
  description?: string;
  icon?: string;
  color: string;
  isArchived: boolean;
  clientId?: string;
  syncVersion?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface AccountRef {
  _id: string;
  name: string;
  type?: AccountType;
  color?: string;
}

export interface Transaction {
  _id: string;
  userId?: string;
  type: TransactionType;
  amountPaise: number;
  accountId: string | AccountRef;
  destinationAccountId?: string | AccountRef | null;
  categoryId?: string | null;
  categoryName: string;
  subcategory?: string;
  paymentMethod: PaymentMethod;
  date: string;
  description?: string;
  merchant?: string;
  notes?: string;
  isRecurring?: boolean;
  recurringRule?: {
    frequency: 'daily' | 'weekly' | 'monthly' | 'yearly';
    nextRunDate?: string;
  };
  clientId?: string;
  idempotencyKey?: string;
  syncVersion?: number;
  isDeleted?: boolean;
  pendingSync?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface Category {
  _id: string;
  userId?: string;
  name: string;
  type: 'expense' | 'income' | 'both';
  icon: string;
  color: string;
  subcategories: string[];
  isDefault?: boolean;
  isArchived: boolean;
  clientId?: string;
  syncVersion?: number;
}

export interface BudgetCategoryBreakdown {
  categoryId?: string | null;
  categoryName: string;
  limitPaise: number;
  spentPaise: number;
  remainingPaise: number;
  utilizationPercent: number;
}

export interface BudgetSummary {
  month: string;
  totalLimitPaise: number;
  rolloverEnabled: boolean;
  rolloverAmountPaise: number;
  effectiveLimitPaise: number;
  spentPaise: number;
  remainingPaise: number;
  utilizationPercent: number;
  byCategory: Record<string, number>;
  categoryBreakdown: BudgetCategoryBreakdown[];
}

export interface NotificationItem {
  _id: string;
  type: 'budget_alert' | 'sync' | 'recurring' | 'security' | 'system';
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'critical' | 'success';
  isRead: boolean;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export interface SyncQueueItem {
  queueId: number;
  userId: string;
  entityType: 'transaction' | 'category' | 'account';
  action: 'create' | 'update' | 'delete';
  entityId: string;
  clientId: string;
  idempotencyKey: string;
  payload: Record<string, unknown>;
  baseVersion: number;
  status: 'pending' | 'failed';
  retryCount: number;
  lastError?: string | null;
  createdAt: string;
}

export interface SyncConflict {
  queueId: number | string;
  entityType: 'transaction' | 'category' | 'account';
  serverId: string;
  message: string;
  serverRecord: Transaction;
  clientRecord: Record<string, unknown>;
}
