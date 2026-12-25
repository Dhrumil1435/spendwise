import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { api, extractApiError } from '../../services/api';
import { formatCurrency } from '../../utils/currency';

export function AccountHistoryDrawer({ account, onClose }) {
  const [history, setHistory] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!account) return;
    setLoading(true);
    setError('');
    api
      .get(`/accounts/${account._id}/history`)
      .then((res) => setHistory(res.data.data))
      .catch((err) => setError(extractApiError(err)))
      .finally(() => setLoading(false));
  }, [account]);

  if (!account) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-sm">
      <div className="h-full w-full max-w-lg bg-surface-card border-l border-surface-border p-6 overflow-y-auto space-y-5">
        <div className="flex items-center justify-between border-b border-surface-border pb-4">
          <div>
            <h2 className="text-lg font-bold">{account.name} History</h2>
            <p className="text-xs text-ink-muted">
              Current Balance:{' '}
              <span className="tabular-money font-semibold text-ink-primary">
                {formatCurrency(account.currentBalancePaise)}
              </span>
            </p>
          </div>
          <button type="button" onClick={onClose} className="sw-btn-ghost p-1.5" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>

        {loading && <p className="text-sm text-ink-muted">Loading account activity...</p>}
        {error && <p className="text-sm text-rose-500">{error}</p>}

        {history && (
          <div className="space-y-4">
            <div className="rounded-xl bg-surface-elevated p-3.5 flex justify-between text-xs">
              <span className="text-ink-muted">Opening Balance</span>
              <span className="tabular-money font-semibold">{formatCurrency(history.account.openingBalancePaise)}</span>
            </div>

            {history.transactions.length === 0 ? (
              <p className="text-sm text-ink-muted py-8 text-center">No transactions recorded on this account yet.</p>
            ) : (
              <div className="space-y-2">
                {history.transactions.map((tx) => {
                  const isSource = tx.accountId?._id === account._id || tx.accountId === account._id;
                  const isCredit = tx.type === 'income' || (tx.type === 'transfer' && !isSource);
                  return (
                    <div key={tx._id} className="rounded-xl border border-surface-border p-3 flex items-center justify-between">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate">{tx.description || tx.type}</p>
                        <p className="text-xs text-ink-muted">
                          {new Date(tx.date).toLocaleDateString('en-IN')} · {tx.type.toUpperCase()} · {tx.paymentMethod.replace('_', ' ')}
                        </p>
                      </div>
                      <span
                        className={`tabular-money text-sm font-bold ${
                          isCredit ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {isCredit ? '+' : '-'}
                        {formatCurrency(tx.amountPaise)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
