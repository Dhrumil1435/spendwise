import React, { useCallback, useEffect, useState } from 'react';
import {
  Plus,
  ArrowRightLeft,
  Wallet,
  TrendingUp,
  Landmark,
  Edit3,
  Archive,
  ArchiveRestore,
  History,
} from 'lucide-react';
import { api, extractApiError } from '../services/api';
import { formatCurrency } from '../utils/currency';
import { useAuth } from '../context/AuthContext';
import { cacheAccounts, getCachedAccounts } from '../offline/offlineStore';
import { AccountModal } from '../components/accounts/AccountModal';
import { TransferModal } from '../components/accounts/TransferModal';
import { AccountHistoryDrawer } from '../components/accounts/AccountHistoryDrawer';

export function AccountsPage() {
  const { user } = useAuth();
  const [accounts, setAccounts] = useState([]);
  const [summary, setSummary] = useState({
    spendingBalancePaise: 0,
    investmentBalancePaise: 0,
    totalNetWorthPaise: 0,
    activeCount: 0,
  });
  const [includeArchived, setIncludeArchived] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState(null);
  const [transferOpen, setTransferOpen] = useState(false);
  const [transferSourceId, setTransferSourceId] = useState('');
  const [historyAccount, setHistoryAccount] = useState(null);

  const loadAccounts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/accounts?includeArchived=${includeArchived}`);
      setAccounts(res.data.data.accounts);
      setSummary(res.data.data.summary);
      if (user?.id) {
        await cacheAccounts(user.id, res.data.data.accounts);
      }
    } catch (err) {
      if (user?.id) {
        const cached = await getCachedAccounts(user.id);
        setAccounts(includeArchived ? cached.accounts : cached.accounts.filter((a) => !a.isArchived));
        setSummary(cached.summary);
      }
      if (navigator.onLine) {
        setError(extractApiError(err, 'Failed to load accounts'));
      }
    } finally {
      setLoading(false);
    }
  }, [includeArchived, user?.id]);

  useEffect(() => {
    loadAccounts();
  }, [loadAccounts]);

  const handleSaveAccount = async (payload) => {
    if (editingAccount) {
      await api.put(`/accounts/${editingAccount._id}`, payload);
    } else {
      await api.post('/accounts', payload);
    }
    await loadAccounts();
  };

  const handleToggleArchive = async (acc) => {
    await api.patch(`/accounts/${acc._id}/archive`, { isArchived: !acc.isArchived });
    await loadAccounts();
  };

  const handleTransfer = async (payload) => {
    await api.post('/accounts/transfer', payload);
    await loadAccounts();
  };

  const spendingAccounts = accounts.filter((a) => !a.isInvestmentAccount && a.type !== 'investment');
  const investmentAccounts = accounts.filter((a) => a.isInvestmentAccount || a.type === 'investment');

  const renderAccountCard = (acc) => (
    <div
      key={acc._id}
      className={`sw-card flex flex-col justify-between gap-4 ${acc.isArchived ? 'opacity-65' : ''}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="h-10 w-10 rounded-xl flex items-center justify-center text-white shrink-0"
            style={{ backgroundColor: acc.color || '#059669' }}
          >
            {acc.isInvestmentAccount ? <TrendingUp className="h-5 w-5" /> : <Landmark className="h-5 w-5" />}
          </div>
          <div className="min-w-0">
            <h3 className="font-bold text-sm truncate">{acc.name}</h3>
            <p className="text-xs text-ink-muted capitalize">
              {acc.type.replace('_', ' ')} {acc.isArchived ? '· Archived' : ''}
            </p>
          </div>
        </div>
        <span className="tabular-money text-base font-bold text-ink-primary">
          {formatCurrency(acc.currentBalancePaise)}
        </span>
      </div>

      {acc.description && <p className="text-xs text-ink-muted line-clamp-2">{acc.description}</p>}

      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-surface-border">
        <button
          type="button"
          onClick={() => setHistoryAccount(acc)}
          className="sw-btn-ghost text-xs px-2.5 py-1.5"
        >
          <History className="h-3.5 w-3.5" />
          History
        </button>
        {!acc.isArchived && accounts.filter((a) => !a.isArchived).length >= 2 && (
          <button
            type="button"
            onClick={() => {
              setTransferSourceId(acc._id);
              setTransferOpen(true);
            }}
            className="sw-btn-ghost text-xs px-2.5 py-1.5"
          >
            <ArrowRightLeft className="h-3.5 w-3.5" />
            Transfer
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            setEditingAccount(acc);
            setAccountModalOpen(true);
          }}
          className="sw-btn-ghost text-xs px-2.5 py-1.5"
        >
          <Edit3 className="h-3.5 w-3.5" />
          Edit
        </button>
        <button
          type="button"
          onClick={() => handleToggleArchive(acc)}
          className="sw-btn-ghost text-xs px-2.5 py-1.5 ml-auto"
        >
          {acc.isArchived ? <ArchiveRestore className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
          {acc.isArchived ? 'Restore' : 'Archive'}
        </button>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Accounts</h1>
          <p className="text-sm text-ink-muted">Manage bank, cash, wallet, and separate investment accounts.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setTransferSourceId('');
              setTransferOpen(true);
            }}
            disabled={accounts.filter((a) => !a.isArchived).length < 2}
            className="sw-btn-secondary"
          >
            <ArrowRightLeft className="h-4 w-4" />
            Transfer
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingAccount(null);
              setAccountModalOpen(true);
            }}
            className="sw-btn-primary"
          >
            <Plus className="h-4 w-4" />
            Add Account
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="sw-card">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Spending Balance</p>
          <p className="mt-2 text-2xl font-extrabold tabular-money text-brand-primary">
            {formatCurrency(summary.spendingBalancePaise)}
          </p>
          <p className="mt-1 text-xs text-ink-muted">Liquid bank, cash & wallet accounts</p>
        </div>
        <div className="sw-card">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Investment Balance</p>
          <p className="mt-2 text-2xl font-extrabold tabular-money text-brand-accent">
            {formatCurrency(summary.investmentBalancePaise)}
          </p>
          <p className="mt-1 text-xs text-ink-muted">Tracked separately from spending</p>
        </div>
        <div className="sw-card">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Combined Net Worth</p>
          <p className="mt-2 text-2xl font-extrabold tabular-money">
            {formatCurrency(summary.totalNetWorthPaise)}
          </p>
          <p className="mt-1 text-xs text-ink-muted">{summary.activeCount} active accounts</p>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold flex items-center gap-2">
          <Wallet className="h-4 w-4 text-brand-primary" />
          Spending & Cash Accounts ({spendingAccounts.length})
        </h2>
        <label className="flex items-center gap-2 text-xs text-ink-muted cursor-pointer">
          <input
            type="checkbox"
            checked={includeArchived}
            onChange={(e) => setIncludeArchived(e.target.checked)}
            className="h-3.5 w-3.5 rounded accent-emerald-600"
          />
          Show archived
        </label>
      </div>

      {error && <p className="text-sm text-rose-500">{error}</p>}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="sw-card h-36 animate-pulse bg-surface-elevated" />
          ))}
        </div>
      ) : spendingAccounts.length === 0 ? (
        <div className="sw-card text-center py-10 space-y-3">
          <p className="text-sm text-ink-muted">No spending accounts yet. Add your bank, UPI wallet, or cash wallet.</p>
          <button
            type="button"
            onClick={() => {
              setEditingAccount(null);
              setAccountModalOpen(true);
            }}
            className="sw-btn-primary"
          >
            <Plus className="h-4 w-4" />
            Add First Account
          </button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{spendingAccounts.map(renderAccountCard)}</div>
      )}

      {investmentAccounts.length > 0 && (
        <div className="space-y-3 pt-2">
          <h2 className="text-base font-bold flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-brand-accent" />
            Investment Accounts ({investmentAccounts.length})
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{investmentAccounts.map(renderAccountCard)}</div>
        </div>
      )}

      <AccountModal
        open={accountModalOpen}
        initialAccount={editingAccount}
        onClose={() => setAccountModalOpen(false)}
        onSave={handleSaveAccount}
      />
      <TransferModal
        open={transferOpen}
        accounts={accounts}
        defaultSourceId={transferSourceId}
        onClose={() => setTransferOpen(false)}
        onTransfer={handleTransfer}
      />
      <AccountHistoryDrawer account={historyAccount} onClose={() => setHistoryAccount(null)} />
    </div>
  );
}
