import mongoose from 'mongoose';
import { Transaction } from '../models/Transaction.js';
import { AppError } from '../middleware/errorHandler.js';
import {
  createLedgerTransaction,
  deleteLedgerTransaction,
  updateLedgerTransaction,
} from '../services/ledgerService.js';
import { evaluateBudgetAlerts } from '../services/budgetService.js';
import { createTransactionSchema, updateTransactionSchema } from '../validators/transactionValidators.js';

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function advanceRecurringDate(date, frequency) {
  const next = new Date(date);
  if (frequency === 'daily') next.setDate(next.getDate() + 1);
  else if (frequency === 'weekly') next.setDate(next.getDate() + 7);
  else if (frequency === 'monthly') next.setMonth(next.getMonth() + 1);
  else if (frequency === 'yearly') next.setFullYear(next.getFullYear() + 1);
  return next;
}

export async function listTransactions(req, res, next) {
  try {
    const {
      type,
      accountId,
      categoryId,
      categoryName,
      paymentMethod,
      startDate,
      endDate,
      search,
      sortBy = 'date',
      sortOrder = 'desc',
      page = '1',
      limit = '50',
    } = req.query;

    const filter = { userId: new mongoose.Types.ObjectId(req.user.id), isDeleted: false };

    if (type && ['income', 'expense', 'transfer'].includes(type)) {
      filter.type = type;
    }
    if (accountId && mongoose.isValidObjectId(accountId)) {
      const oid = new mongoose.Types.ObjectId(accountId);
      filter.$or = [{ accountId: oid }, { destinationAccountId: oid }];
    }
    if (categoryId && mongoose.isValidObjectId(categoryId)) {
      filter.categoryId = new mongoose.Types.ObjectId(categoryId);
    }
    if (categoryName) {
      filter.categoryName = categoryName;
    }
    if (paymentMethod) {
      filter.paymentMethod = paymentMethod;
    }
    if (startDate || endDate) {
      filter.date = {};
      if (startDate) filter.date.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        if (String(endDate).length <= 10) {
          end.setHours(23, 59, 59, 999);
        }
        filter.date.$lte = end;
      }
    }
    if (search && String(search).trim()) {
      const rx = new RegExp(escapeRegex(String(search).trim()), 'i');
      const searchCond = [{ description: rx }, { merchant: rx }, { notes: rx }, { categoryName: rx }];
      if (filter.$or) {
        filter.$and = [{ $or: filter.$or }, { $or: searchCond }];
        delete filter.$or;
      } else {
        filter.$or = searchCond;
      }
    }

    const sortField = sortBy === 'amount' ? 'amountPaise' : 'date';
    const dir = sortOrder === 'asc' ? 1 : -1;
    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(200, Math.max(1, Number(limit) || 50));

    const [items, total, totalsAgg] = await Promise.all([
      Transaction.find(filter)
        .sort({ [sortField]: dir, createdAt: dir })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .populate('accountId', 'name type color')
        .populate('destinationAccountId', 'name type color'),
      Transaction.countDocuments(filter),
      Transaction.aggregate([
        { $match: filter },
        {
          $group: {
            _id: '$type',
            totalPaise: { $sum: '$amountPaise' },
            count: { $sum: 1 },
          },
        },
      ]),
    ]);

    const summary = {
      incomePaise: 0,
      expensePaise: 0,
      transferPaise: 0,
      count: total,
    };
    for (const row of totalsAgg) {
      if (row._id === 'income') summary.incomePaise = row.totalPaise;
      if (row._id === 'expense') summary.expensePaise = row.totalPaise;
      if (row._id === 'transfer') summary.transferPaise = row.totalPaise;
    }

    res.json({
      success: true,
      data: {
        transactions: items,
        pagination: {
          page: pageNum,
          limit: limitNum,
          total,
          totalPages: Math.max(1, Math.ceil(total / limitNum)),
        },
        summary,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function createTransaction(req, res, next) {
  try {
    const parsed = createTransactionSchema.parse(req.body);
    let recurringRule;
    if (parsed.isRecurring && parsed.recurringRule?.frequency) {
      const baseDate = parsed.date ? new Date(parsed.date) : new Date();
      recurringRule = {
        frequency: parsed.recurringRule.frequency,
        nextRunDate: parsed.recurringRule.nextRunDate
          ? new Date(parsed.recurringRule.nextRunDate)
          : advanceRecurringDate(baseDate, parsed.recurringRule.frequency),
      };
    }

    const { transaction, deduplicated } = await createLedgerTransaction(req.user.id, {
      ...parsed,
      recurringRule,
    });

    if (!deduplicated && transaction.type === 'expense') {
      await evaluateBudgetAlerts(req.user.id, transaction.date);
    }

    const populated = await Transaction.findById(transaction._id)
      .populate('accountId', 'name type color')
      .populate('destinationAccountId', 'name type color');

    res.status(deduplicated ? 200 : 201).json({
      success: true,
      data: { transaction: populated, deduplicated },
    });
  } catch (err) {
    next(err);
  }
}

export async function getTransaction(req, res, next) {
  try {
    const tx = await Transaction.findOne({
      _id: req.params.id,
      userId: req.user.id,
      isDeleted: false,
    })
      .populate('accountId', 'name type color')
      .populate('destinationAccountId', 'name type color');

    if (!tx) {
      throw new AppError('Transaction not found', 404, 'TRANSACTION_NOT_FOUND');
    }
    res.json({ success: true, data: { transaction: tx } });
  } catch (err) {
    next(err);
  }
}

export async function updateTransaction(req, res, next) {
  try {
    const parsed = updateTransactionSchema.parse(req.body);
    const updated = await updateLedgerTransaction(req.user.id, req.params.id, parsed);
    if (updated.type === 'expense') {
      await evaluateBudgetAlerts(req.user.id, updated.date);
    }
    const populated = await Transaction.findById(updated._id)
      .populate('accountId', 'name type color')
      .populate('destinationAccountId', 'name type color');

    res.json({ success: true, data: { transaction: populated } });
  } catch (err) {
    next(err);
  }
}

export async function deleteTransaction(req, res, next) {
  try {
    const deleted = await deleteLedgerTransaction(req.user.id, req.params.id);
    res.json({ success: true, data: { deletedId: deleted._id.toString() } });
  } catch (err) {
    next(err);
  }
}

export async function processDueRecurringTransactions(req, res, next) {
  try {
    const now = new Date();
    const due = await Transaction.find({
      userId: req.user.id,
      isDeleted: false,
      isRecurring: true,
      'recurringRule.nextRunDate': { $lte: now },
    });

    const createdItems = [];
    for (const template of due) {
      const freq = template.recurringRule?.frequency || 'monthly';
      const runDate = new Date(template.recurringRule.nextRunDate);
      const idempotencyKey = `rec_${template._id}_${runDate.toISOString().slice(0, 10)}`;

      const { transaction, deduplicated } = await createLedgerTransaction(req.user.id, {
        type: template.type,
        amountPaise: template.amountPaise,
        accountId: template.accountId,
        destinationAccountId: template.destinationAccountId,
        categoryId: template.categoryId,
        categoryName: template.categoryName,
        subcategory: template.subcategory,
        paymentMethod: template.paymentMethod,
        date: runDate,
        description: template.description,
        merchant: template.merchant,
        notes: template.notes,
        isRecurring: false,
        idempotencyKey,
      });

      template.recurringRule.nextRunDate = advanceRecurringDate(runDate, freq);
      await template.save();

      if (!deduplicated) {
        createdItems.push(transaction);
      }
    }

    res.json({
      success: true,
      data: {
        processedCount: createdItems.length,
        transactions: createdItems,
      },
    });
  } catch (err) {
    next(err);
  }
}
