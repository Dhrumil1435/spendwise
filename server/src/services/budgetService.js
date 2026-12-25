import mongoose from 'mongoose';
import { Budget } from '../models/Budget.js';
import { Notification } from '../models/Notification.js';
import { Transaction } from '../models/Transaction.js';
import { User } from '../models/User.js';

export function getMonthRange(monthStr) {
  const [year, month] = monthStr.split('-').map(Number);
  const start = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0));
  const end = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));
  return { start, end };
}

export function getPreviousMonthStr(monthStr) {
  const [year, month] = monthStr.split('-').map(Number);
  const prevDate = new Date(Date.UTC(year, month - 2, 1));
  return `${prevDate.getUTCFullYear()}-${String(prevDate.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function getCurrentMonthStr(date = new Date()) {
  const d = new Date(date);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

/**
 * Computes exact monthly expense total (excluding transfers and income) and category breakdown.
 */
export async function computeMonthlyExpenseBreakdown(userId, monthStr) {
  const { start, end } = getMonthRange(monthStr);
  const oid = new mongoose.Types.ObjectId(userId);

  const rows = await Transaction.aggregate([
    {
      $match: {
        userId: oid,
        isDeleted: false,
        type: 'expense',
        date: { $gte: start, $lte: end },
      },
    },
    {
      $group: {
        _id: '$categoryName',
        spentPaise: { $sum: '$amountPaise' },
        count: { $sum: 1 },
      },
    },
  ]);

  let totalSpentPaise = 0;
  const byCategory = {};
  for (const row of rows) {
    totalSpentPaise += row.spentPaise;
    const key = row._id || 'Other';
    byCategory[key] = (byCategory[key] || 0) + row.spentPaise;
  }

  return { totalSpentPaise, byCategory };
}

export async function getOrCreateMonthBudget(userId, monthStr) {
  let budget = await Budget.findOne({ userId, month: monthStr });
  if (!budget) {
    const user = await User.findById(userId);
    const defaultLimit = user?.defaultMonthlyBudgetPaise ?? 200000;
    budget = await Budget.create({
      userId,
      month: monthStr,
      totalLimitPaise: defaultLimit,
    });
  }
  return budget;
}

export async function computeRolloverPaise(userId, monthStr) {
  const prevMonth = getPreviousMonthStr(monthStr);
  const prevBudget = await Budget.findOne({ userId, month: prevMonth });
  if (!prevBudget) return 0;

  const { totalSpentPaise } = await computeMonthlyExpenseBreakdown(userId, prevMonth);
  const prevEffective = prevBudget.totalLimitPaise + (prevBudget.rolloverAmountPaise || 0);
  return Math.max(0, prevEffective - totalSpentPaise);
}

export async function getBudgetSummaryForMonth(userId, monthStr) {
  const budget = await getOrCreateMonthBudget(userId, monthStr);
  const { totalSpentPaise, byCategory } = await computeMonthlyExpenseBreakdown(userId, monthStr);

  const rolloverPaise = budget.rolloverEnabled
    ? budget.rolloverAmountPaise || (await computeRolloverPaise(userId, monthStr))
    : 0;

  const effectiveLimitPaise = budget.totalLimitPaise + rolloverPaise;
  const remainingPaise = effectiveLimitPaise - totalSpentPaise;
  const utilizationPercent =
    effectiveLimitPaise > 0
      ? Math.round((totalSpentPaise / effectiveLimitPaise) * 1000) / 10
      : 0;

  const categoryBreakdown = (budget.categoryLimits || []).map((cl) => {
    const spent = byCategory[cl.categoryName] || 0;
    const util = cl.limitPaise > 0 ? Math.round((spent / cl.limitPaise) * 1000) / 10 : 0;
    return {
      categoryId: cl.categoryId,
      categoryName: cl.categoryName,
      limitPaise: cl.limitPaise,
      spentPaise: spent,
      remainingPaise: cl.limitPaise - spent,
      utilizationPercent: util,
    };
  });

  return {
    budget,
    month: monthStr,
    totalLimitPaise: budget.totalLimitPaise,
    rolloverEnabled: budget.rolloverEnabled,
    rolloverAmountPaise: rolloverPaise,
    effectiveLimitPaise,
    spentPaise: totalSpentPaise,
    remainingPaise,
    utilizationPercent,
    byCategory,
    categoryBreakdown,
  };
}

/**
 * Evaluates 75%, 90%, and 100% spending thresholds and persists deduplicated alerts.
 */
export async function evaluateBudgetAlerts(userId, dateValue = new Date()) {
  const monthStr = getCurrentMonthStr(dateValue);
  const summary = await getBudgetSummaryForMonth(userId, monthStr);
  const { budget, utilizationPercent, spentPaise, effectiveLimitPaise } = summary;

  if (effectiveLimitPaise <= 0) return [];

  const user = await User.findById(userId);
  if (user?.notificationPreferences?.budgetAlerts === false) {
    return [];
  }

  const thresholds = [
    { level: 75, severity: 'info', label: '75% of monthly budget reached' },
    { level: 90, severity: 'warning', label: '90% of monthly budget reached' },
    { level: 100, severity: 'critical', label: 'Monthly budget limit reached or exceeded (100%+)' },
  ];

  const createdAlerts = [];
  for (const t of thresholds) {
    if (utilizationPercent >= t.level && !(budget.alertsSent || []).includes(t.level)) {
      const dedupeKey = `budget_${monthStr}_${t.level}`;
      try {
        const notif = await Notification.create({
          userId,
          type: 'budget_alert',
          title: `${t.level}% Budget Alert (${monthStr})`,
          message: `${t.label}. Spent ₹${(spentPaise / 100).toFixed(2)} of ₹${(effectiveLimitPaise / 100).toFixed(2)} (${utilizationPercent}%).`,
          severity: t.severity,
          dedupeKey,
          metadata: { month: monthStr, threshold: t.level, utilizationPercent },
        });
        createdAlerts.push(notif);
      } catch {
        // Ignore duplicate key if already emitted
      }
      if (!budget.alertsSent.includes(t.level)) {
        budget.alertsSent.push(t.level);
      }
    }
  }

  if (createdAlerts.length > 0) {
    await budget.save();
  }

  return createdAlerts;
}
