import { z } from 'zod';
import { Account } from '../models/Account.js';
import { Budget } from '../models/Budget.js';
import { Category } from '../models/Category.js';
import { Notification } from '../models/Notification.js';
import { SyncDevice } from '../models/SyncDevice.js';
import { Transaction } from '../models/Transaction.js';
import { evaluateBudgetAlerts } from '../services/budgetService.js';
import { ensureDefaultCategoriesForUser } from '../services/categorySeedService.js';
import {
  createLedgerTransaction,
  deleteLedgerTransaction,
  updateLedgerTransaction,
} from '../services/ledgerService.js';

const pushSyncSchema = z.object({
  deviceId: z.string().trim().min(1).max(120),
  deviceName: z.string().trim().max(120).optional().default('Web Browser'),
  platform: z.string().trim().max(60).optional().default('web'),
  mutations: z
    .array(
      z.object({
        queueId: z.union([z.number(), z.string()]).optional(),
        entityType: z.enum(['transaction', 'category', 'account']),
        action: z.enum(['create', 'update', 'delete']),
        entityId: z.string().optional(),
        clientId: z.string().optional(),
        idempotencyKey: z.string().optional(),
        baseVersion: z.number().int().min(0).optional().default(0),
        forceOverwrite: z.boolean().optional().default(false),
        payload: z.record(z.any()).optional().default({}),
      })
    )
    .max(200),
});

async function upsertDevice(userId, deviceId, deviceName, platform) {
  return SyncDevice.findOneAndUpdate(
    { userId, deviceId },
    {
      $set: {
        deviceName: deviceName || 'Web Browser',
        platform: platform || 'web',
        lastSyncAt: new Date(),
      },
    },
    { upsert: true, new: true }
  );
}

export async function pushSyncMutations(req, res, next) {
  try {
    const parsed = pushSyncSchema.parse(req.body);
    const userId = req.user.id;
    const device = await upsertDevice(userId, parsed.deviceId, parsed.deviceName, parsed.platform);

    const results = [];
    const clientToServerIdMap = new Map();

    const resolveAccountRef = async (ref) => {
      if (!ref) return null;
      const str = String(ref);
      if (clientToServerIdMap.has(str)) return clientToServerIdMap.get(str);
      if (/^[a-fA-F0-9]{24}$/.test(str)) return str;
      const found = await Account.findOne({ userId, clientId: str });
      return found ? found._id.toString() : str;
    };

    const resolveCategoryRef = async (ref) => {
      if (!ref) return null;
      const str = String(ref);
      if (clientToServerIdMap.has(str)) return clientToServerIdMap.get(str);
      if (/^[a-fA-F0-9]{24}$/.test(str)) return str;
      const found = await Category.findOne({ userId, clientId: str });
      return found ? found._id.toString() : null;
    };

    for (const mut of parsed.mutations) {
      try {
        if (mut.entityType === 'category' && mut.action === 'create') {
          const clientId = mut.clientId || mut.payload.clientId;
          if (clientId) {
            const dup = await Category.findOne({ userId, clientId });
            if (dup) {
              clientToServerIdMap.set(clientId, dup._id.toString());
              results.push({ queueId: mut.queueId, status: 'deduplicated', serverId: dup._id.toString() });
              continue;
            }
          }
          const byName = await Category.findOne({ userId, name: mut.payload.name });
          if (byName) {
            if (clientId) clientToServerIdMap.set(clientId, byName._id.toString());
            results.push({ queueId: mut.queueId, status: 'deduplicated', serverId: byName._id.toString() });
            continue;
          }
          const createdCat = await Category.create({
            userId,
            name: mut.payload.name,
            type: mut.payload.type || 'expense',
            color: mut.payload.color || '#059669',
            icon: mut.payload.icon || 'tag',
            subcategories: mut.payload.subcategories || [],
            clientId,
          });
          if (clientId) clientToServerIdMap.set(clientId, createdCat._id.toString());
          results.push({ queueId: mut.queueId, status: 'applied', serverId: createdCat._id.toString() });
          continue;
        }

        if (mut.entityType === 'account' && mut.action === 'create') {
          const clientId = mut.clientId || mut.payload.clientId;
          if (clientId) {
            const dup = await Account.findOne({ userId, clientId });
            if (dup) {
              clientToServerIdMap.set(clientId, dup._id.toString());
              results.push({ queueId: mut.queueId, status: 'deduplicated', serverId: dup._id.toString() });
              continue;
            }
          }
          const acc = await Account.create({
            userId,
            name: mut.payload.name,
            type: mut.payload.type || 'bank',
            isInvestmentAccount: mut.payload.type === 'investment' || Boolean(mut.payload.isInvestmentAccount),
            openingBalancePaise: mut.payload.openingBalancePaise || 0,
            currentBalancePaise: mut.payload.openingBalancePaise || 0,
            currency: mut.payload.currency || 'INR',
            description: mut.payload.description || '',
            color: mut.payload.color || '#059669',
            clientId,
          });
          if (clientId) clientToServerIdMap.set(clientId, acc._id.toString());
          results.push({ queueId: mut.queueId, status: 'applied', serverId: acc._id.toString() });
          continue;
        }

        if (mut.entityType === 'transaction' && mut.action === 'create') {
          const resolvedAccountId = await resolveAccountRef(mut.payload.accountId);
          const resolvedDestId = await resolveAccountRef(mut.payload.destinationAccountId);
          const resolvedCategoryId = await resolveCategoryRef(mut.payload.categoryId);

          const { transaction, deduplicated } = await createLedgerTransaction(userId, {
            ...mut.payload,
            accountId: resolvedAccountId,
            destinationAccountId: resolvedDestId,
            categoryId: resolvedCategoryId,
            clientId: mut.clientId || mut.payload.clientId,
            idempotencyKey: mut.idempotencyKey || mut.payload.idempotencyKey,
          });
          if (!deduplicated && transaction.type === 'expense') {
            await evaluateBudgetAlerts(userId, transaction.date);
          }
          const txClientId = mut.clientId || mut.payload.clientId;
          if (txClientId) clientToServerIdMap.set(txClientId, transaction._id.toString());
          results.push({
            queueId: mut.queueId,
            status: deduplicated ? 'deduplicated' : 'applied',
            serverId: transaction._id.toString(),
          });
          continue;
        }

        if (mut.entityType === 'transaction' && (mut.action === 'update' || mut.action === 'delete')) {
          let existing = null;
          if (mut.entityId && /^[a-fA-F0-9]{24}$/.test(mut.entityId)) {
            existing = await Transaction.findOne({ _id: mut.entityId, userId, isDeleted: false });
          }
          if (!existing && mut.clientId) {
            existing = await Transaction.findOne({ userId, clientId: mut.clientId, isDeleted: false });
          }
          if (!existing && mut.entityId && clientToServerIdMap.has(mut.entityId)) {
            existing = await Transaction.findOne({
              _id: clientToServerIdMap.get(mut.entityId),
              userId,
              isDeleted: false,
            });
          }

          if (!existing) {
            if (mut.action === 'delete') {
              results.push({ queueId: mut.queueId, status: 'deduplicated', serverId: mut.entityId || mut.clientId });
            } else {
              results.push({ queueId: mut.queueId, status: 'failed', message: 'Transaction not found on server' });
            }
            continue;
          }

          if (mut.action === 'delete') {
            const deleted = await deleteLedgerTransaction(userId, existing._id);
            results.push({
              queueId: mut.queueId,
              status: 'applied',
              serverId: deleted._id.toString(),
            });
            continue;
          }

          // Conflict check: do not silently overwrite newer cloud record
          if (!mut.forceOverwrite && mut.baseVersion > 0 && existing.syncVersion > mut.baseVersion) {
            results.push({
              queueId: mut.queueId,
              status: 'conflict',
              entityType: 'transaction',
              serverId: existing._id.toString(),
              message: `Server record is newer (v${existing.syncVersion} > base v${mut.baseVersion})`,
              serverRecord: existing,
              clientRecord: mut.payload,
            });
            continue;
          }

          const updates = { ...mut.payload };
          if (updates.accountId) updates.accountId = await resolveAccountRef(updates.accountId);
          if (updates.destinationAccountId) updates.destinationAccountId = await resolveAccountRef(updates.destinationAccountId);

          const updated = await updateLedgerTransaction(userId, existing._id, updates);
          if (updated.type === 'expense') {
            await evaluateBudgetAlerts(userId, updated.date);
          }
          results.push({
            queueId: mut.queueId,
            status: 'applied',
            serverId: updated._id.toString(),
          });
          continue;
        }

        results.push({ queueId: mut.queueId, status: 'failed', message: 'Unsupported sync mutation' });
      } catch (err) {
        results.push({
          queueId: mut.queueId,
          status: 'failed',
          message: err.message || 'Mutation failed',
        });
      }
    }

    res.json({
      success: true,
      data: {
        device,
        results,
        serverTime: new Date().toISOString(),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function pullSyncState(req, res, next) {
  try {
    const userId = req.user.id;
    const { since, deviceId, deviceName, platform } = req.query;

    await ensureDefaultCategoriesForUser(userId);

    if (deviceId) {
      await SyncDevice.findOneAndUpdate(
        { userId, deviceId: String(deviceId) },
        {
          $set: {
            deviceName: String(deviceName || 'Web Browser'),
            platform: String(platform || 'web'),
            lastSyncAt: new Date(),
            lastPullCursor: new Date(),
          },
        },
        { upsert: true, new: true }
      );
    }

    const sinceDate = since ? new Date(String(since)) : null;
    const updatedFilter = sinceDate && !Number.isNaN(sinceDate.getTime()) ? { updatedAt: { $gt: sinceDate } } : {};

    const [accounts, categories, transactions, budgets, notifications] = await Promise.all([
      Account.find({ userId, ...updatedFilter }).sort({ createdAt: 1 }),
      Category.find({ userId, ...updatedFilter }).sort({ name: 1 }),
      Transaction.find({ userId, ...(sinceDate ? updatedFilter : { isDeleted: false }) })
        .sort({ date: -1 })
        .populate('accountId', 'name type color')
        .populate('destinationAccountId', 'name type color'),
      Budget.find({ userId, ...updatedFilter }).sort({ month: -1 }),
      Notification.find({ userId }).sort({ createdAt: -1 }).limit(50),
    ]);

    res.json({
      success: true,
      data: {
        serverTime: new Date().toISOString(),
        isDelta: Boolean(sinceDate),
        accounts,
        categories,
        transactions,
        budgets,
        notifications,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function listSyncDevices(req, res, next) {
  try {
    const devices = await SyncDevice.find({ userId: req.user.id }).sort({ lastSyncAt: -1 });
    res.json({ success: true, data: { devices } });
  } catch (err) {
    next(err);
  }
}

export async function exportUserBackup(req, res, next) {
  try {
    const userId = req.user.id;
    const [accounts, categories, transactions, budgets] = await Promise.all([
      Account.find({ userId }).lean(),
      Category.find({ userId }).lean(),
      Transaction.find({ userId, isDeleted: false }).lean(),
      Budget.find({ userId }).lean(),
    ]);

    res.json({
      success: true,
      data: {
        version: '1.0',
        exportedAt: new Date().toISOString(),
        app: 'SpendWise',
        accounts,
        categories,
        transactions,
        budgets,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function restoreUserBackup(req, res, next) {
  try {
    const userId = req.user.id;
    const { accounts = [], categories = [], transactions = [], budgets = [] } = req.body || {};

    const accountIdMap = new Map();
    let restoredAccounts = 0;
    let restoredCategories = 0;
    let restoredTransactions = 0;
    let restoredBudgets = 0;

    for (const acc of accounts) {
      const existing = await Account.findOne({ userId, name: acc.name });
      if (existing) {
        accountIdMap.set(String(acc._id), existing._id);
      } else {
        const created = await Account.create({
          userId,
          name: acc.name,
          type: acc.type || 'bank',
          isInvestmentAccount: Boolean(acc.isInvestmentAccount),
          openingBalancePaise: Number(acc.openingBalancePaise) || 0,
          currentBalancePaise: Number(acc.openingBalancePaise) || 0,
          currency: acc.currency || 'INR',
          description: acc.description || '',
          color: acc.color || '#059669',
          isArchived: Boolean(acc.isArchived),
        });
        accountIdMap.set(String(acc._id), created._id);
        restoredAccounts += 1;
      }
    }

    for (const cat of categories) {
      const existing = await Category.findOne({ userId, name: cat.name });
      if (!existing) {
        await Category.create({
          userId,
          name: cat.name,
          type: cat.type || 'expense',
          color: cat.color || '#059669',
          icon: cat.icon || 'tag',
          subcategories: cat.subcategories || [],
          isDefault: Boolean(cat.isDefault),
          isArchived: Boolean(cat.isArchived),
        });
        restoredCategories += 1;
      }
    }

    for (const tx of transactions) {
      const mappedAccId = accountIdMap.get(String(tx.accountId)) || tx.accountId;
      const mappedDestId = tx.destinationAccountId
        ? accountIdMap.get(String(tx.destinationAccountId)) || tx.destinationAccountId
        : null;
      const idempotencyKey = tx.idempotencyKey || `backup_${tx._id}`;

      const { deduplicated } = await createLedgerTransaction(userId, {
        type: tx.type,
        amountPaise: Number(tx.amountPaise),
        accountId: mappedAccId,
        destinationAccountId: mappedDestId,
        categoryName: tx.categoryName || 'Other',
        subcategory: tx.subcategory || '',
        paymentMethod: tx.paymentMethod || 'other',
        date: tx.date,
        description: tx.description || '',
        merchant: tx.merchant || '',
        notes: tx.notes || '',
        idempotencyKey,
      });
      if (!deduplicated) restoredTransactions += 1;
    }

    for (const b of budgets) {
      const existing = await Budget.findOne({ userId, month: b.month });
      if (!existing && b.month) {
        await Budget.create({
          userId,
          month: b.month,
          totalLimitPaise: Number(b.totalLimitPaise) || 200000,
          rolloverEnabled: Boolean(b.rolloverEnabled),
          categoryLimits: b.categoryLimits || [],
        });
        restoredBudgets += 1;
      }
    }

    res.json({
      success: true,
      data: {
        restoredAccounts,
        restoredCategories,
        restoredTransactions,
        restoredBudgets,
      },
    });
  } catch (err) {
    next(err);
  }
}
