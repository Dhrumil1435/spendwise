import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Edit3, Archive, ArchiveRestore, Trash2, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { api, extractApiError } from '../services/api';
import { formatCurrency, paiseToRupees, rupeesToPaise } from '../utils/currency';
import { useAuth } from '../context/AuthContext';
import { useSync } from '../context/SyncContext';
import {
  cacheBudgetSummary,
  cacheCategories,
  getCachedBudgetSummary,
  getCachedCategories,
  queueOfflineCategoryCreate,
} from '../offline/offlineStore';

const COLOR_OPTIONS = ['#F97316', '#0EA5E9', '#EC4899', '#6366F1', '#8B5CF6', '#EF4444', '#14B8A6', '#059669', '#64748B'];

export function BudgetsCategoriesPage() {
  const { user } = useAuth();
  const { refreshPendingCount } = useSync();
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [budgetSummary, setBudgetSummary] = useState(null);
  const [budgetHistory, setBudgetHistory] = useState([]);
  const [categories, setCategories] = useState([]);
  const [includeArchived, setIncludeArchived] = useState(false);

  const [limitRupees, setLimitRupees] = useState('2000');
  const [rolloverEnabled, setRolloverEnabled] = useState(false);
  const [categoryCaps, setCategoryCaps] = useState({});
  const [budgetMsg, setBudgetMsg] = useState('');
  const [budgetErr, setBudgetErr] = useState('');

  // Category form state
  const [editingCat, setEditingCat] = useState(null);
  const [catName, setCatName] = useState('');
  const [catType, setCatType] = useState('expense');
  const [catColor, setCatColor] = useState('#059669');
  const [catSubs, setCatSubs] = useState('');
  const [catErr, setCatErr] = useState('');

  const loadAll = useCallback(async () => {
    try {
      const [bRes, hRes, cRes] = await Promise.all([
        api.get(`/budgets/${month}`),
        api.get('/budgets/history'),
        api.get(`/categories?includeArchived=${includeArchived}`),
      ]);
      const sum = bRes.data.data;
      setBudgetSummary(sum);
      setLimitRupees(String(paiseToRupees(sum.totalLimitPaise)));
      setRolloverEnabled(Boolean(sum.rolloverEnabled));
      const capsMap = {};
      for (const cl of sum.categoryBreakdown || []) {
        capsMap[cl.categoryName] = String(paiseToRupees(cl.limitPaise));
      }
      setCategoryCaps(capsMap);
      setBudgetHistory(hRes.data.data.history || []);
      setCategories(cRes.data.data.categories || []);
      if (user?.id) {
        await Promise.all([
          cacheBudgetSummary(user.id, month, sum),
          cacheCategories(user.id, cRes.data.data.categories || []),
        ]);
      }
    } catch (err) {
      if (user?.id) {
        const [cachedBudget, cachedCats] = await Promise.all([
          getCachedBudgetSummary(user.id, month),
          getCachedCategories(user.id),
        ]);
        if (cachedBudget) setBudgetSummary(cachedBudget);
        if (cachedCats.length) setCategories(cachedCats);
      }
      if (navigator.onLine) {
        setBudgetErr(extractApiError(err, 'Failed to load budget data'));
      }
    }
  }, [month, includeArchived, user?.id]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleBudgetSave = async (e) => {
    e.preventDefault();
    setBudgetMsg('');
    setBudgetErr('');
    try {
      const categoryLimits = Object.entries(categoryCaps)
        .filter(([, val]) => Number(val) > 0)
        .map(([categoryName, val]) => {
          const catObj = categories.find((c) => c.name === categoryName);
          return {
            categoryId: catObj?._id || null,
            categoryName,
            limitPaise: rupeesToPaise(val),
          };
        });

      await api.put(`/budgets/${month}`, {
        totalLimitPaise: rupeesToPaise(limitRupees),
        rolloverEnabled,
        categoryLimits,
      });
      setBudgetMsg('Monthly budget saved.');
      await loadAll();
    } catch (err) {
      setBudgetErr(extractApiError(err));
    }
  };

  const resetCatForm = () => {
    setEditingCat(null);
    setCatName('');
    setCatType('expense');
    setCatColor('#059669');
    setCatSubs('');
    setCatErr('');
  };

  const handleCategorySubmit = async (e) => {
    e.preventDefault();
    setCatErr('');
    const subcategories = catSubs
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    try {
      if (!navigator.onLine && !editingCat && user?.id) {
        await queueOfflineCategoryCreate(user.id, {
          name: catName.trim(),
          type: catType,
          color: catColor,
          subcategories,
        });
        await refreshPendingCount();
        resetCatForm();
        await loadAll();
        return;
      }
      if (editingCat) {
        await api.put(`/categories/${editingCat._id}`, {
          name: catName.trim(),
          type: catType,
          color: catColor,
          subcategories,
        });
      } else {
        await api.post('/categories', {
          name: catName.trim(),
          type: catType,
          color: catColor,
          subcategories,
        });
      }
      resetCatForm();
      await loadAll();
    } catch (err) {
      setCatErr(extractApiError(err));
    }
  };

  const handleDeleteCategory = async (cat) => {
    await api.delete(`/categories/${cat._id}`);
    await loadAll();
  };

  const handleArchiveCategory = async (cat) => {
    await api.patch(`/categories/${cat._id}/archive`, { isArchived: !cat.isArchived });
    await loadAll();
  };

  const util = budgetSummary?.utilizationPercent ?? 0;
  const barColor =
    util >= 100 ? 'bg-rose-600' : util >= 90 ? 'bg-rose-500' : util >= 75 ? 'bg-amber-500' : 'bg-brand-primary';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Budgets & Categories</h1>
          <p className="text-sm text-ink-muted">
            Customize monthly spending caps, category limits, and custom subcategories.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor="budget-month" className="text-xs font-semibold text-ink-muted">
            Month
          </label>
          <input
            id="budget-month"
            type="month"
            className="sw-input w-auto"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
          />
        </div>
      </div>

      {/* Budget Overview + Progress */}
      {budgetSummary && (
        <div className="sw-card space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                Monthly Budget ({month})
              </p>
              <div className="mt-1 flex items-baseline gap-3">
                <span className="text-2xl font-extrabold tabular-money">
                  {formatCurrency(budgetSummary.spentPaise)}
                </span>
                <span className="text-sm text-ink-muted tabular-money">
                  of {formatCurrency(budgetSummary.effectiveLimitPaise)}
                </span>
              </div>
              {budgetSummary.rolloverAmountPaise > 0 && (
                <p className="text-xs text-brand-primary mt-0.5">
                  Includes {formatCurrency(budgetSummary.rolloverAmountPaise)} unused rollover from previous month
                </p>
              )}
            </div>

            <div className="text-right">
              <p className="text-xs text-ink-muted">Remaining Budget</p>
              <p
                className={`text-xl font-extrabold tabular-money ${
                  budgetSummary.remainingPaise < 0 ? 'text-rose-500' : 'text-brand-primary'
                }`}
              >
                {formatCurrency(budgetSummary.remainingPaise)}
              </p>
              <p className="text-xs font-semibold text-ink-muted">{util}% utilized</p>
            </div>
          </div>

          <div className="h-3 w-full overflow-hidden rounded-full bg-surface-elevated">
            <div
              className={`h-full rounded-full transition-all duration-300 ${barColor}`}
              style={{ width: `${Math.min(100, util)}%` }}
            />
          </div>

          {util >= 75 && (
            <div
              className={`flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-semibold ${
                util >= 100
                  ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                  : 'bg-amber-500/10 text-amber-700 dark:text-amber-300'
              }`}
            >
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>
                {util >= 100
                  ? 'Spending has reached or exceeded 100% of your monthly budget.'
                  : util >= 90
                  ? 'Warning: 90% of your monthly budget has been used.'
                  : 'Heads up: 75% of your monthly budget has been used.'}
              </span>
            </div>
          )}

          {/* Budget Editor */}
          <form onSubmit={handleBudgetSave} className="space-y-4 pt-2 border-t border-surface-border">
            <div className="grid gap-4 sm:grid-cols-2 items-end">
              <div>
                <label htmlFor="budget-limit" className="sw-label">Monthly Budget Limit (₹)</label>
                <input
                  id="budget-limit"
                  type="number"
                  min="0"
                  step="1"
                  className="sw-input tabular-money"
                  value={limitRupees}
                  onChange={(e) => setLimitRupees(e.target.value)}
                  required
                />
              </div>
              <label className="flex items-center gap-2 text-sm cursor-pointer pb-2">
                <input
                  type="checkbox"
                  checked={rolloverEnabled}
                  onChange={(e) => setRolloverEnabled(e.target.checked)}
                  className="h-4 w-4 rounded accent-emerald-600"
                />
                <span>Roll over unused budget from prior month</span>
              </label>
            </div>

            <div>
              <p className="sw-label">Optional Category-Wise Monthly Caps (₹)</p>
              <div className="grid gap-2.5 sm:grid-cols-2 md:grid-cols-3">
                {categories
                  .filter((c) => !c.isArchived && c.type !== 'income')
                  .map((cat) => {
                    const spent = budgetSummary.byCategory?.[cat.name] || 0;
                    return (
                      <div key={cat._id} className="rounded-xl border border-surface-border p-2.5 space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold">{cat.name}</span>
                          <span className="tabular-money text-ink-muted">Spent {formatCurrency(spent)}</span>
                        </div>
                        <input
                          type="number"
                          min="0"
                          placeholder="No cap"
                          className="sw-input py-1.5 text-xs tabular-money"
                          value={categoryCaps[cat.name] || ''}
                          onChange={(e) =>
                            setCategoryCaps((prev) => ({ ...prev, [cat.name]: e.target.value }))
                          }
                        />
                      </div>
                    );
                  })}
              </div>
            </div>

            {budgetMsg && (
              <p className="text-xs font-medium text-emerald-600 flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {budgetMsg}
              </p>
            )}
            {budgetErr && <p className="text-xs text-rose-500">{budgetErr}</p>}

            <button type="submit" className="sw-btn-primary">
              Save Budget for {month}
            </button>
          </form>
        </div>
      )}

      {/* Categories Section */}
      <div className="grid gap-6 lg:grid-cols-3">
        <form onSubmit={handleCategorySubmit} className="sw-card space-y-3.5 h-fit">
          <h2 className="text-base font-bold">{editingCat ? 'Edit Category' : 'Add Custom Category'}</h2>
          <div>
            <label htmlFor="cat-name" className="sw-label">Category Name</label>
            <input
              id="cat-name"
              className="sw-input"
              placeholder="e.g. Subscriptions"
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              required
            />
          </div>
          <div>
            <label htmlFor="cat-type" className="sw-label">Type</label>
            <select id="cat-type" className="sw-input" value={catType} onChange={(e) => setCatType(e.target.value)}>
              <option value="expense">Expense</option>
              <option value="income">Income</option>
              <option value="both">Both</option>
            </select>
          </div>
          <div>
            <label htmlFor="cat-subs" className="sw-label">Subcategories (comma-separated)</label>
            <input
              id="cat-subs"
              className="sw-input"
              placeholder="OTT, Cloud, Music"
              value={catSubs}
              onChange={(e) => setCatSubs(e.target.value)}
            />
          </div>
          <div>
            <span className="sw-label">Color</span>
            <div className="flex flex-wrap gap-2">
              {COLOR_OPTIONS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCatColor(c)}
                  className={`h-6 w-6 rounded-full border-2 ${catColor === c ? 'border-ink-primary scale-110' : 'border-transparent'}`}
                  style={{ backgroundColor: c }}
                  aria-label={`Color ${c}`}
                />
              ))}
            </div>
          </div>
          {catErr && <p className="text-xs text-rose-500">{catErr}</p>}
          <div className="flex gap-2">
            <button type="submit" className="sw-btn-primary flex-1">
              <Plus className="h-4 w-4" />
              {editingCat ? 'Update' : 'Add Category'}
            </button>
            {editingCat && (
              <button type="button" onClick={resetCatForm} className="sw-btn-secondary">
                Cancel
              </button>
            )}
          </div>
        </form>

        <div className="lg:col-span-2 sw-card space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold">Your Categories ({categories.length})</h2>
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

          <div className="grid gap-3 sm:grid-cols-2">
            {categories.map((cat) => (
              <div
                key={cat._id}
                className={`rounded-xl border border-surface-border p-3.5 flex items-start justify-between gap-3 ${
                  cat.isArchived ? 'opacity-60' : ''
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <span
                    className="mt-1 h-3 w-3 rounded-full shrink-0"
                    style={{ backgroundColor: cat.color || '#059669' }}
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-bold truncate">
                      {cat.name}{' '}
                      {cat.isArchived && <span className="text-[10px] font-normal text-ink-muted">(Archived)</span>}
                    </p>
                    <p className="text-[11px] text-ink-muted capitalize">{cat.type}</p>
                    {cat.subcategories?.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {cat.subcategories.map((s) => (
                          <span key={s} className="rounded-md bg-surface-elevated px-1.5 py-0.5 text-[10px]">
                            {s}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCat(cat);
                      setCatName(cat.name);
                      setCatType(cat.type);
                      setCatColor(cat.color || '#059669');
                      setCatSubs((cat.subcategories || []).join(', '));
                    }}
                    className="sw-btn-ghost p-1"
                    aria-label={`Edit ${cat.name}`}
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleArchiveCategory(cat)}
                    className="sw-btn-ghost p-1"
                    aria-label={`Archive ${cat.name}`}
                  >
                    {cat.isArchived ? <ArchiveRestore className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteCategory(cat)}
                    className="sw-btn-ghost p-1 text-rose-500"
                    aria-label={`Delete ${cat.name}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Monthly Budget History */}
      {budgetHistory.length > 0 && (
        <div className="sw-card space-y-3">
          <h2 className="text-base font-bold">Monthly Budget History</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {budgetHistory.map((item) => (
              <button
                key={item.month}
                type="button"
                onClick={() => setMonth(item.month)}
                className="text-left rounded-xl border border-surface-border p-3.5 hover:bg-surface-elevated/60 transition"
              >
                <div className="flex justify-between text-xs font-semibold">
                  <span>{item.month}</span>
                  <span>{item.utilizationPercent}%</span>
                </div>
                <p className="mt-1 text-sm font-bold tabular-money">
                  {formatCurrency(item.spentPaise)} / {formatCurrency(item.effectiveLimitPaise)}
                </p>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
