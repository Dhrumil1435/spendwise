import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { offlineDb } from '../src/offline/db';
import {
  cacheAccounts,
  computeOfflineDashboard,
  getCachedAccounts,
  getCachedCategories,
  getCachedTransactions,
  getPendingQueueItems,
  queueOfflineCategoryCreate,
  queueOfflineTransactionCreate,
  queueOfflineTransactionUpdate,
} from '../src/offline/offlineStore';

describe('Offline IndexedDB Storage & Sync Queue', () => {
  beforeEach(async () => {
    await offlineDb.accounts.clear();
    await offlineDb.categories.clear();
    await offlineDb.transactions.clear();
    await offlineDb.budgets.clear();
    await offlineDb.syncQueue.clear();
  });

  it('queues offline transactions, updates cached account balances, and isolates per user', async () => {
    await cacheAccounts('user1', [
      { _id: 'acc1', name: 'BOB', type: 'bank', currentBalancePaise: 1000000, isArchived: false },
      { _id: 'acc2', name: 'Cash', type: 'cash', currentBalancePaise: 200000, isArchived: false },
    ]);

    const tx = await queueOfflineTransactionCreate('user1', {
      type: 'expense',
      amountPaise: 125000,
      accountId: 'acc1',
      categoryName: 'Food',
      paymentMethod: 'upi',
      date: '2026-12-20T10:00:00.000Z',
      description: 'Offline grocery',
    });

    expect(tx.pendingSync).toBe(true);
    expect(tx.idempotencyKey).toBeTruthy();

    // Balance updated locally in IndexedDB: ₹10,000 - ₹1,250 = ₹8,750
    const accState = await getCachedAccounts('user1');
    expect(accState.accounts.find((a) => a.id === 'acc1').currentBalancePaise).toBe(875000);

    // Edit offline transaction to ₹1,500 -> balance becomes ₹8,500
    await queueOfflineTransactionUpdate('user1', tx, { amountPaise: 150000 });
    const accAfterEdit = await getCachedAccounts('user1');
    expect(accAfterEdit.accounts.find((a) => a.id === 'acc1').currentBalancePaise).toBe(850000);

    // Queue has 2 pending mutations (create + update)
    const queue = await getPendingQueueItems('user1');
    expect(queue.length).toBe(2);

    // User isolation: user2 sees 0 cached transactions & 0 queue items
    expect((await getCachedTransactions('user2')).length).toBe(0);
    expect((await getPendingQueueItems('user2')).length).toBe(0);
  });

  it('queues offline categories and computes cached dashboard excluding transfers', async () => {
    await cacheAccounts('user1', [
      { _id: 'acc1', name: 'BOB', type: 'bank', currentBalancePaise: 1000000, isArchived: false },
      { _id: 'acc2', name: 'Cash', type: 'cash', currentBalancePaise: 500000, isArchived: false },
    ]);

    await queueOfflineCategoryCreate('user1', {
      name: 'Offline Hobbies',
      type: 'expense',
      color: '#4F46E5',
      subcategories: ['Sketching'],
    });
    const cats = await getCachedCategories('user1');
    expect(cats.some((c) => c.name === 'Offline Hobbies')).toBe(true);

    await queueOfflineTransactionCreate('user1', {
      type: 'expense',
      amountPaise: 50000,
      accountId: 'acc1',
      categoryName: 'Food',
      date: '2026-12-15T10:00:00.000Z',
    });
    await queueOfflineTransactionCreate('user1', {
      type: 'transfer',
      amountPaise: 100000,
      accountId: 'acc1',
      destinationAccountId: 'acc2',
      date: '2026-12-16T10:00:00.000Z',
    });

    const dash = await computeOfflineDashboard('user1', '2026-12');
    expect(dash.summary.monthlyExpensesPaise).toBe(50000);
    expect(dash.summary.totalAccountBalancePaise).toBe(1450000);
  });
});
