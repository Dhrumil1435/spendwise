import mongoose from 'mongoose';
import { Account } from '../models/Account.js';
import { Transaction } from '../models/Transaction.js';
import { AppError } from '../middleware/errorHandler.js';
import { getBudgetSummaryForMonth, getCurrentMonthStr, getMonthRange, getPreviousMonthStr } from '../services/budgetService.js';

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

async function buildMonthlyReportData(userId, monthStr) {
  const oid = new mongoose.Types.ObjectId(userId);
  const { start, end } = getMonthRange(monthStr);

  // Exclude transfers from income/expense aggregations
  const [typeTotals, categoryBreakdown, accountBreakdown, paymentBreakdown, dailyTrend] = await Promise.all([
    Transaction.aggregate([
      {
        $match: {
          userId: oid,
          isDeleted: false,
          type: { $in: ['income', 'expense'] },
          date: { $gte: start, $lte: end },
        },
      },
      { $group: { _id: '$type', totalPaise: { $sum: '$amountPaise' }, count: { $sum: 1 } } },
    ]),
    Transaction.aggregate([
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
          _id: { $ifNull: ['$categoryName', 'Other'] },
          totalPaise: { $sum: '$amountPaise' },
          count: { $sum: 1 },
        },
      },
      { $sort: { totalPaise: -1 } },
    ]),
    Transaction.aggregate([
      {
        $match: {
          userId: oid,
          isDeleted: false,
          type: 'expense',
          date: { $gte: start, $lte: end },
        },
      },
      { $group: { _id: '$accountId', totalPaise: { $sum: '$amountPaise' }, count: { $sum: 1 } } },
      {
        $lookup: {
          from: 'accounts',
          localField: '_id',
          foreignField: '_id',
          as: 'account',
        },
      },
      { $unwind: { path: '$account', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          accountId: '$_id',
          accountName: { $ifNull: ['$account.name', 'Account'] },
          color: { $ifNull: ['$account.color', '#059669'] },
          totalPaise: 1,
          count: 1,
        },
      },
      { $sort: { totalPaise: -1 } },
    ]),
    Transaction.aggregate([
      {
        $match: {
          userId: oid,
          isDeleted: false,
          type: 'expense',
          date: { $gte: start, $lte: end },
        },
      },
      { $group: { _id: '$paymentMethod', totalPaise: { $sum: '$amountPaise' }, count: { $sum: 1 } } },
      { $sort: { totalPaise: -1 } },
    ]),
    Transaction.aggregate([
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
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$date' } },
          totalPaise: { $sum: '$amountPaise' },
        },
      },
      { $sort: { _id: 1 } },
    ]),
  ]);

  let totalIncomePaise = 0;
  let totalExpensesPaise = 0;
  for (const row of typeTotals) {
    if (row._id === 'income') totalIncomePaise = row.totalPaise;
    if (row._id === 'expense') totalExpensesPaise = row.totalPaise;
  }

  return {
    month: monthStr,
    totalIncomePaise,
    totalExpensesPaise,
    savingsPaise: totalIncomePaise - totalExpensesPaise,
    categorySpending: categoryBreakdown.map((r) => ({
      category: r._id || 'Other',
      totalPaise: r.totalPaise,
      count: r.count,
    })),
    accountExpenses: accountBreakdown,
    paymentMethodBreakdown: paymentBreakdown.map((r) => ({
      method: r._id || 'other',
      totalPaise: r.totalPaise,
      count: r.count,
    })),
    dailySpendingTrend: dailyTrend.map((r) => ({
      date: r._id,
      day: r._id.slice(-2),
      totalPaise: r.totalPaise,
    })),
  };
}

export async function getDashboardAnalytics(req, res, next) {
  try {
    const monthStr = req.query.month || getCurrentMonthStr();
    if (!/^\d{4}-\d{2}$/.test(monthStr)) {
      throw new AppError('Month must be YYYY-MM', 400, 'INVALID_MONTH');
    }

    const oid = new mongoose.Types.ObjectId(req.user.id);
    const [accounts, monthlyReport, budgetSummary, recentTransactions] = await Promise.all([
      Account.find({ userId: req.user.id, isArchived: false }).sort({ isInvestmentAccount: 1, createdAt: 1 }),
      buildMonthlyReportData(req.user.id, monthStr),
      getBudgetSummaryForMonth(req.user.id, monthStr),
      Transaction.find({ userId: req.user.id, isDeleted: false })
        .sort({ date: -1, createdAt: -1 })
        .limit(8)
        .populate('accountId', 'name type color')
        .populate('destinationAccountId', 'name type color'),
    ]);

    let spendingBalancePaise = 0;
    let investmentBalancePaise = 0;
    for (const acc of accounts) {
      if (acc.isInvestmentAccount || acc.type === 'investment') {
        investmentBalancePaise += acc.currentBalancePaise;
      } else {
        spendingBalancePaise += acc.currentBalancePaise;
      }
    }

    // Build last 6 months Income vs Expense series
    const sixMonthSeries = [];
    let cursor = monthStr;
    const monthsList = [];
    for (let i = 0; i < 6; i++) {
      monthsList.unshift(cursor);
      cursor = getPreviousMonthStr(cursor);
    }

    const firstStart = getMonthRange(monthsList[0]).start;
    const lastEnd = getMonthRange(monthsList[monthsList.length - 1]).end;

    const sixAgg = await Transaction.aggregate([
      {
        $match: {
          userId: oid,
          isDeleted: false,
          type: { $in: ['income', 'expense'] },
          date: { $gte: firstStart, $lte: lastEnd },
        },
      },
      {
        $group: {
          _id: {
            month: { $dateToString: { format: '%Y-%m', date: '$date' } },
            type: '$type',
          },
          totalPaise: { $sum: '$amountPaise' },
        },
      },
    ]);

    const sixMap = {};
    for (const row of sixAgg) {
      const m = row._id.month;
      if (!sixMap[m]) sixMap[m] = { incomePaise: 0, expensePaise: 0 };
      if (row._id.type === 'income') sixMap[m].incomePaise = row.totalPaise;
      if (row._id.type === 'expense') sixMap[m].expensePaise = row.totalPaise;
    }

    for (const m of monthsList) {
      const [, mm] = m.split('-').map(Number);
      const entry = sixMap[m] || { incomePaise: 0, expensePaise: 0 };
      sixMonthSeries.push({
        month: m,
        label: MONTH_LABELS[mm - 1],
        incomePaise: entry.incomePaise,
        expensePaise: entry.expensePaise,
      });
    }

    // Compute spending insights
    const prevMonth = getPreviousMonthStr(monthStr);
    const prevEntry = sixMap[prevMonth] || { incomePaise: 0, expensePaise: 0 };
    const prevExpense = prevEntry.expensePaise;
    const curExpense = monthlyReport.totalExpensesPaise;
    const momChangePercent =
      prevExpense > 0 ? Math.round(((curExpense - prevExpense) / prevExpense) * 1000) / 10 : null;
    const savingsRatePercent =
      monthlyReport.totalIncomePaise > 0
        ? Math.round((monthlyReport.savingsPaise / monthlyReport.totalIncomePaise) * 1000) / 10
        : null;

    res.json({
      success: true,
      data: {
        month: monthStr,
        summary: {
          totalAccountBalancePaise: spendingBalancePaise,
          investmentBalancePaise,
          totalNetWorthPaise: spendingBalancePaise + investmentBalancePaise,
          monthlyIncomePaise: monthlyReport.totalIncomePaise,
          monthlyExpensesPaise: monthlyReport.totalExpensesPaise,
          monthlySavingsPaise: monthlyReport.savingsPaise,
          remainingBudgetPaise: budgetSummary.remainingPaise,
          budgetLimitPaise: budgetSummary.effectiveLimitPaise,
          budgetUtilizationPercent: budgetSummary.utilizationPercent,
        },
        accounts,
        recentTransactions,
        charts: {
          monthlyIncomeVsExpense: sixMonthSeries,
          categoryExpenses: monthlyReport.categorySpending,
          dailySpendingTrend: monthlyReport.dailySpendingTrend,
        },
        insights: {
          topCategory: monthlyReport.categorySpending[0] || null,
          momExpenseChangePercent: momChangePercent,
          savingsRatePercent,
        },
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getMonthlyReport(req, res, next) {
  try {
    const monthStr = req.query.month || getCurrentMonthStr();
    if (!/^\d{4}-\d{2}$/.test(monthStr)) {
      throw new AppError('Month must be YYYY-MM', 400, 'INVALID_MONTH');
    }
    const report = await buildMonthlyReportData(req.user.id, monthStr);
    const budgetSummary = await getBudgetSummaryForMonth(req.user.id, monthStr);
    res.json({
      success: true,
      data: {
        ...report,
        budget: {
          effectiveLimitPaise: budgetSummary.effectiveLimitPaise,
          remainingPaise: budgetSummary.remainingPaise,
          utilizationPercent: budgetSummary.utilizationPercent,
        },
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getYearlyReport(req, res, next) {
  try {
    const year = Number(req.query.year) || new Date().getUTCFullYear();
    if (!Number.isInteger(year) || year < 2000 || year > 2100) {
      throw new AppError('Valid year is required', 400, 'INVALID_YEAR');
    }

    const oid = new mongoose.Types.ObjectId(req.user.id);
    const start = new Date(Date.UTC(year, 0, 1, 0, 0, 0, 0));
    const end = new Date(Date.UTC(year, 11, 31, 23, 59, 59, 999));

    const [monthlyAgg, categoryAgg] = await Promise.all([
      Transaction.aggregate([
        {
          $match: {
            userId: oid,
            isDeleted: false,
            type: { $in: ['income', 'expense'] },
            date: { $gte: start, $lte: end },
          },
        },
        {
          $group: {
            _id: {
              monthNum: { $month: '$date' },
              type: '$type',
            },
            totalPaise: { $sum: '$amountPaise' },
          },
        },
      ]),
      Transaction.aggregate([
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
            _id: { $ifNull: ['$categoryName', 'Other'] },
            totalPaise: { $sum: '$amountPaise' },
            count: { $sum: 1 },
          },
        },
        { $sort: { totalPaise: -1 } },
      ]),
    ]);

    const months = Array.from({ length: 12 }, (_, idx) => ({
      monthNumber: idx + 1,
      month: `${year}-${String(idx + 1).padStart(2, '0')}`,
      label: MONTH_LABELS[idx],
      incomePaise: 0,
      expensePaise: 0,
      savingsPaise: 0,
    }));

    for (const row of monthlyAgg) {
      const m = months[row._id.monthNum - 1];
      if (!m) continue;
      if (row._id.type === 'income') m.incomePaise = row.totalPaise;
      if (row._id.type === 'expense') m.expensePaise = row.totalPaise;
    }

    let annualIncomePaise = 0;
    let annualExpensesPaise = 0;
    for (const m of months) {
      m.savingsPaise = m.incomePaise - m.expensePaise;
      annualIncomePaise += m.incomePaise;
      annualExpensesPaise += m.expensePaise;
    }

    const activeExpenseMonths = months.filter((m) => m.expensePaise > 0);
    const highestSpendingMonth = activeExpenseMonths.length
      ? [...activeExpenseMonths].sort((a, b) => b.expensePaise - a.expensePaise)[0]
      : null;
    const lowestSpendingMonth = activeExpenseMonths.length
      ? [...activeExpenseMonths].sort((a, b) => a.expensePaise - b.expensePaise)[0]
      : null;

    res.json({
      success: true,
      data: {
        year,
        annualIncomePaise,
        annualExpensesPaise,
        annualSavingsPaise: annualIncomePaise - annualExpensesPaise,
        monthlyComparison: months,
        highestSpendingMonth,
        lowestSpendingMonth,
        categoryAnnualSpending: categoryAgg.map((r) => ({
          category: r._id || 'Other',
          totalPaise: r.totalPaise,
          count: r.count,
        })),
      },
    });
  } catch (err) {
    next(err);
  }
}
