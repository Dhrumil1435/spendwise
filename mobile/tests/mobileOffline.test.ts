import { describe, it, expect, beforeEach, vi } from 'vitest';

// Mock expo-sqlite before importing sqlite.ts
vi.mock('expo-sqlite', () => ({
  openDatabaseAsync: vi.fn(),
}));

import { setSqliteAdapterForTests, type DbAdapter } from '../src/database/sqlite';
import {
  cacheAccounts,
  computeOfflineDashboard,
  computeOfflineMonthlyReport,
  computeOfflineYearlyReport,
  getCachedAccounts,
  getCachedTransactions,
  getPendingQueueItems,
  queueOfflineAccountCreate,
  queueOfflineCategoryCreate,
  queueOfflineTransactionCreate,
  queueOfflineTransactionDelete,
  queueOfflineTransactionUpdate,
} from '../src/offline/offlineStore';

/**
 * Lightweight in-memory SQLite-compatible adapter implementing the exact tables & queries
 * used by mobile/src/offline/offlineStore.ts so offline SQLite logic can be unit tested
 * without native Android/iOS runtimes, including simulated app restarts.
 */
interface MemStore {
  accounts: Map<string, Record<string, unknown>>;
  categories: Map<string, Record<string, unknown>>;
  transactions: Map<string, Record<string, unknown>>;
  budgets: Map<string, Record<string, unknown>>;
  notifications: Map<string, Record<string, unknown>>;
  sync_queue: Array<Record<string, unknown>>;
  sync_meta: Map<string, string>;
  seq: number;
}

function createMemorySqliteAdapter(sharedState?: MemStore): DbAdapter {
  const store: MemStore = sharedState || {
    accounts: new Map(),
    categories: new Map(),
    transactions: new Map(),
    budgets: new Map(),
    notifications: new Map(),
    sync_queue: [],
    sync_meta: new Map(),
    seq: 1,
  };

  const adapter: DbAdapter = {
    async execAsync() {},
    async withTransactionAsync(fn) {
      await fn();
    },
    async runAsync(sql, params = []) {
      const q = sql.trim();

      if (q.startsWith('INSERT OR REPLACE INTO sync_meta')) {
        store.sync_meta.set(String(params[0]), String(params[1]));
        return { changes: 1, lastInsertRowId: 0 };
      }
      if (q.startsWith('DELETE FROM accounts WHERE id = ? AND user_id = ?')) {
        const row = store.accounts.get(String(params[0]));
        if (row && row.user_id === params[1]) store.accounts.delete(String(params[0]));
        return { changes: 1, lastInsertRowId: 0 };
      }
      if (q.startsWith('INSERT OR REPLACE INTO accounts')) {
        const [
          id, user_id, client_id, name, type, is_investment, opening_balance_paise,
          current_balance_paise, currency, description, icon, color, is_archived, sync_version, updated_at,
        ] = params;
        store.accounts.set(String(id), {
          id, user_id, client_id, name, type, is_investment, opening_balance_paise,
          current_balance_paise, currency, description, icon, color, is_archived: is_archived ?? 0,
          sync_version: sync_version ?? 1, updated_at,
        });
        return { changes: 1, lastInsertRowId: 0 };
      }
      if (q.startsWith('UPDATE accounts SET current_balance_paise = current_balance_paise + ?')) {
        const [delta, id, user_id] = params;
        const row = store.accounts.get(String(id));
        if (row && row.user_id === user_id) {
          row.current_balance_paise = Number(row.current_balance_paise) + Number(delta);
        }
        return { changes: 1, lastInsertRowId: 0 };
      }
      if (q.startsWith('UPDATE accounts SET current_balance_paise = current_balance_paise - ?')) {
        const [delta, id, user_id] = params;
        const row = store.accounts.get(String(id));
        if (row && row.user_id === user_id) {
          row.current_balance_paise = Number(row.current_balance_paise) - Number(delta);
        }
        return { changes: 1, lastInsertRowId: 0 };
      }
      if (q.startsWith('INSERT OR REPLACE INTO categories')) {
        const [id, user_id, client_id, name, type, icon, color, subcategories_json, is_default, is_archived, sync_version] = params;
        store.categories.set(String(id), {
          id, user_id, client_id, name, type, icon, color, subcategories_json,
          is_default: is_default ?? 0, is_archived: is_archived ?? 0, sync_version: sync_version ?? 1,
        });
        return { changes: 1, lastInsertRowId: 0 };
      }
      if (q.startsWith('DELETE FROM categories WHERE id = ?')) {
        store.categories.delete(String(params[0]));
        return { changes: 1, lastInsertRowId: 0 };
      }
      if (q.startsWith('DELETE FROM transactions WHERE user_id = ? AND pending_sync = 0')) {
        for (const [k, v] of store.transactions.entries()) {
          if (v.user_id === params[0] && v.pending_sync === 0) store.transactions.delete(k);
        }
        return { changes: 1, lastInsertRowId: 0 };
      }
      if (q.startsWith('INSERT OR REPLACE INTO transactions')) {
        const [
          id, user_id, type, amount_paise, account_id, account_name, account_color,
          destination_account_id, destination_account_name, category_id, category_name,
          subcategory, payment_method, date, description, merchant, notes,
          is_recurring, recurring_json, client_id, idempotency_key,
          sync_version, is_deleted, pending_sync, created_at, updated_at,
        ] = params;
        store.transactions.set(String(id), {
          id, user_id, type, amount_paise, account_id, account_name, account_color,
          destination_account_id, destination_account_name, category_id, category_name,
          subcategory, payment_method, date, description, merchant, notes,
          is_recurring: is_recurring ?? 0, recurring_json, client_id, idempotency_key,
          sync_version: sync_version ?? 1,
          is_deleted: q.includes('0, 1, ?, ?') ? 0 : (is_deleted ?? 0),
          pending_sync: q.includes('0, 1, ?, ?') ? 1 : 0,
          created_at: q.includes('0, 1, ?, ?') ? is_deleted : created_at,
          updated_at: q.includes('0, 1, ?, ?') ? pending_sync : updated_at,
        });
        return { changes: 1, lastInsertRowId: 0 };
      }
      if (q.startsWith('UPDATE transactions') && q.includes('SET type = ?')) {
        const [
          type, amount_paise, account_id, destination_account_id, category_id, category_name,
          payment_method, date, description, merchant, notes, updated_at, id, user_id,
        ] = params;
        const row = store.transactions.get(String(id));
        if (row && row.user_id === user_id) {
          Object.assign(row, {
            type, amount_paise, account_id, destination_account_id, category_id, category_name,
            payment_method, date, description, merchant, notes, pending_sync: 1, updated_at,
          });
        }
        return { changes: 1, lastInsertRowId: 0 };
      }
      if (q.startsWith('UPDATE transactions SET is_deleted = 1')) {
        const [updated_at, id, user_id] = params;
        const row = store.transactions.get(String(id));
        if (row && row.user_id === user_id) {
          row.is_deleted = 1;
          row.pending_sync = 1;
          row.updated_at = updated_at;
        }
        return { changes: 1, lastInsertRowId: 0 };
      }
      if (q.startsWith('INSERT INTO sync_queue')) {
        const queue_id = store.seq++;
        let row: Record<string, unknown>;
        if (q.includes("'account', 'create'")) {
          const [user_id, entity_id, client_id, idempotency_key, payload_json, created_at] = params;
          row = { queue_id, user_id, entity_type: 'account', action: 'create', entity_id, client_id, idempotency_key, payload_json, base_version: 0, status: 'pending', retry_count: 0, created_at };
        } else if (q.includes("'transaction', 'create'")) {
          const [user_id, entity_id, client_id, idempotency_key, payload_json, created_at] = params;
          row = { queue_id, user_id, entity_type: 'transaction', action: 'create', entity_id, client_id, idempotency_key, payload_json, base_version: 0, status: 'pending', retry_count: 0, created_at };
        } else if (q.includes("'transaction', 'update'")) {
          const [user_id, entity_id, client_id, idempotency_key, payload_json, base_version, created_at] = params;
          row = { queue_id, user_id, entity_type: 'transaction', action: 'update', entity_id, client_id, idempotency_key, payload_json, base_version, status: 'pending', retry_count: 0, created_at };
        } else if (q.includes("'transaction', 'delete'")) {
          const [user_id, entity_id, client_id, idempotency_key, base_version, created_at] = params;
          row = { queue_id, user_id, entity_type: 'transaction', action: 'delete', entity_id, client_id, idempotency_key, payload_json: '{}', base_version, status: 'pending', retry_count: 0, created_at };
        } else {
          const [user_id, entity_id, client_id, idempotency_key, payload_json, created_at] = params;
          row = { queue_id, user_id, entity_type: 'category', action: 'create', entity_id, client_id, idempotency_key, payload_json, base_version: 0, status: 'pending', retry_count: 0, created_at };
        }
        store.sync_queue.push(row);
        return { changes: 1, lastInsertRowId: queue_id };
      }
      if (q.startsWith('DELETE FROM sync_queue WHERE queue_id = ?')) {
        store.sync_queue = store.sync_queue.filter((r) => r.queue_id !== params[0]);
        return { changes: 1, lastInsertRowId: 0 };
      }
      return { changes: 0, lastInsertRowId: 0 };
    },
    async getAllAsync<T>(sql: string, params: unknown[] = []) {
      const q = sql.trim();
      if (q.startsWith('SELECT entity_id FROM sync_queue')) {
        return store.sync_queue
          .filter((r) => r.user_id === params[0] && (q.includes("'account'") ? r.entity_type === 'account' : r.entity_type === 'category') && r.action === 'create')
          .map((r) => ({ entity_id: r.entity_id })) as T[];
      }
      if (q.startsWith('SELECT id FROM accounts')) {
        return Array.from(store.accounts.values()).filter((a) => a.user_id === params[0]).map((a) => ({ id: a.id })) as T[];
      }
      if (q.startsWith('SELECT * FROM accounts')) {
        return Array.from(store.accounts.values()).filter(
          (a) => a.user_id === params[0] && (q.includes('is_archived = 0') ? a.is_archived === 0 : true)
        ) as T[];
      }
      if (q.startsWith('SELECT id FROM categories')) {
        return Array.from(store.categories.values()).filter((c) => c.user_id === params[0]).map((c) => ({ id: c.id })) as T[];
      }
      if (q.startsWith('SELECT * FROM categories')) {
        return Array.from(store.categories.values()).filter((c) => c.user_id === params[0]) as T[];
      }
      if (q.startsWith('SELECT id, idempotency_key FROM transactions')) {
        return Array.from(store.transactions.values())
          .filter((t) => t.user_id === params[0] && t.pending_sync === 1)
          .map((t) => ({ id: t.id, idempotency_key: t.idempotency_key })) as T[];
      }
      if (q.startsWith('SELECT * FROM transactions')) {
        return Array.from(store.transactions.values())
          .filter((t) => t.user_id === params[0] && t.is_deleted === 0)
          .sort((a, b) => String(b.date).localeCompare(String(a.date))) as T[];
      }
      if (q.startsWith('SELECT * FROM sync_queue')) {
        return store.sync_queue.filter((r) => r.user_id === params[0]) as T[];
      }
      return [] as T[];
    },
    async getFirstAsync<T>(sql: string, params: unknown[] = []) {
      const q = sql.trim();
      if (q.startsWith('SELECT value FROM sync_meta')) {
        const val = store.sync_meta.get(String(params[0]));
        return (val ? { value: val } : null) as T | null;
      }
      if (q.startsWith('SELECT * FROM accounts WHERE id = ?')) {
        const row = store.accounts.get(String(params[0]));
        return (row && row.user_id === params[1] ? row : null) as T | null;
      }
      return null;
    },
  };

  return adapter;
}

describe('Mobile SQLite Offline Storage & Financial Calculations', () => {
  let sharedStore: MemStore;

  beforeEach(() => {
    sharedStore = {
      accounts: new Map(),
      categories: new Map(),
      transactions: new Map(),
      budgets: new Map(),
      notifications: new Map(),
      sync_queue: [],
      sync_meta: new Map(),
      seq: 1,
    };
    setSqliteAdapterForTests(createMemorySqliteAdapter(sharedStore));
  });

  it('persists offline accounts, expenses, income, transfers, edits, and deletes across app restart', async () => {
    await cacheAccounts('userA', [
      {
        _id: 'acc_bob',
        name: 'Bank of Baroda',
        type: 'bank',
        isInvestmentAccount: false,
        openingBalancePaise: 1000000,
        currentBalancePaise: 1000000,
        currency: 'INR',
        color: '#059669',
        isArchived: false,
      },
      {
        _id: 'acc_cash',
        name: 'Cash Wallet',
        type: 'cash',
        isInvestmentAccount: false,
        openingBalancePaise: 500000,
        currentBalancePaise: 500000,
        currency: 'INR',
        color: '#0D9488',
        isArchived: false,
      },
    ]);

    // 1. Add ₹100 expense offline
    const expTx = await queueOfflineTransactionCreate('userA', {
      type: 'expense',
      amountPaise: 10000,
      accountId: 'acc_bob',
      categoryName: 'Food',
      paymentMethod: 'upi',
      date: '2026-12-20T10:00:00.000Z',
      description: 'Mobile Offline Coffee',
    });

    // 2. Transfer ₹1,000 from BOB to Cash offline
    await queueOfflineTransactionCreate('userA', {
      type: 'transfer',
      amountPaise: 100000,
      accountId: 'acc_bob',
      destinationAccountId: 'acc_cash',
      paymentMethod: 'bank_transfer',
      date: '2026-12-21T10:00:00.000Z',
      description: 'ATM Cash Withdraw',
    });

    // Simulate mobile app restart while still offline by re-binding adapter to persisted SQLite store
    setSqliteAdapterForTests(createMemorySqliteAdapter(sharedStore));

    const queueAfterRestart = await getPendingQueueItems('userA');
    expect(queueAfterRestart.length).toBe(2);

    const accAfterRestart = await getCachedAccounts('userA');
    const bob = accAfterRestart.accounts.find((a) => a._id === 'acc_bob');
    const cash = accAfterRestart.accounts.find((a) => a._id === 'acc_cash');
    expect(bob?.currentBalancePaise).toBe(890000); // ₹10,000 - ₹100 - ₹1,000
    expect(cash?.currentBalancePaise).toBe(600000); // ₹5,000 + ₹1,000

    // Offline dashboard excludes the ₹1,000 transfer from monthly expense
    const dash = await computeOfflineDashboard('userA', '2026-12');
    expect(dash.summary.monthlyExpensesPaise).toBe(10000);
    expect(dash.summary.totalAccountBalancePaise).toBe(1490000);

    // Edit offline expense from ₹100 to ₹250 -> BOB becomes ₹8,750
    await queueOfflineTransactionUpdate('userA', expTx, { amountPaise: 25000 });
    const accAfterEdit = await getCachedAccounts('userA');
    expect(accAfterEdit.accounts.find((a) => a._id === 'acc_bob')?.currentBalancePaise).toBe(875000);

    // Delete offline expense -> BOB restored to ₹9,000
    await queueOfflineTransactionDelete('userA', { ...expTx, amountPaise: 25000 });
    const accAfterDelete = await getCachedAccounts('userA');
    expect(accAfterDelete.accounts.find((a) => a._id === 'acc_bob')?.currentBalancePaise).toBe(900000);
  });

  it('supports offline account/category creation, analytics reports, and strict user isolation', async () => {
    const offAcc = await queueOfflineAccountCreate('userA', {
      name: 'Zerodha Kite',
      type: 'investment',
      openingBalancePaise: 2500000,
    });
    expect(offAcc.isInvestmentAccount).toBe(true);

    await queueOfflineCategoryCreate('userA', { name: 'Gym', type: 'expense' });
    await queueOfflineTransactionCreate('userA', {
      type: 'expense',
      amountPaise: 150000,
      accountId: offAcc._id,
      categoryName: 'Gym',
      paymentMethod: 'upi',
      date: '2026-12-10T10:00:00.000Z',
    });

    const monthly = await computeOfflineMonthlyReport('userA', '2026-12');
    expect(monthly.totalExpensesPaise).toBe(150000);
    expect(monthly.categorySpending[0].category).toBe('Gym');

    const yearly = await computeOfflineYearlyReport('userA', 2026);
    expect(yearly.annualExpensesPaise).toBe(150000);

    // User B isolation
    expect((await getCachedAccounts('userB')).accounts.length).toBe(0);
    expect((await getCachedTransactions('userB')).length).toBe(0);
    expect((await getPendingQueueItems('userB')).length).toBe(0);
  });
});
