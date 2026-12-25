import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { paiseToRupees, rupeesToPaise, formatCurrency } from '../../utils/currency';
import { extractApiError } from '../../services/api';

const FALLBACK_CATEGORIES = [
  'Food',
  'Travel',
  'Shopping',
  'Education',
  'Entertainment',
  'Healthcare',
  'Recharge',
  'Bills',
  'Personal',
  'Investment',
  'Other',
];

const PAYMENT_OPTIONS = [
  { value: 'upi', label: 'UPI' },
  { value: 'cash', label: 'Cash' },
  { value: 'debit_card', label: 'Debit Card' },
  { value: 'credit_card', label: 'Credit Card' },
  { value: 'net_banking', label: 'Net Banking' },
  { value: 'bank_transfer', label: 'Bank Transfer' },
  { value: 'other', label: 'Other' },
];

export function TransactionModal({
  open,
  accounts,
  categories = [],
  initialTransaction,
  defaultType = 'expense',
  onClose,
  onSave,
}) {
  const activeAccounts = accounts.filter((a) => !a.isArchived);
  const [type, setType] = useState(defaultType);
  const [amountRupees, setAmountRupees] = useState('');
  const [accountId, setAccountId] = useState('');
  const [destinationAccountId, setDestinationAccountId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [categoryName, setCategoryName] = useState('Food');
  const [subcategory, setSubcategory] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('upi');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState('');
  const [merchant, setMerchant] = useState('');
  const [notes, setNotes] = useState('');
  const [isRecurring, setIsRecurring] = useState(false);
  const [frequency, setFrequency] = useState('monthly');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const categoryChoices = categories.length
    ? categories.filter((c) => !c.isArchived)
    : FALLBACK_CATEGORIES.map((name) => ({ _id: '', name, subcategories: [] }));

  useEffect(() => {
    if (!open) return;
    if (initialTransaction) {
      setType(initialTransaction.type || 'expense');
      setAmountRupees(String(paiseToRupees(initialTransaction.amountPaise || 0)));
      setAccountId(initialTransaction.accountId?._id || initialTransaction.accountId || '');
      setDestinationAccountId(
        initialTransaction.destinationAccountId?._id || initialTransaction.destinationAccountId || ''
      );
      setCategoryId(initialTransaction.categoryId || '');
      setCategoryName(initialTransaction.categoryName || 'Other');
      setSubcategory(initialTransaction.subcategory || '');
      setPaymentMethod(initialTransaction.paymentMethod || 'upi');
      setDate(
        initialTransaction.date ? new Date(initialTransaction.date).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10)
      );
      setDescription(initialTransaction.description || '');
      setMerchant(initialTransaction.merchant || '');
      setNotes(initialTransaction.notes || '');
      setIsRecurring(Boolean(initialTransaction.isRecurring));
      setFrequency(initialTransaction.recurringRule?.frequency || 'monthly');
    } else {
      const firstId = activeAccounts[0]?._id || '';
      const secondId = activeAccounts.find((a) => a._id !== firstId)?._id || '';
      setType(defaultType);
      setAmountRupees('');
      setAccountId(firstId);
      setDestinationAccountId(secondId);
      const firstCat = categoryChoices[0];
      setCategoryId(firstCat?._id || '');
      setCategoryName(firstCat?.name || 'Food');
      setSubcategory('');
      setPaymentMethod(defaultType === 'transfer' ? 'bank_transfer' : 'upi');
      setDate(new Date().toISOString().slice(0, 10));
      setDescription('');
      setMerchant('');
      setNotes('');
      setIsRecurring(false);
      setFrequency('monthly');
    }
    setError('');
  }, [open, initialTransaction, defaultType]);

  if (!open) return null;

  const selectedCatObj = categoryChoices.find((c) => (c._id && c._id === categoryId) || c.name === categoryName);

  const handleCategoryChange = (val) => {
    const found = categoryChoices.find((c) => (c._id ? c._id === val : c.name === val));
    if (found) {
      setCategoryId(found._id || '');
      setCategoryName(found.name);
      setSubcategory('');
    } else {
      setCategoryId('');
      setCategoryName(val);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const amountPaise = rupeesToPaise(amountRupees);
    if (amountPaise <= 0) {
      setError('Amount must be greater than ₹0');
      return;
    }
    if (type === 'transfer' && accountId === destinationAccountId) {
      setError('Source and destination accounts must be different');
      return;
    }
    setSubmitting(true);
    try {
      await onSave({
        type,
        amountPaise,
        accountId,
        destinationAccountId: type === 'transfer' ? destinationAccountId : null,
        categoryId: type === 'transfer' ? null : categoryId || null,
        categoryName: type === 'transfer' ? 'Transfer' : categoryName,
        subcategory: type === 'transfer' ? '' : subcategory,
        paymentMethod,
        date: new Date(`${date}T12:00:00`).toISOString(),
        description: description.trim(),
        merchant: merchant.trim(),
        notes: notes.trim(),
        isRecurring,
        recurringRule: isRecurring ? { frequency } : undefined,
      });
      onClose();
    } catch (err) {
      setError(extractApiError(err, 'Unable to save transaction'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="sw-card w-full max-w-lg space-y-4 my-8">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">{initialTransaction ? 'Edit Transaction' : 'New Transaction'}</h2>
          <button type="button" onClick={onClose} className="sw-btn-ghost p-1.5" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Type Tabs */}
        <div className="grid grid-cols-3 gap-2 rounded-xl bg-surface-elevated p-1">
          {['expense', 'income', 'transfer'].map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setType(t)}
              className={`rounded-lg py-2 text-xs font-semibold capitalize transition ${
                type === t
                  ? 'bg-surface-card text-ink-primary shadow-sm'
                  : 'text-ink-muted hover:text-ink-primary'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="tx-amount" className="sw-label">Amount (₹)</label>
              <input
                id="tx-amount"
                type="number"
                step="0.01"
                min="0.01"
                className="sw-input tabular-money text-base font-bold"
                placeholder="0.00"
                value={amountRupees}
                onChange={(e) => setAmountRupees(e.target.value)}
                required
              />
            </div>
            <div>
              <label htmlFor="tx-date-input" className="sw-label">Date</label>
              <input
                id="tx-date-input"
                type="date"
                className="sw-input"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="tx-account" className="sw-label">{type === 'transfer' ? 'From Account' : 'Account'}</label>
              <select id="tx-account" className="sw-input" value={accountId} onChange={(e) => setAccountId(e.target.value)} required>
                {activeAccounts.map((acc) => (
                  <option key={acc._id} value={acc._id}>
                    {acc.name} ({formatCurrency(acc.currentBalancePaise)})
                  </option>
                ))}
              </select>
            </div>

            {type === 'transfer' ? (
              <div>
                <label htmlFor="tx-dest-account" className="sw-label">To Account</label>
                <select
                  id="tx-dest-account"
                  className="sw-input"
                  value={destinationAccountId}
                  onChange={(e) => setDestinationAccountId(e.target.value)}
                  required
                >
                  {activeAccounts.map((acc) => (
                    <option key={acc._id} value={acc._id}>
                      {acc.name} ({formatCurrency(acc.currentBalancePaise)})
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label htmlFor="tx-category" className="sw-label">Category</label>
                <select
                  id="tx-category"
                  className="sw-input"
                  value={categoryId || categoryName}
                  onChange={(e) => handleCategoryChange(e.target.value)}
                >
                  {categoryChoices.map((cat) => (
                    <option key={cat._id || cat.name} value={cat._id || cat.name}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="tx-pay" className="sw-label">Payment Method</label>
              <select id="tx-pay" className="sw-input" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
                {PAYMENT_OPTIONS.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
            {type !== 'transfer' && (
              <div>
                <label htmlFor="tx-subcat" className="sw-label">Subcategory (Optional)</label>
                {selectedCatObj?.subcategories?.length ? (
                  <select id="tx-subcat" className="sw-input" value={subcategory} onChange={(e) => setSubcategory(e.target.value)}>
                    <option value="">None</option>
                    {selectedCatObj.subcategories.map((sub) => (
                      <option key={sub} value={sub}>{sub}</option>
                    ))}
                  </select>
                ) : (
                  <input
                    id="tx-subcat"
                    className="sw-input"
                    placeholder="e.g. Groceries"
                    value={subcategory}
                    onChange={(e) => setSubcategory(e.target.value)}
                  />
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="tx-desc-input" className="sw-label">Description</label>
              <input
                id="tx-desc-input"
                className="sw-input"
                placeholder="e.g. Weekly groceries"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="tx-merchant" className="sw-label">Merchant / Receiver</label>
              <input
                id="tx-merchant"
                className="sw-input"
                placeholder="e.g. BigBasket, Swiggy"
                value={merchant}
                onChange={(e) => setMerchant(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label htmlFor="tx-notes-input" className="sw-label">Notes</label>
            <input
              id="tx-notes-input"
              className="sw-input"
              placeholder="Optional reference notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-1">
            <label className="flex items-center gap-2 text-xs text-ink-muted cursor-pointer">
              <input
                type="checkbox"
                checked={isRecurring}
                onChange={(e) => setIsRecurring(e.target.checked)}
                className="h-4 w-4 rounded accent-emerald-600"
              />
              <span>Recurring transaction</span>
            </label>
            {isRecurring && (
              <select
                className="sw-input w-auto py-1.5 text-xs"
                value={frequency}
                onChange={(e) => setFrequency(e.target.value)}
              >
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
              </select>
            )}
          </div>

          {error && <p className="text-xs font-medium text-rose-500">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="sw-btn-secondary">Cancel</button>
            <button type="submit" disabled={submitting || activeAccounts.length === 0} className="sw-btn-primary">
              {submitting ? 'Saving...' : initialTransaction ? 'Update Transaction' : 'Save Transaction'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
