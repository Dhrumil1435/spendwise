import React, { useCallback, useEffect, useState } from 'react';
import {
  Plus,
  Search,
  Edit3,
  Trash2,
  ArrowUpRight,
  ArrowDownLeft,
  ArrowRightLeft,
  Download,
  RefreshCw,
} from 'lucide-react';
import { api, extractApiError } from '../services/api';
import { formatCurrency, paiseToRupees } from '../utils/currency';
import { TransactionModal } from '../components/transactions/TransactionModal';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import { useSync } from '../context/SyncContext';
import {
  cacheAccounts,
  cacheCategories,
  cacheTransactions,
  getCachedAccounts,
  getCachedCategories,
  getCachedTransactions,
  queueOfflineTransactionCreate,
  queueOfflineTransactionUpdate,
} from '../offline/offlineStore';

export function TransactionsPage() {
  const [transactions, setTransactions] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [summary, setSummary] = useState({ incomePaise: 0, expensePaise: 0, transferPaise: 0, count: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters & Sorting
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [accountFilter, setAccountFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sortBy, setSortBy] = useState('date');
  const [sortOrder, setSortOrder] = useState('desc');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const { showToast } = useToast();
  const { user } = useAuth();
  const { refreshPendingCount } = useSync();

  const loadMetadata = useCallback(async () => {
    const [accRes, catRes] = await Promise.allSettled([
      api.get('/accounts?includeArchived=true'),
      api.get('/categories?includeArchived=true'),
    ]);
    if (accRes.status === 'fulfilled') {
      setAccounts(accRes.value.data.data.accounts);
      if (user?.id) await cacheAccounts(user.id, accRes.value.data.data.accounts);
    } else if (user?.id) {
      const cached = await getCachedAccounts(user.id);
      setAccounts(cached.accounts);
    }
    if (catRes.status === 'fulfilled') {
      setCategories(catRes.value.data.data.categories);
      if (user?.id) await cacheCategories(user.id, catRes.value.data.data.categories);
    } else if (user?.id) {
      setCategories(await getCachedCategories(user.id));
    }
  }, [user?.id]);

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (typeFilter) params.set('type', typeFilter);
      if (accountFilter) params.set('accountId', accountFilter);
      if (categoryFilter) params.set('categoryName', categoryFilter);
      if (paymentFilter) params.set('paymentMethod', paymentFilter);
      if (startDate) params.set('startDate', startDate);
      if (endDate) params.set('endDate', endDate);
      params.set('sortBy', sortBy);
      params.set('sortOrder', sortOrder);
      params.set('limit', '100');

      const res = await api.get(`/transactions?${params.toString()}`);
      setTransactions(res.data.data.transactions);
      setSummary(res.data.data.summary);
      if (user?.id && !search && !typeFilter && !accountFilter && !categoryFilter && !paymentFilter && !startDate && !endDate) {
        await cacheTransactions(user.id, res.data.data.transactions);
      }
    } catch (err) {
      if (user?.id) {
        const cached = await getCachedTransactions(user.id);
        setTransactions(cached);
        const incomePaise = cached.filter((t) => t.type === 'income').reduce((s, t) => s + t.amountPaise, 0);
        const expensePaise = cached.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amountPaise, 0);
        const transferPaise = cached.filter((t) => t.type === 'transfer').reduce((s, t) => s + t.amountPaise, 0);
        setSummary({ incomePaise, expensePaise, transferPaise, count: cached.length });
      }
      if (navigator.onLine) {
        setError(extractApiError(err, 'Failed to load transactions'));
      }
    } finally {
      setLoading(false);
    }
  }, [search, typeFilter, accountFilter, categoryFilter, paymentFilter, startDate, endDate, sortBy, sortOrder, user?.id]);

  useEffect(() => {
    loadMetadata();
  }, [loadMetadata]);

  useEffect(() => {
    loadTransactions();
  }, [loadTransactions]);

  const handleSave = async (payload) => {
    if (!navigator.onLine && user?.id) {
      if (editingTx) {
        await queueOfflineTransactionUpdate(user.id, editingTx, payload);
        showToast('Offline edit queued for sync', 'info');
      } else {
        await queueOfflineTransactionCreate(user.id, payload);
        showToast('Offline transaction saved to queue', 'info');
      }
      await refreshPendingCount();
      await Promise.all([loadTransactions(), loadMetadata()]);
      return;
    }

    if (editingTx) {
      await api.put(`/transactions/${editingTx._id}`, payload);
      showToast('Transaction updated', 'success');
    } else {
      await api.post('/transactions', {
        ...payload,
        idempotencyKey: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      });
      showToast('Transaction saved', 'success');
    }
    await Promise.all([loadTransactions(), loadMetadata()]);
  };

  const handleDeleteConfirmed = async () => {
    if (!confirmDeleteId) return;
    await api.delete(`/transactions/${confirmDeleteId}`);
    setConfirmDeleteId(null);
    showToast('Transaction deleted and balance restored', 'info');
    await Promise.all([loadTransactions(), loadMetadata()]);
  };

  const handleProcessRecurring = async () => {
    await api.post('/transactions/process-recurring');
    await Promise.all([loadTransactions(), loadMetadata()]);
  };

  const exportCsv = () => {
    const header = ['Date', 'Type', 'Amount (INR)', 'Account', 'Destination', 'Category', 'Method', 'Merchant', 'Description'];
    const rows = transactions.map((tx) => [
      new Date(tx.date).toISOString().slice(0, 10),
      tx.type,
      paiseToRupees(tx.amountPaise).toFixed(2),
      tx.accountId?.name || '',
      tx.destinationAccountId?.name || '',
      tx.categoryName || '',
      tx.paymentMethod,
      tx.merchant || '',
      tx.description || '',
    ]);
    const csv = [header, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `spendwise-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const distinctCategories = Array.from(
    new Set([
      ...categories.map((c) => c.name),
      ...transactions.map((t) => t.categoryName).filter(Boolean),
    ])
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Transactions</h1>
          <p className="text-sm text-ink-muted">Track income, expenses, and transfers with exact paise accounting.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={handleProcessRecurring} className="sw-btn-secondary text-xs">
            <RefreshCw className="h-3.5 w-3.5" />
            Run Recurring
          </button>
          <button type="button" onClick={exportCsv} disabled={transactions.length === 0} className="sw-btn-secondary text-xs">
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingTx(null);
              setModalOpen(true);
            }}
            className="sw-btn-primary"
          >
            <Plus className="h-4 w-4" />
            Add Transaction
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="sw-card py-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Income (Filtered)</p>
          <p className="mt-1 text-xl font-extrabold tabular-money text-emerald-600 dark:text-emerald-400">
            +{formatCurrency(summary.incomePaise)}
          </p>
        </div>
        <div className="sw-card py-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Expenses (Filtered)</p>
          <p className="mt-1 text-xl font-extrabold tabular-money text-rose-600 dark:text-rose-400">
            -{formatCurrency(summary.expensePaise)}
          </p>
        </div>
        <div className="sw-card py-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Transfers (Excluded from Spend)</p>
          <p className="mt-1 text-xl font-extrabold tabular-money text-brand-accent">
            {formatCurrency(summary.transferPaise)}
          </p>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="sw-card space-y-3">
        <div className="grid gap-3 md:grid-cols-4">
          <div className="relative md:col-span-2">
            <Search className="h-4 w-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search merchant, description, notes..."
              className="sw-input pl-10"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select className="sw-input" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
            <option value="">All Types</option>
            <option value="expense">Expense</option>
            <option value="income">Income</option>
            <option value="transfer">Transfer</option>
          </select>
          <select className="sw-input" value={accountFilter} onChange={(e) => setAccountFilter(e.target.value)}>
            <option value="">All Accounts</option>
            {accounts.map((a) => (
              <option key={a._id} value={a._id}>{a.name}</option>
            ))}
          </select>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-5">
          <select className="sw-input" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
            <option value="">All Categories</option>
            {distinctCategories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <select className="sw-input" value={paymentFilter} onChange={(e) => setPaymentFilter(e.target.value)}>
            <option value="">All Methods</option>
            <option value="upi">UPI</option>
            <option value="cash">Cash</option>
            <option value="debit_card">Debit Card</option>
            <option value="credit_card">Credit Card</option>
            <option value="net_banking">Net Banking</option>
            <option value="bank_transfer">Bank Transfer</option>
            <option value="other">Other</option>
          </select>
          <input type="date" className="sw-input" value={startDate} onChange={(e) => setStartDate(e.target.value)} aria-label="Start date" />
          <input type="date" className="sw-input" value={endDate} onChange={(e) => setEndDate(e.target.value)} aria-label="End date" />
          <select
            className="sw-input"
            value={`${sortBy}:${sortOrder}`}
            onChange={(e) => {
              const [sb, so] = e.target.value.split(':');
              setSortBy(sb);
              setSortOrder(so);
            }}
          >
            <option value="date:desc">Newest First</option>
            <option value="date:asc">Oldest First</option>
            <option value="amount:desc">Highest Amount</option>
            <option value="amount:asc">Lowest Amount</option>
          </select>
        </div>
      </div>

      {error && <p className="text-sm text-rose-500">{error}</p>}

      {/* Ledger */}
      {loading ? (
        <div className="sw-card space-y-3">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-12 rounded-xl bg-surface-elevated animate-pulse" />
          ))}
        </div>
      ) : transactions.length === 0 ? (
        <div className="sw-card text-center py-12 space-y-2">
          <p className="text-sm text-ink-muted">No matching transactions found.</p>
          <button
            type="button"
            onClick={() => {
              setEditingTx(null);
              setModalOpen(true);
            }}
            className="sw-btn-primary"
          >
            <Plus className="h-4 w-4" />
            Record Transaction
          </button>
        </div>
      ) : (
        <>
          {/* Mobile Touch-Friendly Card View */}
          <div className="space-y-3 md:hidden">
            {transactions.map((tx) => {
              const amountColor =
                tx.type === 'income'
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : tx.type === 'transfer'
                  ? 'text-brand-accent'
                  : 'text-rose-600 dark:text-rose-400';
              return (
                <div key={tx._id} className="sw-card p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-sm truncate">
                        {tx.description || tx.merchant || tx.categoryName || tx.type}
                      </p>
                      <p className="text-xs text-ink-muted">
                        {tx.type === 'transfer' ? 'Transfer' : tx.categoryName || 'Uncategorized'} · {tx.accountId?.name || 'Account'}
                      </p>
                    </div>
                    <span className={`tabular-money text-sm font-bold shrink-0 ${amountColor}`}>
                      {tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : ''}
                      {formatCurrency(tx.amountPaise)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-surface-border text-xs text-ink-muted">
                    <span>
                      {new Date(tx.date).toLocaleDateString('en-IN')} · {tx.paymentMethod.replace('_', ' ')}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingTx(tx);
                          setModalOpen(true);
                        }}
                        className="sw-btn-ghost p-1.5"
                        aria-label="Edit transaction"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(tx._id)}
                        className="sw-btn-ghost p-1.5 text-rose-500"
                        aria-label="Delete transaction"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table View */}
          <div className="hidden md:block sw-card p-0 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-surface-border bg-surface-elevated/60 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                    <th className="py-3 px-4">Transaction</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Account</th>
                    <th className="py-3 px-4">Method</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-border text-sm">
                  {transactions.map((tx) => {
                    const Icon =
                      tx.type === 'income' ? ArrowDownLeft : tx.type === 'transfer' ? ArrowRightLeft : ArrowUpRight;
                    const amountColor =
                      tx.type === 'income'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : tx.type === 'transfer'
                        ? 'text-brand-accent'
                        : 'text-rose-600 dark:text-rose-400';

                    return (
                      <tr key={tx._id} className="hover:bg-surface-elevated/40 transition">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <div className="h-8 w-8 rounded-lg bg-surface-elevated flex items-center justify-center shrink-0">
                              <Icon className={`h-4 w-4 ${amountColor}`} />
                            </div>
                            <div className="min-w-0">
                              <p className="font-semibold truncate max-w-[200px]">
                                {tx.description || tx.merchant || tx.categoryName || tx.type}
                              </p>
                              {tx.merchant && tx.description && (
                                <p className="text-xs text-ink-muted truncate">{tx.merchant}</p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs">
                          <span className="rounded-lg bg-surface-elevated px-2.5 py-1 font-medium">
                            {tx.type === 'transfer' ? 'Transfer' : tx.categoryName || 'Uncategorized'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-xs text-ink-muted">
                          {tx.accountId?.name || 'Account'}
                          {tx.type === 'transfer' && tx.destinationAccountId?.name
                            ? ` → ${tx.destinationAccountId.name}`
                            : ''}
                        </td>
                        <td className="py-3 px-4 text-xs capitalize text-ink-muted">
                          {tx.paymentMethod.replace('_', ' ')}
                        </td>
                        <td className="py-3 px-4 text-xs text-ink-muted whitespace-nowrap">
                          {new Date(tx.date).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </td>
                        <td className={`py-3 px-4 text-right font-bold tabular-money whitespace-nowrap ${amountColor}`}>
                          {tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : ''}
                          {formatCurrency(tx.amountPaise)}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingTx(tx);
                              setModalOpen(true);
                            }}
                            className="sw-btn-ghost p-1.5"
                            aria-label="Edit transaction"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(tx._id)}
                            className="sw-btn-ghost p-1.5 text-rose-500 hover:text-rose-600"
                            aria-label="Delete transaction"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      <ConfirmDialog
        open={Boolean(confirmDeleteId)}
        title="Delete Transaction"
        message="This will remove the transaction and reverse its balance impact on the associated account(s)."
        confirmLabel="Delete"
        danger
        onConfirm={handleDeleteConfirmed}
        onCancel={() => setConfirmDeleteId(null)}
      />

      <TransactionModal
        open={modalOpen}
        accounts={accounts}
        categories={categories}
        initialTransaction={editingTx}
        onClose={() => setModalOpen(false)}
        onSave={handleSave}
      />
    </div>
  );
}
