import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { paiseToRupees, rupeesToPaise } from '../../utils/currency';
import { extractApiError } from '../../services/api';

const ACCOUNT_TYPE_OPTIONS = [
  { value: 'bank', label: 'Bank Account' },
  { value: 'savings', label: 'Savings Account' },
  { value: 'cash', label: 'Cash Wallet' },
  { value: 'wallet', label: 'Digital Wallet' },
  { value: 'credit_card', label: 'Credit Card' },
  { value: 'investment', label: 'Investment Account' },
  { value: 'other', label: 'Other' },
];

const COLOR_PRESETS = ['#059669', '#0D9488', '#4F46E5', '#2563EB', '#D97706', '#E11D48', '#0F172A'];

export function AccountModal({ open, initialAccount, onClose, onSave }) {
  const [name, setName] = useState('');
  const [type, setType] = useState('bank');
  const [isInvestmentAccount, setIsInvestmentAccount] = useState(false);
  const [openingRupees, setOpeningRupees] = useState('0');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState('#059669');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (initialAccount) {
      setName(initialAccount.name || '');
      setType(initialAccount.type || 'bank');
      setIsInvestmentAccount(Boolean(initialAccount.isInvestmentAccount));
      setOpeningRupees(String(paiseToRupees(initialAccount.openingBalancePaise || 0)));
      setDescription(initialAccount.description || '');
      setColor(initialAccount.color || '#059669');
    } else {
      setName('');
      setType('bank');
      setIsInvestmentAccount(false);
      setOpeningRupees('0');
      setDescription('');
      setColor('#059669');
    }
    setError('');
  }, [initialAccount, open]);

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await onSave({
        name: name.trim(),
        type,
        isInvestmentAccount: type === 'investment' ? true : isInvestmentAccount,
        openingBalancePaise: rupeesToPaise(openingRupees),
        description: description.trim(),
        color,
      });
      onClose();
    } catch (err) {
      setError(extractApiError(err, 'Unable to save account'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
      <div className="sw-card w-full max-w-md space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">{initialAccount ? 'Edit Account' : 'Add Financial Account'}</h2>
          <button type="button" onClick={onClose} className="sw-btn-ghost p-1.5" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label htmlFor="acc-name" className="sw-label">Account Name</label>
            <input
              id="acc-name"
              className="sw-input"
              placeholder="e.g. Bank of Baroda, Zerodha Kite, Cash Wallet"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="acc-type" className="sw-label">Account Type</label>
              <select
                id="acc-type"
                className="sw-input"
                value={type}
                onChange={(e) => {
                  const nextType = e.target.value;
                  setType(nextType);
                  if (nextType === 'investment') setIsInvestmentAccount(true);
                }}
              >
                {ACCOUNT_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="acc-balance" className="sw-label">Opening Balance (₹)</label>
              <input
                id="acc-balance"
                type="number"
                step="0.01"
                className="sw-input tabular-money"
                value={openingRupees}
                onChange={(e) => setOpeningRupees(e.target.value)}
                required
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-ink-muted cursor-pointer">
            <input
              type="checkbox"
              checked={type === 'investment' || isInvestmentAccount}
              disabled={type === 'investment'}
              onChange={(e) => setIsInvestmentAccount(e.target.checked)}
              className="h-4 w-4 rounded accent-emerald-600"
            />
            <span>Treat as Investment Account (excluded from ordinary spending balance)</span>
          </label>

          <div>
            <label htmlFor="acc-desc" className="sw-label">Description (Optional)</label>
            <input
              id="acc-desc"
              className="sw-input"
              placeholder="Primary salary bank account"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div>
            <span className="sw-label">Color Accent</span>
            <div className="flex gap-2">
              {COLOR_PRESETS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`h-7 w-7 rounded-full border-2 transition ${
                    color === c ? 'border-ink-primary scale-110' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: c }}
                  aria-label={`Select color ${c}`}
                />
              ))}
            </div>
          </div>

          {error && <p className="text-xs font-medium text-rose-500">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="sw-btn-secondary">Cancel</button>
            <button type="submit" disabled={submitting} className="sw-btn-primary">
              {submitting ? 'Saving...' : initialAccount ? 'Save Changes' : 'Create Account'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
