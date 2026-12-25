import {
  computeAccountSummary,
  computeBudgetMetrics,
  computeMonthlyReport,
  computeYearlyReport,
  getTransactionBalanceDeltas,
} from '@spendwise/finance-core';
import { getDatabase } from '../database/sqlite';
import type {
  Account,
  BudgetSummary,
  Category,
  NotificationItem,
  SyncQueueItem,
  Transaction,
} from '../types/finance';

export function generateUuid(): string {
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return `sw_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export async function getOrCreateDeviceId(): Promise<string> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM sync_meta WHERE key = ?', ['deviceId']);
  if (row?.value) return row.value;
  const deviceId = `mob_${generateUuid()}`;
  await db.runAsync('INSERT OR REPLACE INTO sync_meta (key, value) VALUES (?, ?)', ['deviceId', deviceId]);
  return deviceId;
}

export async function getLastSyncAt(userId: string): Promise<string | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM sync_meta WHERE key = ?', [
    `lastSyncAt_${userId}`,
  ]);
  return row?.value ?? null;
}

export async function setLastSyncAt(userId: string, iso: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('INSERT OR REPLACE INTO sync_meta (key, value) VALUES (?, ?)', [`lastSyncAt_${userId}`, iso]);
}

function rowToAccount(r: Record<string, unknown>): Account {
  return {
    _id: String(r.id),
    userId: String(r.user_id),
    clientId: r.client_id ? String(r.client_id) : undefined,
    name: String(r.name),
    type: String(r.type) as Account['type'],
    isInvestmentAccount: Boolean(r.is_investment),
    openingBalancePaise: Number(r.opening_balance_paise) || 0,
    currentBalancePaise: Number(r.current_balance_paise) || 0,
    currency: (r.currency as Account['currency']) || 'INR',
    description: String(r.description || ''),
    icon: String(r.icon || 'landmark'),
    color: String(r.color || '#059669'),
    isArchived: Boolean(r.is_archived),
    syncVersion: Number(r.sync_version) || 1,
    updatedAt: r.updated_at ? String(r.updated_at) : undefined,
  };
}

function rowToCategory(r: Record<string, unknown>): Category {
  let subs: string[] = [];
  try {
    subs = JSON.parse(String(r.subcategories_json || '[]'));
  } catch {
    subs = [];
  }
  return {
    _id: String(r.id),
    userId: String(r.user_id),
    clientId: r.client_id ? String(r.client_id) : undefined,
    name: String(r.name),
    type: (r.type as Category['type']) || 'expense',
    icon: String(r.icon || 'tag'),
    color: String(r.color || '#059669'),
    subcategories: subs,
    isDefault: Boolean(r.is_default),
    isArchived: Boolean(r.is_archived),
    syncVersion: Number(r.sync_version) || 1,
  };
}

function rowToTransaction(r: Record<string, unknown>): Transaction {
  let recurringRule;
  try {
    recurringRule = r.recurring_json ? JSON.parse(String(r.recurring_json)) : undefined;
  } catch {
    recurringRule = undefined;
  }
  return {
    _id: String(r.id),
    userId: String(r.user_id),
    type: String(r.type) as Transaction['type'],
    amountPaise: Number(r.amount_paise) || 0,
    accountId: r.account_name
      ? { _id: String(r.account_id), name: String(r.account_name), color: String(r.account_color || '#059669') }
      : String(r.account_id),
    destinationAccountId: r.destination_account_id
      ? r.destination_account_name
        ? { _id: String(r.destination_account_id), name: String(r.destination_account_name) }
        : String(r.destination_account_id)
      : null,
    categoryId: r.category_id ? String(r.category_id) : null,
    categoryName: String(r.category_name || ''),
    subcategory: String(r.subcategory || ''),
    paymentMethod: String(r.payment_method || 'upi') as Transaction['paymentMethod'],
    date: String(r.date),
    description: String(r.description || ''),
    merchant: String(r.merchant || ''),
    notes: String(r.notes || ''),
    isRecurring: Boolean(r.is_recurring),
    recurringRule,
    clientId: r.client_id ? String(r.client_id) : undefined,
    idempotencyKey: r.idempotency_key ? String(r.idempotency_key) : undefined,
    syncVersion: Number(r.sync_version) || 1,
    isDeleted: Boolean(r.is_deleted),
    pendingSync: Boolean(r.pending_sync),
    createdAt: r.created_at ? String(r.created_at) : undefined,
    updatedAt: r.updated_at ? String(r.updated_at) : undefined,
  };
}

export async function cacheAccounts(userId: string, accounts: Account[]): Promise<void> {
  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    // Preserve pending offline-created accounts not yet on server
    const pendingRows = await db.getAllAsync<{ entity_id: string }>(
      "SELECT entity_id FROM sync_queue WHERE user_id = ? AND entity_type = 'account' AND action = 'create'",
      [userId]
    );
    const pendingIds = new Set(pendingRows.map((p) => p.entity_id));

    const existing = await db.getAllAsync<{ id: string }>('SELECT id FROM accounts WHERE user_id = ?', [userId]);
    for (const row of existing) {
      if (!pendingIds.has(row.id)) {
        await db.runAsync('DELETE FROM accounts WHERE id = ? AND user_id = ?', [row.id, userId]);
      }
    }

    for (const a of accounts) {
      await db.runAsync(
        `INSERT OR REPLACE INTO accounts
          (id, user_id, client_id, name, type, is_investment, opening_balance_paise, current_balance_paise, currency, description, icon, color, is_archived, sync_version, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          a._id,
          userId,
          a.clientId || null,
          a.name,
          a.type,
          a.isInvestmentAccount ? 1 : 0,
          a.openingBalancePaise,
          a.currentBalancePaise,
          a.currency || 'INR',
          a.description || '',
          a.icon || 'landmark',
          a.color || '#059669',
          a.isArchived ? 1 : 0,
          a.syncVersion || 1,
          a.updatedAt || new Date().toISOString(),
        ]
      );
    }
  });
}

export async function getCachedAccounts(userId: string, includeArchived = false) {
  const db = await getDatabase();
  const rows = await db.getAllAsync<Record<string, unknown>>(
    includeArchived
      ? 'SELECT * FROM accounts WHERE user_id = ? ORDER BY is_archived ASC, is_investment ASC, name ASC'
      : 'SELECT * FROM accounts WHERE user_id = ? AND is_archived = 0 ORDER BY is_investment ASC, name ASC',
    [userId]
  );
  const accounts = rows.map(rowToAccount);
  return {
    accounts,
    summary: computeAccountSummary(accounts),
  };
}

export async function cacheCategories(userId: string, categories: Category[]): Promise<void> {
  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    const pendingRows = await db.getAllAsync<{ entity_id: string }>(
      "SELECT entity_id FROM sync_queue WHERE user_id = ? AND entity_type = 'category' AND action = 'create'",
      [userId]
    );
    const pendingIds = new Set(pendingRows.map((p) => p.entity_id));

    const existing = await db.getAllAsync<{ id: string }>('SELECT id FROM categories WHERE user_id = ?', [userId]);
    for (const row of existing) {
      if (!pendingIds.has(row.id)) {
        await db.runAsync('DELETE FROM categories WHERE id = ? AND user_id = ?', [row.id, userId]);
      }
    }

    for (const c of categories) {
      await db.runAsync(
        `INSERT OR REPLACE INTO categories
          (id, user_id, client_id, name, type, icon, color, subcategories_json, is_default, is_archived, sync_version)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          c._id,
          userId,
          c.clientId || null,
          c.name,
          c.type || 'expense',
          c.icon || 'tag',
          c.color || '#059669',
          JSON.stringify(c.subcategories || []),
          c.isDefault ? 1 : 0,
          c.isArchived ? 1 : 0,
          c.syncVersion || 1,
        ]
      );
    }
  });
}

export async function getCachedCategories(userId: string, includeArchived = false): Promise<Category[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<Record<string, unknown>>(
    includeArchived
      ? 'SELECT * FROM categories WHERE user_id = ? ORDER BY is_archived ASC, is_default DESC, name ASC'
      : 'SELECT * FROM categories WHERE user_id = ? AND is_archived = 0 ORDER BY is_default DESC, name ASC',
    [userId]
  );
  return rows.map(rowToCategory);
}

export async function cacheTransactions(userId: string, transactions: Transaction[]): Promise<void> {
  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    const pendingRows = await db.getAllAsync<{ id: string; idempotency_key: string | null }>(
      'SELECT id, idempotency_key FROM transactions WHERE user_id = ? AND pending_sync = 1',
      [userId]
    );
    const pendingIds = new Set(pendingRows.map((p) => p.id));
    const pendingKeys = new Set(pendingRows.map((p) => p.idempotency_key).filter(Boolean));

    await db.runAsync('DELETE FROM transactions WHERE user_id = ? AND pending_sync = 0', [userId]);

    for (const tx of transactions) {
      if (pendingIds.has(tx._id) || (tx.idempotencyKey && pendingKeys.has(tx.idempotencyKey))) {
        continue;
      }
      const srcObj = typeof tx.accountId === 'object' && tx.accountId ? tx.accountId : null;
      const dstObj =
        typeof tx.destinationAccountId === 'object' && tx.destinationAccountId ? tx.destinationAccountId : null;

      await db.runAsync(
        `INSERT OR REPLACE INTO transactions
          (id, user_id, type, amount_paise, account_id, account_name, account_color, destination_account_id, destination_account_name, category_id, category_name, subcategory, payment_method, date, description, merchant, notes, is_recurring, recurring_json, client_id, idempotency_key, sync_version, is_deleted, pending_sync, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
        [
          tx._id,
          userId,
          tx.type,
          tx.amountPaise,
          srcObj ? srcObj._id : String(tx.accountId),
          srcObj?.name || '',
          srcObj?.color || '#059669',
          dstObj ? dstObj._id : tx.destinationAccountId ? String(tx.destinationAccountId) : null,
          dstObj?.name || '',
          tx.categoryId || null,
          tx.categoryName || '',
          tx.subcategory || '',
          tx.paymentMethod || 'upi',
          tx.date,
          tx.description || '',
          tx.merchant || '',
          tx.notes || '',
          tx.isRecurring ? 1 : 0,
          tx.recurringRule ? JSON.stringify(tx.recurringRule) : null,
          tx.clientId || null,
          tx.idempotencyKey || null,
          tx.syncVersion || 1,
          tx.isDeleted ? 1 : 0,
          tx.createdAt || tx.date,
          tx.updatedAt || tx.date,
        ]
      );
    }
  });
}

export async function getCachedTransactions(userId: string): Promise<Transaction[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<Record<string, unknown>>(
    'SELECT * FROM transactions WHERE user_id = ? AND is_deleted = 0 ORDER BY date DESC, created_at DESC',
    [userId]
  );
  return rows.map(rowToTransaction);
}

export async function cacheBudgetSummary(userId: string, month: string, summary: BudgetSummary): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('INSERT OR REPLACE INTO budgets (id, user_id, month, data_json) VALUES (?, ?, ?, ?)', [
    `${userId}_${month}`,
    userId,
    month,
    JSON.stringify(summary),
  ]);
}

export async function getCachedBudgetSummary(userId: string, month: string): Promise<BudgetSummary | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ data_json: string }>(
    'SELECT data_json FROM budgets WHERE id = ? AND user_id = ?',
    [`${userId}_${month}`, userId]
  );
  if (!row?.data_json) return null;
  try {
    return JSON.parse(row.data_json);
  } catch {
    return null;
  }
}

export async function cacheNotifications(userId: string, items: NotificationItem[]): Promise<void> {
  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM notifications WHERE user_id = ?', [userId]);
    for (const item of items) {
      await db.runAsync('INSERT OR REPLACE INTO notifications (id, user_id, data_json, created_at) VALUES (?, ?, ?, ?)', [
        item._id,
        userId,
        JSON.stringify(item),
        item.createdAt,
      ]);
    }
  });
}

export async function getCachedNotifications(userId: string): Promise<NotificationItem[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{ data_json: string }>(
    'SELECT data_json FROM notifications WHERE user_id = ? ORDER BY created_at DESC',
    [userId]
  );
  return rows
    .map((r) => {
      try {
        return JSON.parse(r.data_json) as NotificationItem;
      } catch {
        return null;
      }
    })
    .filter(Boolean) as NotificationItem[];
}

/**
 * Queues a new account created offline and stores it immediately in SQLite.
 */
export async function queueOfflineAccountCreate(
  userId: string,
  payload: {
    name: string;
    type: Account['type'];
    isInvestmentAccount?: boolean;
    openingBalancePaise: number;
    currency?: Account['currency'];
    description?: string;
    color?: string;
  }
): Promise<Account> {
  const db = await getDatabase();
  const clientId = `mob_acc_${generateUuid()}`;
  const nowIso = new Date().toISOString();
  const isInvestment = payload.type === 'investment' ? true : Boolean(payload.isInvestmentAccount);

  const account: Account = {
    _id: clientId,
    userId,
    clientId,
    name: payload.name,
    type: payload.type,
    isInvestmentAccount: isInvestment,
    openingBalancePaise: payload.openingBalancePaise,
    currentBalancePaise: payload.openingBalancePaise,
    currency: payload.currency || 'INR',
    description: payload.description || '',
    icon: isInvestment ? 'trending-up' : 'landmark',
    color: payload.color || '#059669',
    isArchived: false,
    syncVersion: 1,
    updatedAt: nowIso,
  };

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT OR REPLACE INTO accounts
        (id, user_id, client_id, name, type, is_investment, opening_balance_paise, current_balance_paise, currency, description, icon, color, is_archived, sync_version, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 1, ?)`,
      [
        clientId,
        userId,
        clientId,
        account.name,
        account.type,
        isInvestment ? 1 : 0,
        account.openingBalancePaise,
        account.currentBalancePaise,
        account.currency,
        account.description || '',
        account.icon || 'landmark',
        account.color,
        nowIso,
      ]
    );

    await db.runAsync(
      `INSERT INTO sync_queue (user_id, entity_type, action, entity_id, client_id, idempotency_key, payload_json, base_version, status, retry_count, created_at)
       VALUES (?, 'account', 'create', ?, ?, ?, ?, 0, 'pending', 0, ?)`,
      [userId, clientId, clientId, `idem_${generateUuid()}`, JSON.stringify({ ...payload, clientId }), nowIso]
    );
  });

  return account;
}

/**
 * Queues a new income, expense, or transfer transaction offline, updating local SQLite balances atomically.
 */
export async function queueOfflineTransactionCreate(
  userId: string,
  payload: {
    type: Transaction['type'];
    amountPaise: number;
    accountId: string;
    destinationAccountId?: string | null;
    categoryId?: string | null;
    categoryName?: string;
    subcategory?: string;
    paymentMethod: Transaction['paymentMethod'];
    date?: string;
    description?: string;
    merchant?: string;
    notes?: string;
  }
): Promise<Transaction> {
  const db = await getDatabase();
  const clientId = `mob_tx_${generateUuid()}`;
  const idempotencyKey = `idem_${generateUuid()}`;
  const nowIso = new Date().toISOString();
  const txDate = payload.date || nowIso;

  const srcRow = await db.getFirstAsync<Record<string, unknown>>(
    'SELECT * FROM accounts WHERE id = ? AND user_id = ?',
    [payload.accountId, userId]
  );
  const dstRow = payload.destinationAccountId
    ? await db.getFirstAsync<Record<string, unknown>>('SELECT * FROM accounts WHERE id = ? AND user_id = ?', [
        payload.destinationAccountId,
        userId,
      ])
    : null;

  const srcAcc = srcRow ? rowToAccount(srcRow) : null;
  const dstAcc = dstRow ? rowToAccount(dstRow) : null;

  const tx: Transaction = {
    _id: clientId,
    userId,
    type: payload.type,
    amountPaise: payload.amountPaise,
    accountId: srcAcc ? { _id: srcAcc._id, name: srcAcc.name, color: srcAcc.color } : payload.accountId,
    destinationAccountId: dstAcc ? { _id: dstAcc._id, name: dstAcc.name } : payload.destinationAccountId || null,
    categoryId: payload.type === 'transfer' ? null : payload.categoryId || null,
    categoryName: payload.type === 'transfer' ? 'Transfer' : payload.categoryName || 'Other',
    subcategory: payload.subcategory || '',
    paymentMethod: payload.paymentMethod || 'upi',
    date: txDate,
    description: payload.description || '',
    merchant: payload.merchant || '',
    notes: payload.notes || '',
    clientId,
    idempotencyKey,
    syncVersion: 1,
    isDeleted: false,
    pendingSync: true,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const deltas = getTransactionBalanceDeltas({
    type: payload.type,
    amountPaise: payload.amountPaise,
    accountId: payload.accountId,
    destinationAccountId: payload.destinationAccountId,
  });

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT OR REPLACE INTO transactions
        (id, user_id, type, amount_paise, account_id, account_name, account_color, destination_account_id, destination_account_name, category_id, category_name, subcategory, payment_method, date, description, merchant, notes, is_recurring, recurring_json, client_id, idempotency_key, sync_version, is_deleted, pending_sync, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, NULL, ?, ?, 1, 0, 1, ?, ?)`,
      [
        clientId,
        userId,
        tx.type,
        tx.amountPaise,
        payload.accountId,
        srcAcc?.name || '',
        srcAcc?.color || '#059669',
        payload.type === 'transfer' ? payload.destinationAccountId || null : null,
        dstAcc?.name || '',
        tx.categoryId || null,
        tx.categoryName,
        tx.subcategory || '',
        tx.paymentMethod,
        txDate,
        tx.description || '',
        tx.merchant || '',
        tx.notes || '',
        clientId,
        idempotencyKey,
        nowIso,
        nowIso,
      ]
    );

    for (const [accId, delta] of Object.entries(deltas)) {
      if (delta !== 0) {
        await db.runAsync(
          'UPDATE accounts SET current_balance_paise = current_balance_paise + ? WHERE id = ? AND user_id = ?',
          [delta, accId, userId]
        );
      }
    }

    await db.runAsync(
      `INSERT INTO sync_queue (user_id, entity_type, action, entity_id, client_id, idempotency_key, payload_json, base_version, status, retry_count, created_at)
       VALUES (?, 'transaction', 'create', ?, ?, ?, ?, 0, 'pending', 0, ?)`,
      [
        userId,
        clientId,
        clientId,
        idempotencyKey,
        JSON.stringify({ ...payload, clientId, idempotencyKey }),
        nowIso,
      ]
    );
  });

  return tx;
}

export async function queueOfflineTransactionUpdate(
  userId: string,
  existingTx: Transaction,
  updates: Partial<{
    type: Transaction['type'];
    amountPaise: number;
    accountId: string;
    destinationAccountId: string | null;
    categoryId: string | null;
    categoryName: string;
    paymentMethod: Transaction['paymentMethod'];
    date: string;
    description: string;
    merchant: string;
    notes: string;
  }>
): Promise<Transaction> {
  const db = await getDatabase();
  const nowIso = new Date().toISOString();

  const oldDeltas = getTransactionBalanceDeltas(existingTx);
  const oldAccId =
    typeof existingTx.accountId === 'object' ? existingTx.accountId._id : existingTx.accountId;
  const oldDestId =
    existingTx.destinationAccountId && typeof existingTx.destinationAccountId === 'object'
      ? existingTx.destinationAccountId._id
      : existingTx.destinationAccountId;

  const nextType = updates.type ?? existingTx.type;
  const nextAmount = updates.amountPaise ?? existingTx.amountPaise;
  const nextAccId = updates.accountId ?? oldAccId;
  const nextDestId = nextType === 'transfer' ? updates.destinationAccountId ?? oldDestId : null;

  const newDeltas = getTransactionBalanceDeltas({
    type: nextType,
    amountPaise: nextAmount,
    accountId: nextAccId,
    destinationAccountId: nextDestId,
  });

  const netDeltas: Record<string, number> = {};
  for (const [k, v] of Object.entries(oldDeltas)) netDeltas[k] = (netDeltas[k] || 0) - v;
  for (const [k, v] of Object.entries(newDeltas)) netDeltas[k] = (netDeltas[k] || 0) + v;

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `UPDATE transactions
         SET type = ?, amount_paise = ?, account_id = ?, destination_account_id = ?, category_id = ?, category_name = ?,
             payment_method = ?, date = ?, description = ?, merchant = ?, notes = ?, pending_sync = 1, updated_at = ?
       WHERE id = ? AND user_id = ?`,
      [
        nextType,
        nextAmount,
        nextAccId,
        nextDestId || null,
        nextType === 'transfer' ? null : updates.categoryId ?? existingTx.categoryId ?? null,
        nextType === 'transfer' ? 'Transfer' : updates.categoryName ?? existingTx.categoryName,
        updates.paymentMethod ?? existingTx.paymentMethod,
        updates.date ?? existingTx.date,
        updates.description ?? existingTx.description ?? '',
        updates.merchant ?? existingTx.merchant ?? '',
        updates.notes ?? existingTx.notes ?? '',
        nowIso,
        existingTx._id,
        userId,
      ]
    );

    for (const [accId, delta] of Object.entries(netDeltas)) {
      if (delta !== 0) {
        await db.runAsync(
          'UPDATE accounts SET current_balance_paise = current_balance_paise + ? WHERE id = ? AND user_id = ?',
          [delta, accId, userId]
        );
      }
    }

    await db.runAsync(
      `INSERT INTO sync_queue (user_id, entity_type, action, entity_id, client_id, idempotency_key, payload_json, base_version, status, retry_count, created_at)
       VALUES (?, 'transaction', 'update', ?, ?, ?, ?, ?, 'pending', 0, ?)`,
      [
        userId,
        existingTx._id,
        existingTx.clientId || existingTx._id,
        `upd_${generateUuid()}`,
        JSON.stringify(updates),
        existingTx.syncVersion || 1,
        nowIso,
      ]
    );
  });

  return {
    ...existingTx,
    ...updates,
    type: nextType,
    amountPaise: nextAmount,
    pendingSync: true,
    updatedAt: nowIso,
  };
}

export async function queueOfflineTransactionDelete(userId: string, existingTx: Transaction): Promise<void> {
  const db = await getDatabase();
  const nowIso = new Date().toISOString();
  const oldDeltas = getTransactionBalanceDeltas(existingTx);

  await db.withTransactionAsync(async () => {
    await db.runAsync('UPDATE transactions SET is_deleted = 1, pending_sync = 1, updated_at = ? WHERE id = ? AND user_id = ?', [
      nowIso,
      existingTx._id,
      userId,
    ]);

    for (const [accId, delta] of Object.entries(oldDeltas)) {
      if (delta !== 0) {
        await db.runAsync(
          'UPDATE accounts SET current_balance_paise = current_balance_paise - ? WHERE id = ? AND user_id = ?',
          [delta, accId, userId]
        );
      }
    }

    await db.runAsync(
      `INSERT INTO sync_queue (user_id, entity_type, action, entity_id, client_id, idempotency_key, payload_json, base_version, status, retry_count, created_at)
       VALUES (?, 'transaction', 'delete', ?, ?, ?, '{}', ?, 'pending', 0, ?)`,
      [
        userId,
        existingTx._id,
        existingTx.clientId || existingTx._id,
        `del_${generateUuid()}`,
        existingTx.syncVersion || 1,
        nowIso,
      ]
    );
  });
}

export async function queueOfflineCategoryCreate(
  userId: string,
  payload: { name: string; type?: Category['type']; color?: string; icon?: string; subcategories?: string[] }
): Promise<Category> {
  const db = await getDatabase();
  const clientId = `mob_cat_${generateUuid()}`;
  const nowIso = new Date().toISOString();

  const cat: Category = {
    _id: clientId,
    userId,
    clientId,
    name: payload.name,
    type: payload.type || 'expense',
    color: payload.color || '#059669',
    icon: payload.icon || 'tag',
    subcategories: payload.subcategories || [],
    isDefault: false,
    isArchived: false,
    syncVersion: 1,
  };

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT OR REPLACE INTO categories
        (id, user_id, client_id, name, type, icon, color, subcategories_json, is_default, is_archived, sync_version)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 1)`,
      [clientId, userId, clientId, cat.name, cat.type, cat.icon, cat.color, JSON.stringify(cat.subcategories)]
    );
    await db.runAsync(
      `INSERT INTO sync_queue (user_id, entity_type, action, entity_id, client_id, idempotency_key, payload_json, base_version, status, retry_count, created_at)
       VALUES (?, 'category', 'create', ?, ?, ?, ?, 0, 'pending', 0, ?)`,
      [userId, clientId, clientId, `cat_${generateUuid()}`, JSON.stringify({ ...payload, clientId }), nowIso]
    );
  });

  return cat;
}

export async function getPendingQueueItems(userId: string): Promise<SyncQueueItem[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<Record<string, unknown>>(
    'SELECT * FROM sync_queue WHERE user_id = ? ORDER BY queue_id ASC',
    [userId]
  );
  return rows.map((r) => ({
    queueId: Number(r.queue_id),
    userId: String(r.user_id),
    entityType: String(r.entity_type) as SyncQueueItem['entityType'],
    action: String(r.action) as SyncQueueItem['action'],
    entityId: String(r.entity_id),
    clientId: String(r.client_id),
    idempotencyKey: String(r.idempotency_key),
    payload: JSON.parse(String(r.payload_json || '{}')),
    baseVersion: Number(r.base_version) || 0,
    status: (String(r.status) as 'pending' | 'failed') || 'pending',
    retryCount: Number(r.retry_count) || 0,
    lastError: r.last_error ? String(r.last_error) : null,
    createdAt: String(r.created_at),
  }));
}

export async function deleteSyncQueueItem(queueId: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM sync_queue WHERE queue_id = ?', [queueId]);
}

export async function markSyncQueueItemFailed(queueId: number, errorMessage: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    "UPDATE sync_queue SET status = 'failed', retry_count = retry_count + 1, last_error = ? WHERE queue_id = ?",
    [errorMessage, queueId]
  );
}

/**
 * Computes live offline dashboard, monthly report, and yearly report from SQLite records
 * using the exact same shared @spendwise/finance-core calculations as the website.
 */
export async function computeOfflineDashboard(userId: string, monthStr: string) {
  const [{ accounts, summary }, transactions, cachedBudget] = await Promise.all([
    getCachedAccounts(userId, false),
    getCachedTransactions(userId),
    getCachedBudgetSummary(userId, monthStr),
  ]);

  const monthly = computeMonthlyReport(transactions, monthStr, accounts);
  const budgetMetrics = computeBudgetMetrics({
    totalLimitPaise: cachedBudget?.totalLimitPaise ?? 200000,
    rolloverAmountPaise: cachedBudget?.rolloverAmountPaise ?? 0,
    rolloverEnabled: cachedBudget?.rolloverEnabled ?? false,
    spentPaise: monthly.totalExpensesPaise,
  });

  // Build 6-month series from cached transactions
  const [y, m] = monthStr.split('-').map(Number);
  const sixMonthSeries = [];
  for (let offset = 5; offset >= 0; offset--) {
    const dt = new Date(Date.UTC(y, m - 1 - offset, 1));
    const mStr = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
    const rep = computeMonthlyReport(transactions, mStr, accounts);
    const lbl = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][
      dt.getUTCMonth()
    ];
    sixMonthSeries.push({
      month: mStr,
      label: lbl,
      incomePaise: rep.totalIncomePaise,
      expensePaise: rep.totalExpensesPaise,
    });
  }

  return {
    month: monthStr,
    summary: {
      totalAccountBalancePaise: summary.spendingBalancePaise,
      investmentBalancePaise: summary.investmentBalancePaise,
      totalNetWorthPaise: summary.totalNetWorthPaise,
      monthlyIncomePaise: monthly.totalIncomePaise,
      monthlyExpensesPaise: monthly.totalExpensesPaise,
      monthlySavingsPaise: monthly.savingsPaise,
      remainingBudgetPaise: budgetMetrics.remainingPaise,
      budgetLimitPaise: budgetMetrics.effectiveLimitPaise,
      budgetUtilizationPercent: budgetMetrics.utilizationPercent,
    },
    accounts,
    recentTransactions: transactions.slice(0, 8),
    charts: {
      monthlyIncomeVsExpense: sixMonthSeries,
      categoryExpenses: monthly.categorySpending,
      dailySpendingTrend: monthly.dailySpendingTrend,
    },
  };
}

export async function computeOfflineMonthlyReport(userId: string, monthStr: string) {
  const [{ accounts }, transactions] = await Promise.all([
    getCachedAccounts(userId, true),
    getCachedTransactions(userId),
  ]);
  return computeMonthlyReport(transactions, monthStr, accounts);
}

export async function computeOfflineYearlyReport(userId: string, year: number) {
  const transactions = await getCachedTransactions(userId);
  return computeYearlyReport(transactions, year);
}
