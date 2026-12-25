import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  ArrowDownLeft,
  ArrowUpRight,
  ArrowRightLeft,
  Wallet,
  Sparkles,
  Landmark,
  TrendingUp,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
} from 'recharts';
import { api, extractApiError } from '../services/api';
import { formatCurrency, paiseToRupees } from '../utils/currency';
import { TransactionModal } from '../components/transactions/TransactionModal';
import { AccountModal } from '../components/accounts/AccountModal';
import { useAuth } from '../context/AuthContext';
import { useSync } from '../context/SyncContext';
import {
  cacheAccounts,
  cacheCategories,
  cacheTransactions,
  computeOfflineDashboard,
  getCachedCategories,
  queueOfflineTransactionCreate,
} from '../offline/offlineStore';

const CHART_COLORS = ['#059669', '#4F46E5', '#F97316', '#0EA5E9', '#EC4899', '#8B5CF6', '#EAB308', '#14B8A6'];

export function DashboardPage() {
  const { user } = useAuth();
  const { refreshPendingCount } = useSync();
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [data, setData] = useState(null);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txDefaultType, setTxDefaultType] = useState('expense');
  const [accModalOpen, setAccModalOpen] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [dashRes, catRes] = await Promise.all([
        api.get(`/analytics/dashboard?month=${month}`),
        api.get('/categories'),
      ]);
      const dashData = dashRes.data.data;
      setData(dashData);
      setCategories(catRes.data.data.categories || []);
      if (user?.id) {
        await Promise.all([
          cacheAccounts(user.id, dashData.accounts || []),
          cacheTransactions(user.id, dashData.recentTransactions || []),
          cacheCategories(user.id, catRes.data.data.categories || []),
        ]);
      }
    } catch (err) {
      if (user?.id) {
        const [offlineDash, cachedCats] = await Promise.all([
          computeOfflineDashboard(user.id, month),
          getCachedCategories(user.id),
        ]);
        setData(offlineDash);
        setCategories(cachedCats);
      }
      if (navigator.onLine) {
        setError(extractApiError(err, 'Failed to load dashboard'));
      }
    } finally {
      setLoading(false);
    }
  }, [month, user?.id]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleSaveTransaction = async (payload) => {
    if (!navigator.onLine && user?.id) {
      await queueOfflineTransactionCreate(user.id, payload);
      await refreshPendingCount();
      await loadDashboard();
      return;
    }
    await api.post('/transactions', {
      ...payload,
      idempotencyKey: `dash_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    });
    await loadDashboard();
  };

  const handleSaveAccount = async (payload) => {
    await api.post('/accounts', payload);
    await loadDashboard();
  };

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="sw-card h-28 animate-pulse bg-surface-elevated" />
          ))}
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="sw-card h-72 animate-pulse bg-surface-elevated" />
          <div className="sw-card h-72 animate-pulse bg-surface-elevated" />
        </div>
      </div>
    );
  }

  const summary = data?.summary || {};
  const accounts = data?.accounts || [];
  const recent = data?.recentTransactions || [];
  const incomeVsExpData = (data?.charts?.monthlyIncomeVsExpense || []).map((m) => ({
    name: m.label,
    Income: paiseToRupees(m.incomePaise),
    Expense: paiseToRupees(m.expensePaise),
  }));
  const catPieData = (data?.charts?.categoryExpenses || []).map((c) => ({
    name: c.category,
    value: paiseToRupees(c.totalPaise),
  }));
  const dailyData = (data?.charts?.dailySpendingTrend || []).map((d) => ({
    day: d.day,
    Spent: paiseToRupees(d.totalPaise),
  }));

  const util = summary.budgetUtilizationPercent || 0;
  const barColor =
    util >= 100 ? 'bg-rose-600' : util >= 90 ? 'bg-rose-500' : util >= 75 ? 'bg-amber-500' : 'bg-brand-primary';

  return (
    <div className="space-y-6">
      {/* Header + Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Financial Dashboard</h1>
          <p className="text-sm text-ink-muted">Live balances, budget health, and spending trends.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="month"
            aria-label="Dashboard month"
            className="sw-input w-auto py-2 text-xs"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
          />
          <button
            type="button"
            onClick={() => {
              setTxDefaultType('expense');
              setTxModalOpen(true);
            }}
            className="sw-btn-primary text-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Expense
          </button>
          <button
            type="button"
            onClick={() => {
              setTxDefaultType('income');
              setTxModalOpen(true);
            }}
            className="sw-btn-secondary text-xs"
          >
            <ArrowDownLeft className="h-3.5 w-3.5 text-emerald-500" />
            Add Income
          </button>
          <button
            type="button"
            onClick={() => {
              setTxDefaultType('transfer');
              setTxModalOpen(true);
            }}
            className="sw-btn-secondary text-xs"
          >
            <ArrowRightLeft className="h-3.5 w-3.5 text-brand-accent" />
            Transfer
          </button>
          <button type="button" onClick={() => setAccModalOpen(true)} className="sw-btn-secondary text-xs">
            <Wallet className="h-3.5 w-3.5" />
            Add Account
          </button>
        </div>
      </div>

      {error && <p className="text-sm text-rose-500">{error}</p>}

      {/* 4 Primary Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sw-hero-card p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-100/85">Total Account Balance</p>
            <div className="h-8 w-8 rounded-xl bg-white/15 flex items-center justify-center">
              <Wallet className="h-4 w-4 text-white" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-extrabold tabular-money text-white">
            {formatCurrency(summary.totalAccountBalancePaise || 0)}
          </p>
          <p className="mt-1 text-xs text-emerald-100/85">
            + {formatCurrency(summary.investmentBalancePaise || 0)} Investments
          </p>
        </div>

        <div className="sw-card-hover flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">Monthly Income</p>
            <div className="h-8 w-8 rounded-xl bg-emerald-500/15 flex items-center justify-center">
              <ArrowDownLeft className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-extrabold tabular-money text-emerald-600 dark:text-emerald-400">
            {formatCurrency(summary.monthlyIncomePaise || 0)}
          </p>
          <p className="mt-1 text-xs text-ink-muted">Excludes account transfers</p>
        </div>

        <div className="sw-card-hover flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">Monthly Expenses</p>
            <div className="h-8 w-8 rounded-xl bg-rose-500/15 flex items-center justify-center">
              <ArrowUpRight className="h-4 w-4 text-rose-600 dark:text-rose-400" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-extrabold tabular-money text-rose-600 dark:text-rose-400">
            {formatCurrency(summary.monthlyExpensesPaise || 0)}
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            Savings: <span className="tabular-money font-semibold text-ink-primary">{formatCurrency(summary.monthlySavingsPaise || 0)}</span>
          </p>
        </div>

        <div className="sw-card-hover flex flex-col justify-between space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">Remaining Budget</p>
            <span className="rounded-full bg-surface-elevated px-2 py-0.5 text-[11px] font-bold text-ink-primary">{util}%</span>
          </div>
          <p
            className={`text-2xl font-extrabold tabular-money ${
              (summary.remainingBudgetPaise || 0) < 0 ? 'text-rose-500' : 'text-brand-primary'
            }`}
          >
            {formatCurrency(summary.remainingBudgetPaise || 0)}
          </p>
          <div className="h-2 w-full rounded-full bg-surface-elevated overflow-hidden">
            <div className={`h-full rounded-full transition-all duration-300 ${barColor}`} style={{ width: `${Math.min(100, util)}%` }} />
          </div>
        </div>
      </div>

      {/* Charts Row 1 */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="sw-card lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold">Monthly Income vs Expenses (6 Months)</h2>
            <Link to="/analytics" className="text-xs font-semibold text-brand-primary hover:underline">
              Full Reports
            </Link>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={incomeVsExpData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--sw-border)" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="Income" fill="#059669" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Expense" fill="#E11D48" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="sw-card space-y-4">
          <h2 className="text-base font-bold">Category Expenses ({month})</h2>
          {catPieData.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-ink-muted">
              No expense records this month.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={catPieData} dataKey="value" nameKey="name" innerRadius={48} outerRadius={82} paddingAngle={3}>
                    {catPieData.map((_, idx) => (
                      <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v) => `₹${Number(v).toLocaleString('en-IN')}`} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Charts Row 2: Daily Trend + Insights */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="sw-card lg:col-span-2 space-y-4">
          <h2 className="text-base font-bold">Daily Spending Trend ({month})</h2>
          {dailyData.length === 0 ? (
            <div className="h-52 flex items-center justify-center text-sm text-ink-muted">
              Add expenses to visualize daily spending trends.
            </div>
          ) : (
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={dailyData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--sw-border)" />
                  <XAxis dataKey="day" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(v) => `₹${Number(v).toLocaleString('en-IN')}`} />
                  <Area type="monotone" dataKey="Spent" stroke="#4F46E5" fill="#4F46E5" fillOpacity={0.18} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="sw-card space-y-4">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-brand-accent" />
            <h2 className="text-base font-bold">Spending Insights</h2>
          </div>
          <div className="space-y-3 text-sm">
            <div className="rounded-xl bg-surface-elevated p-3">
              <p className="text-xs text-ink-muted">Top Expense Category</p>
              <p className="font-bold mt-0.5">
                {data?.insights?.topCategory
                  ? `${data.insights.topCategory.category} (${formatCurrency(data.insights.topCategory.totalPaise)})`
                  : 'No expenses yet'}
              </p>
            </div>
            <div className="rounded-xl bg-surface-elevated p-3">
              <p className="text-xs text-ink-muted">Month-over-Month Spend</p>
              <p className="font-bold mt-0.5">
                {data?.insights?.momExpenseChangePercent !== null && data?.insights?.momExpenseChangePercent !== undefined
                  ? `${data.insights.momExpenseChangePercent > 0 ? '+' : ''}${data.insights.momExpenseChangePercent}% vs prior month`
                  : 'Not enough prior month data'}
              </p>
            </div>
            <div className="rounded-xl bg-surface-elevated p-3">
              <p className="text-xs text-ink-muted">Savings Rate</p>
              <p className="font-bold mt-0.5">
                {data?.insights?.savingsRatePercent !== null && data?.insights?.savingsRatePercent !== undefined
                  ? `${data.insights.savingsRatePercent}% of monthly income`
                  : 'Record income to calculate'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Account Overview + Recent Transactions */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="sw-card space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold">Account Overview</h2>
            <Link to="/accounts" className="text-xs font-semibold text-brand-primary hover:underline">
              Manage Accounts
            </Link>
          </div>
          {accounts.length === 0 ? (
            <p className="text-sm text-ink-muted py-6 text-center">No accounts yet. Add your first bank or cash wallet.</p>
          ) : (
            <div className="space-y-2.5">
              {accounts.map((acc) => (
                <div key={acc._id} className="flex items-center justify-between rounded-xl border border-surface-border px-3.5 py-2.5">
                  <div className="flex items-center gap-3">
                    <div
                      className="h-8 w-8 rounded-lg flex items-center justify-center text-white"
                      style={{ backgroundColor: acc.color || '#059669' }}
                    >
                      {acc.isInvestmentAccount ? <TrendingUp className="h-4 w-4" /> : <Landmark className="h-4 w-4" />}
                    </div>
                    <div>
                      <p className="text-sm font-semibold">{acc.name}</p>
                      <p className="text-[11px] text-ink-muted capitalize">{acc.type.replace('_', ' ')}</p>
                    </div>
                  </div>
                  <span className="tabular-money text-sm font-bold">{formatCurrency(acc.currentBalancePaise)}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="sw-card space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold">Recent Transactions</h2>
            <Link to="/transactions" className="text-xs font-semibold text-brand-primary hover:underline">
              View All
            </Link>
          </div>
          {recent.length === 0 ? (
            <p className="text-sm text-ink-muted py-6 text-center">No transactions recorded yet.</p>
          ) : (
            <div className="space-y-2.5">
              {recent.map((tx) => {
                const Icon =
                  tx.type === 'income' ? ArrowDownLeft : tx.type === 'transfer' ? ArrowRightLeft : ArrowUpRight;
                const color =
                  tx.type === 'income'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : tx.type === 'transfer'
                    ? 'text-brand-accent'
                    : 'text-rose-600 dark:text-rose-400';
                return (
                  <div key={tx._id} className="flex items-center justify-between rounded-xl border border-surface-border px-3.5 py-2.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <Icon className={`h-4 w-4 shrink-0 ${color}`} />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate">
                          {tx.description || tx.merchant || tx.categoryName || tx.type}
                        </p>
                        <p className="text-[11px] text-ink-muted">
                          {tx.categoryName || 'Transfer'} · {tx.accountId?.name || 'Account'} ·{' '}
                          {new Date(tx.date).toLocaleDateString('en-IN')}
                        </p>
                      </div>
                    </div>
                    <span className={`tabular-money text-sm font-bold shrink-0 ${color}`}>
                      {tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : ''}
                      {formatCurrency(tx.amountPaise)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <TransactionModal
        open={txModalOpen}
        accounts={accounts}
        categories={categories}
        defaultType={txDefaultType}
        onClose={() => setTxModalOpen(false)}
        onSave={handleSaveTransaction}
      />
      <AccountModal
        open={accModalOpen}
        initialAccount={null}
        onClose={() => setAccModalOpen(false)}
        onSave={handleSaveAccount}
      />
    </div>
  );
}
