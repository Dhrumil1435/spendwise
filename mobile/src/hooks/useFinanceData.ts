import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useSync } from '../context/SyncContext';
import {
  cacheAccounts,
  cacheBudgetSummary,
  cacheCategories,
  cacheNotifications,
  cacheTransactions,
  computeOfflineDashboard,
  computeOfflineMonthlyReport,
  computeOfflineYearlyReport,
  getCachedAccounts,
  getCachedBudgetSummary,
  getCachedCategories,
  getCachedNotifications,
  getCachedTransactions,
  queueOfflineAccountCreate,
  queueOfflineCategoryCreate,
  queueOfflineTransactionCreate,
  queueOfflineTransactionDelete,
  queueOfflineTransactionUpdate,
} from '../offline/offlineStore';
import type { Account, BudgetSummary, Category, NotificationItem, Transaction } from '../types/finance';

export function useDashboardQuery(month: string) {
  const { user } = useAuth();
  const { isOnline } = useSync();

  return useQuery({
    queryKey: ['dashboard', user?.id, month],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const userId = user!.id;
      if (!isOnline) {
        return computeOfflineDashboard(userId, month);
      }
      try {
        const res = await api.get(`/analytics/dashboard?month=${month}`);
        const d = res.data.data;
        await Promise.all([
          cacheAccounts(userId, d.accounts || []),
          cacheTransactions(userId, d.recentTransactions || []),
        ]);
        return d;
      } catch {
        return computeOfflineDashboard(userId, month);
      }
    },
  });
}

export function useAccountsQuery(includeArchived = false) {
  const { user } = useAuth();
  const { isOnline } = useSync();

  return useQuery({
    queryKey: ['accounts', user?.id, includeArchived],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const userId = user!.id;
      if (!isOnline) {
        return getCachedAccounts(userId, includeArchived);
      }
      try {
        const res = await api.get(`/accounts?includeArchived=${includeArchived}`);
        await cacheAccounts(userId, res.data.data.accounts || []);
        return res.data.data as {
          accounts: Account[];
          summary: {
            spendingBalancePaise: number;
            investmentBalancePaise: number;
            totalNetWorthPaise: number;
            activeCount: number;
          };
        };
      } catch {
        return getCachedAccounts(userId, includeArchived);
      }
    },
  });
}

export function useCategoriesQuery(includeArchived = false) {
  const { user } = useAuth();
  const { isOnline } = useSync();

  return useQuery({
    queryKey: ['categories', user?.id, includeArchived],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const userId = user!.id;
      if (!isOnline) {
        return getCachedCategories(userId, includeArchived);
      }
      try {
        const res = await api.get(`/categories?includeArchived=${includeArchived}`);
        const cats = (res.data.data.categories || []) as Category[];
        await cacheCategories(userId, cats);
        return cats;
      } catch {
        return getCachedCategories(userId, includeArchived);
      }
    },
  });
}

export function useTransactionsQuery(filters: {
  search?: string;
  type?: string;
  accountId?: string;
  categoryName?: string;
  paymentMethod?: string;
  startDate?: string;
  endDate?: string;
} = {}) {
  const { user } = useAuth();
  const { isOnline } = useSync();

  return useQuery({
    queryKey: ['transactions', user?.id, filters],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const userId = user!.id;
      const filterLocally = (list: Transaction[]) => {
        return list.filter((t) => {
          if (filters.type && t.type !== filters.type) return false;
          if (filters.accountId) {
            const src = typeof t.accountId === 'object' ? t.accountId._id : t.accountId;
            const dst =
              t.destinationAccountId && typeof t.destinationAccountId === 'object'
                ? t.destinationAccountId._id
                : t.destinationAccountId;
            if (src !== filters.accountId && dst !== filters.accountId) return false;
          }
          if (filters.categoryName && t.categoryName !== filters.categoryName) return false;
          if (filters.paymentMethod && t.paymentMethod !== filters.paymentMethod) return false;
          if (filters.startDate && t.date.slice(0, 10) < filters.startDate) return false;
          if (filters.endDate && t.date.slice(0, 10) > filters.endDate) return false;
          if (filters.search?.trim()) {
            const q = filters.search.trim().toLowerCase();
            const hay = `${t.description || ''} ${t.merchant || ''} ${t.notes || ''} ${t.categoryName || ''}`.toLowerCase();
            if (!hay.includes(q)) return false;
          }
          return true;
        });
      };

      if (!isOnline) {
        return filterLocally(await getCachedTransactions(userId));
      }

      try {
        const params = new URLSearchParams();
        params.set('limit', '150');
        if (filters.search?.trim()) params.set('search', filters.search.trim());
        if (filters.type) params.set('type', filters.type);
        if (filters.accountId) params.set('accountId', filters.accountId);
        if (filters.categoryName) params.set('categoryName', filters.categoryName);
        if (filters.paymentMethod) params.set('paymentMethod', filters.paymentMethod);
        if (filters.startDate) params.set('startDate', filters.startDate);
        if (filters.endDate) params.set('endDate', filters.endDate);

        const res = await api.get(`/transactions?${params.toString()}`);
        const txs = (res.data.data.transactions || []) as Transaction[];
        if (!Object.values(filters).some(Boolean)) {
          await cacheTransactions(userId, txs);
        }
        return txs;
      } catch {
        return filterLocally(await getCachedTransactions(userId));
      }
    },
  });
}

export function useBudgetQuery(month: string) {
  const { user } = useAuth();
  const { isOnline } = useSync();

  return useQuery({
    queryKey: ['budget', user?.id, month],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const userId = user!.id;
      if (!isOnline) {
        const cached = await getCachedBudgetSummary(userId, month);
        if (cached) return cached;
        const dash = await computeOfflineDashboard(userId, month);
        return {
          month,
          totalLimitPaise: dash.summary.budgetLimitPaise,
          rolloverEnabled: false,
          rolloverAmountPaise: 0,
          effectiveLimitPaise: dash.summary.budgetLimitPaise,
          spentPaise: dash.summary.monthlyExpensesPaise,
          remainingPaise: dash.summary.remainingBudgetPaise,
          utilizationPercent: dash.summary.budgetUtilizationPercent,
          byCategory: {},
          categoryBreakdown: [],
        } as BudgetSummary;
      }

      try {
        const res = await api.get(`/budgets/${month}`);
        const summary = res.data.data as BudgetSummary;
        await cacheBudgetSummary(userId, month, summary);
        return summary;
      } catch {
        return (await getCachedBudgetSummary(userId, month)) as BudgetSummary;
      }
    },
  });
}

export function useMonthlyReportQuery(month: string) {
  const { user } = useAuth();
  const { isOnline } = useSync();

  return useQuery({
    queryKey: ['monthly-report', user?.id, month],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const userId = user!.id;
      if (!isOnline) {
        return computeOfflineMonthlyReport(userId, month);
      }
      try {
        const res = await api.get(`/analytics/monthly?month=${month}`);
        return res.data.data;
      } catch {
        return computeOfflineMonthlyReport(userId, month);
      }
    },
  });
}

export function useYearlyReportQuery(year: number) {
  const { user } = useAuth();
  const { isOnline } = useSync();

  return useQuery({
    queryKey: ['yearly-report', user?.id, year],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const userId = user!.id;
      if (!isOnline) {
        return computeOfflineYearlyReport(userId, year);
      }
      try {
        const res = await api.get(`/analytics/yearly?year=${year}`);
        return res.data.data;
      } catch {
        return computeOfflineYearlyReport(userId, year);
      }
    },
  });
}

export function useNotificationsQuery() {
  const { user } = useAuth();
  const { isOnline } = useSync();

  return useQuery({
    queryKey: ['notifications', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const userId = user!.id;
      if (!isOnline) {
        const notifications = await getCachedNotifications(userId);
        return { notifications, unreadCount: notifications.filter((n) => !n.isRead).length };
      }
      try {
        const res = await api.get('/notifications');
        const notifications = (res.data.data.notifications || []) as NotificationItem[];
        await cacheNotifications(userId, notifications);
        return { notifications, unreadCount: res.data.data.unreadCount || 0 };
      } catch {
        const notifications = await getCachedNotifications(userId);
        return { notifications, unreadCount: notifications.filter((n) => !n.isRead).length };
      }
    },
  });
}

export function useFinanceMutations() {
  const { user } = useAuth();
  const { isOnline, refreshPendingCount } = useSync();
  const queryClient = useQueryClient();

  const invalidateAll = async () => {
    await queryClient.invalidateQueries();
    await refreshPendingCount();
  };

  const createTransaction = useMutation({
    mutationFn: async (payload: {
      type: Transaction['type'];
      amountPaise: number;
      accountId: string;
      destinationAccountId?: string | null;
      categoryId?: string | null;
      categoryName?: string;
      subcategory?: string;
      paymentMethod: Transaction['paymentMethod'];
      date?: string;
      description?: string;
      merchant?: string;
      notes?: string;
    }) => {
      if (!isOnline) {
        return queueOfflineTransactionCreate(user!.id, payload);
      }
      const res = await api.post('/transactions', {
        ...payload,
        idempotencyKey: `mob_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      });
      return res.data.data.transaction;
    },
    onSuccess: invalidateAll,
  });

  const updateTransaction = useMutation({
    mutationFn: async ({ existing, updates }: { existing: Transaction; updates: Record<string, unknown> }) => {
      if (!isOnline) {
        return queueOfflineTransactionUpdate(user!.id, existing, updates);
      }
      const res = await api.put(`/transactions/${existing._id}`, updates);
      return res.data.data.transaction;
    },
    onSuccess: invalidateAll,
  });

  const deleteTransaction = useMutation({
    mutationFn: async (tx: Transaction) => {
      if (!isOnline) {
        await queueOfflineTransactionDelete(user!.id, tx);
        return;
      }
      await api.delete(`/transactions/${tx._id}`);
    },
    onSuccess: invalidateAll,
  });

  const createAccount = useMutation({
    mutationFn: async (payload: {
      name: string;
      type: Account['type'];
      isInvestmentAccount?: boolean;
      openingBalancePaise: number;
      description?: string;
      color?: string;
    }) => {
      if (!isOnline) {
        return queueOfflineAccountCreate(user!.id, payload);
      }
      const res = await api.post('/accounts', payload);
      return res.data.data.account;
    },
    onSuccess: invalidateAll,
  });

  const updateAccount = useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: Record<string, unknown> }) => {
      const res = await api.put(`/accounts/${id}`, updates);
      return res.data.data.account;
    },
    onSuccess: invalidateAll,
  });

  const createCategory = useMutation({
    mutationFn: async (payload: {
      name: string;
      type?: Category['type'];
      color?: string;
      subcategories?: string[];
    }) => {
      if (!isOnline) {
        return queueOfflineCategoryCreate(user!.id, payload);
      }
      const res = await api.post('/categories', payload);
      return res.data.data.category;
    },
    onSuccess: invalidateAll,
  });

  const saveBudget = useMutation({
    mutationFn: async ({
      month,
      totalLimitPaise,
      rolloverEnabled,
      categoryLimits,
    }: {
      month: string;
      totalLimitPaise: number;
      rolloverEnabled: boolean;
      categoryLimits: Array<{ categoryName: string; limitPaise: number }>;
    }) => {
      const res = await api.put(`/budgets/${month}`, {
        totalLimitPaise,
        rolloverEnabled,
        categoryLimits,
      });
      return res.data.data as BudgetSummary;
    },
    onSuccess: invalidateAll,
  });

  return {
    createTransaction,
    updateTransaction,
    deleteTransaction,
    createAccount,
    updateAccount,
    createCategory,
    saveBudget,
  };
}
