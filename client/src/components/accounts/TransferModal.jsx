import React, { useState, useEffect } from 'react';
import { ArrowRightLeft, X } from 'lucide-react';
import { rupeesToPaise, formatCurrency } from '../../utils/currency';
import { extractApiError } from '../../services/api';

export function TransferModal({ open, accounts, defaultSourceId, onClose, onTransfer }) {
  const activeAccounts = accounts.filter((a) => !a.isArchived);
  const [sourceAccountId, setSourceAccountId] = useState('');
  const [destinationAccountId, setDestinationAccountId] = useState('');
  const [amountRupees, setAmountRupees] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('bank_transfer');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState('Account transfer');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      const firstId = defaultSourceId || activeAccounts[0]?._id || '';
      const secondId = activeAccounts.find((a) => a._id !== firstId)?._id || '';
      setSourceAccountId(firstId);
      setDestinationAccountId(secondId);
      setAmountRupees('');
      setDescription('Account transfer');
      setNotes('');
      setError('');
    }
  }, [open, defaultSourceId]);

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const amountPaise = rupeesToPaise(amountRupees);
    if (amountPaise <= 0) {
      setError('Enter an amount greater than ₹0');
      return;
    }
    if (sourceAccountId === destinationAccountId) {
      setError('Source and destination accounts must be different');
      return;
    }
    setSubmitting(true);
    try {
      await onTransfer({
        sourceAccountId,
        destinationAccountId,
        amountPaise,
        paymentMethod,
        date: new Date(`${date}T12:00:00`).toISOString(),
        description: description.trim() || 'Account transfer',
        notes: notes.trim(),
      });
      onClose();
    } catch (err) {
      setError(extractApiError(err, 'Transfer failed'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
      <div className="sw-card w-full max-w-md space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ArrowRightLeft className="h-4 w-4 text-brand-accent" />
            <h2 className="text-lg font-bold">Transfer Between Accounts</h2>
          </div>
          <button type="button" onClick={onClose} className="sw-btn-ghost p-1.5" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="rounded-xl bg-brand-accent-soft px-3 py-2 text-xs text-indigo-700 dark:text-indigo-300">
          Transfers move funds between your accounts without affecting monthly income, expenses, or spending budgets.
        </p>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label htmlFor="tx-src" className="sw-label">From Account</label>
            <select id="tx-src" className="sw-input" value={sourceAccountId} onChange={(e) => setSourceAccountId(e.target.value)} required>
              {activeAccounts.map((acc) => (
                <option key={acc._id} value={acc._id}>
                  {acc.name} ({formatCurrency(acc.currentBalancePaise)})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="tx-dest" className="sw-label">To Account</label>
            <select id="tx-dest" className="sw-input" value={destinationAccountId} onChange={(e) => setDestinationAccountId(e.target.value)} required>
              {activeAccounts.map((acc) => (
                <option key={acc._id} value={acc._id}>
                  {acc.name} ({formatCurrency(acc.currentBalancePaise)})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="tx-amt" className="sw-label">Amount (₹)</label>
              <input
                id="tx-amt"
                type="number"
                step="0.01"
                min="0.01"
                className="sw-input tabular-money"
                placeholder="1000"
                value={amountRupees}
                onChange={(e) => setAmountRupees(e.target.value)}
                required
              />
            </div>
            <div>
              <label htmlFor="tx-date" className="sw-label">Date</label>
              <input id="tx-date" type="date" className="sw-input" value={date} onChange={(e) => setDate(e.target.value)} required />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="tx-method" className="sw-label">Method</label>
              <select id="tx-method" className="sw-input" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="upi">UPI</option>
                <option value="net_banking">Net Banking</option>
                <option value="cash">Cash</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label htmlFor="tx-desc" className="sw-label">Description</label>
              <input id="tx-desc" className="sw-input" value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
          </div>

          <div>
            <label htmlFor="tx-notes" className="sw-label">Notes (Optional)</label>
            <input id="tx-notes" className="sw-input" placeholder="Reference note" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>

          {error && <p className="text-xs font-medium text-rose-500">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="sw-btn-secondary">Cancel</button>
            <button type="submit" disabled={submitting || activeAccounts.length < 2} className="sw-btn-primary">
              {submitting ? 'Transferring...' : 'Execute Transfer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
