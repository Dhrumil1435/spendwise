import { Account } from '../models/Account.js';
import { Transaction } from '../models/Transaction.js';
import { AppError } from '../middleware/errorHandler.js';
import { withOptionalTransaction } from '../utils/dbTransaction.js';

/**
 * Computes balance deltas per accountId for a transaction.
 * Income: +amountPaise on accountId
 * Expense: -amountPaise on accountId
 * Transfer: -amountPaise on accountId, +amountPaise on destinationAccountId
 */
export function getTransactionBalanceDeltas(tx) {
  const deltas = new Map();
  const addDelta = (accId, delta) => {
    if (!accId) return;
    const key = accId.toString();
    deltas.set(key, (deltas.get(key) || 0) + delta);
  };

  if (tx.type === 'income') {
    addDelta(tx.accountId, tx.amountPaise);
  } else if (tx.type === 'expense') {
    addDelta(tx.accountId, -tx.amountPaise);
  } else if (tx.type === 'transfer') {
    addDelta(tx.accountId, -tx.amountPaise);
    addDelta(tx.destinationAccountId, tx.amountPaise);
  }
  return deltas;
}

/**
 * Applies a map of account balance deltas atomically (using MongoDB session if available,
 * or compensating rollback if running on standalone MongoDB).
 */
export async function applyBalanceDeltas(userId, deltas, session = null) {
  const applied = [];
  try {
    for (const [accountId, delta] of deltas.entries()) {
      if (delta === 0) continue;
      const updated = await Account.findOneAndUpdate(
        { _id: accountId, userId },
        { $inc: { currentBalancePaise: delta, syncVersion: 1 } },
        { new: true, session }
      );
      if (!updated) {
        throw new AppError('Referenced account not found or unauthorized', 404, 'ACCOUNT_NOT_FOUND');
      }
      applied.push({ accountId, delta });
    }
  } catch (err) {
    if (!session) {
      // Compensate any partial updates when running without replica-set transactions
      for (const item of applied.reverse()) {
        await Account.updateOne(
          { _id: item.accountId, userId },
          { $inc: { currentBalancePaise: -item.delta } }
        );
      }
    }
    throw err;
  }
}

export async function createLedgerTransaction(userId, payload) {
  if (payload.idempotencyKey) {
    const existing = await Transaction.findOne({ userId, idempotencyKey: payload.idempotencyKey });
    if (existing) {
      return { transaction: existing, deduplicated: true };
    }
  }
  if (payload.clientId) {
    const existingByClient = await Transaction.findOne({ userId, clientId: payload.clientId });
    if (existingByClient) {
      return { transaction: existingByClient, deduplicated: true };
    }
  }

  if (payload.type === 'transfer') {
    if (!payload.destinationAccountId) {
      throw new AppError('Destination account is required for transfers', 400, 'MISSING_DESTINATION');
    }
    if (payload.accountId.toString() === payload.destinationAccountId.toString()) {
      throw new AppError('Source and destination accounts must be different', 400, 'SAME_ACCOUNT_TRANSFER');
    }
  }

  const sourceAcc = await Account.findOne({ _id: payload.accountId, userId });
  if (!sourceAcc) {
    throw new AppError('Source account not found', 404, 'ACCOUNT_NOT_FOUND');
  }
  if (sourceAcc.isArchived) {
    throw new AppError('Cannot record transactions on an archived account', 400, 'ACCOUNT_ARCHIVED');
  }

  if (payload.type === 'transfer') {
    const destAcc = await Account.findOne({ _id: payload.destinationAccountId, userId });
    if (!destAcc) {
      throw new AppError('Destination account not found', 404, 'ACCOUNT_NOT_FOUND');
    }
    if (destAcc.isArchived) {
      throw new AppError('Cannot transfer to an archived account', 400, 'ACCOUNT_ARCHIVED');
    }
  }

  const created = await withOptionalTransaction(async (session) => {
    const [tx] = await Transaction.create(
      [
        {
          userId,
          type: payload.type,
          amountPaise: payload.amountPaise,
          accountId: payload.accountId,
          destinationAccountId: payload.type === 'transfer' ? payload.destinationAccountId : null,
          categoryId: payload.type === 'transfer' ? null : payload.categoryId || null,
          categoryName: payload.type === 'transfer' ? 'Transfer' : payload.categoryName || '',
          subcategory: payload.subcategory || '',
          paymentMethod: payload.paymentMethod || 'upi',
          date: payload.date ? new Date(payload.date) : new Date(),
          description: payload.description || '',
          merchant: payload.merchant || '',
          notes: payload.notes || '',
          isRecurring: Boolean(payload.isRecurring),
          recurringRule: payload.recurringRule,
          clientId: payload.clientId || undefined,
          idempotencyKey: payload.idempotencyKey || undefined,
        },
      ],
      session ? { session } : {}
    );

    const deltas = getTransactionBalanceDeltas(tx);
    try {
      await applyBalanceDeltas(userId, deltas, session);
    } catch (err) {
      if (!session) {
        await Transaction.deleteOne({ _id: tx._id, userId });
      }
      throw err;
    }

    return tx;
  });

  return { transaction: created, deduplicated: false };
}

export async function updateLedgerTransaction(userId, transactionId, updates) {
  const existing = await Transaction.findOne({ _id: transactionId, userId, isDeleted: false });
  if (!existing) {
    throw new AppError('Transaction not found', 404, 'TRANSACTION_NOT_FOUND');
  }

  const nextType = updates.type ?? existing.type;
  const nextAccountId = updates.accountId ?? existing.accountId;
  const nextDestId =
    nextType === 'transfer' ? updates.destinationAccountId ?? existing.destinationAccountId : null;
  const nextAmount = updates.amountPaise ?? existing.amountPaise;

  if (nextType === 'transfer') {
    if (!nextDestId) {
      throw new AppError('Destination account is required for transfers', 400, 'MISSING_DESTINATION');
    }
    if (nextAccountId.toString() === nextDestId.toString()) {
      throw new AppError('Source and destination accounts must be different', 400, 'SAME_ACCOUNT_TRANSFER');
    }
  }

  const sourceAcc = await Account.findOne({ _id: nextAccountId, userId });
  if (!sourceAcc) {
    throw new AppError('Account not found', 404, 'ACCOUNT_NOT_FOUND');
  }
  if (nextType === 'transfer') {
    const destAcc = await Account.findOne({ _id: nextDestId, userId });
    if (!destAcc) {
      throw new AppError('Destination account not found', 404, 'ACCOUNT_NOT_FOUND');
    }
  }

  const oldDeltas = getTransactionBalanceDeltas(existing);
  const nextSnapshot = {
    type: nextType,
    amountPaise: nextAmount,
    accountId: nextAccountId,
    destinationAccountId: nextDestId,
  };
  const newDeltas = getTransactionBalanceDeltas(nextSnapshot);

  // Compute net delta = newDeltas - oldDeltas
  const netDeltas = new Map();
  for (const [accId, d] of oldDeltas.entries()) {
    netDeltas.set(accId, (netDeltas.get(accId) || 0) - d);
  }
  for (const [accId, d] of newDeltas.entries()) {
    netDeltas.set(accId, (netDeltas.get(accId) || 0) + d);
  }

  return withOptionalTransaction(async (session) => {
    await applyBalanceDeltas(userId, netDeltas, session);

    existing.type = nextType;
    existing.amountPaise = nextAmount;
    existing.accountId = nextAccountId;
    existing.destinationAccountId = nextDestId;
    if (nextType === 'transfer') {
      existing.categoryId = null;
      existing.categoryName = 'Transfer';
    } else {
      if (updates.categoryId !== undefined) existing.categoryId = updates.categoryId || null;
      if (updates.categoryName !== undefined) existing.categoryName = updates.categoryName;
    }
    if (updates.subcategory !== undefined) existing.subcategory = updates.subcategory;
    if (updates.paymentMethod !== undefined) existing.paymentMethod = updates.paymentMethod;
    if (updates.date !== undefined) existing.date = new Date(updates.date);
    if (updates.description !== undefined) existing.description = updates.description;
    if (updates.merchant !== undefined) existing.merchant = updates.merchant;
    if (updates.notes !== undefined) existing.notes = updates.notes;
    if (updates.isRecurring !== undefined) existing.isRecurring = updates.isRecurring;
    if (updates.recurringRule !== undefined) existing.recurringRule = updates.recurringRule;
    existing.syncVersion = (existing.syncVersion || 1) + 1;

    await existing.save(session ? { session } : {});
    return existing;
  });
}

export async function deleteLedgerTransaction(userId, transactionId) {
  const existing = await Transaction.findOne({ _id: transactionId, userId, isDeleted: false });
  if (!existing) {
    throw new AppError('Transaction not found', 404, 'TRANSACTION_NOT_FOUND');
  }

  const oldDeltas = getTransactionBalanceDeltas(existing);
  const reverseDeltas = new Map();
  for (const [accId, d] of oldDeltas.entries()) {
    reverseDeltas.set(accId, -d);
  }

  return withOptionalTransaction(async (session) => {
    await applyBalanceDeltas(userId, reverseDeltas, session);
    existing.isDeleted = true;
    existing.syncVersion = (existing.syncVersion || 1) + 1;
    await existing.save(session ? { session } : {});
    return existing;
  });
}
