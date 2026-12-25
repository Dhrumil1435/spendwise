import { z } from 'zod';
import { Budget } from '../models/Budget.js';
import { AppError } from '../middleware/errorHandler.js';
import {
  computeRolloverPaise,
  evaluateBudgetAlerts,
  getBudgetSummaryForMonth,
  getCurrentMonthStr,
} from '../services/budgetService.js';

const upsertBudgetSchema = z.object({
  totalLimitPaise: z.number().int().min(0),
  rolloverEnabled: z.boolean().optional().default(false),
  categoryLimits: z
    .array(
      z.object({
        categoryId: z.string().nullable().optional(),
        categoryName: z.string().trim().min(1),
        limitPaise: z.number().int().min(0),
      })
    )
    .optional()
    .default([]),
});

export async function getMonthlyBudget(req, res, next) {
  try {
    const month = req.params.month || req.query.month || getCurrentMonthStr();
    if (!/^\d{4}-\d{2}$/.test(month)) {
      throw new AppError('Month must be in YYYY-MM format', 400, 'INVALID_MONTH');
    }

    const summary = await getBudgetSummaryForMonth(req.user.id, month);
    res.json({ success: true, data: summary });
  } catch (err) {
    next(err);
  }
}

export async function upsertMonthlyBudget(req, res, next) {
  try {
    const month = req.params.month || getCurrentMonthStr();
    if (!/^\d{4}-\d{2}$/.test(month)) {
      throw new AppError('Month must be in YYYY-MM format', 400, 'INVALID_MONTH');
    }

    const parsed = upsertBudgetSchema.parse(req.body);
    const rolloverAmountPaise = parsed.rolloverEnabled
      ? await computeRolloverPaise(req.user.id, month)
      : 0;

    let budget = await Budget.findOne({ userId: req.user.id, month });
    if (!budget) {
      budget = await Budget.create({
        userId: req.user.id,
        month,
        totalLimitPaise: parsed.totalLimitPaise,
        rolloverEnabled: parsed.rolloverEnabled,
        rolloverAmountPaise,
        categoryLimits: parsed.categoryLimits,
      });
    } else {
      budget.totalLimitPaise = parsed.totalLimitPaise;
      budget.rolloverEnabled = parsed.rolloverEnabled;
      budget.rolloverAmountPaise = rolloverAmountPaise;
      budget.categoryLimits = parsed.categoryLimits;
      budget.alertsSent = []; // Re-evaluate thresholds if budget limit changed
      budget.syncVersion = (budget.syncVersion || 1) + 1;
      await budget.save();
    }

    await evaluateBudgetAlerts(req.user.id, new Date(`${month}-15T12:00:00Z`));
    const summary = await getBudgetSummaryForMonth(req.user.id, month);

    res.json({ success: true, data: summary });
  } catch (err) {
    next(err);
  }
}

export async function listBudgetHistory(req, res, next) {
  try {
    const budgets = await Budget.find({ userId: req.user.id }).sort({ month: -1 }).limit(24);
    const history = await Promise.all(budgets.map((b) => getBudgetSummaryForMonth(req.user.id, b.month)));
    res.json({ success: true, data: { history } });
  } catch (err) {
    next(err);
  }
}
