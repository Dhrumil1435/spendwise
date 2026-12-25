import { offlineDb, generateClientUuid } from './db';

/**
 * Caches server-fetched records into IndexedDB scoped to userId.
 */
export async function cacheAccounts(userId, accounts = []) {
  const rows = accounts.map((a) => ({
    ...a,
    id: a._id || a.id,
    userId,
  }));
  await offlineDb.transaction('rw', offlineDb.accounts, async () => {
    await offlineDb.accounts.where('userId').equals(userId).delete();
    if (rows.length) await offlineDb.accounts.bulkPut(rows);
  });
}

export async function getCachedAccounts(userId) {
  const accounts = await offlineDb.accounts.where('userId').equals(userId).toArray();
  let spendingBalancePaise = 0;
  let investmentBalancePaise = 0;
  for (const acc of accounts) {
    if (acc.isArchived) continue;
    if (acc.isInvestmentAccount || acc.type === 'investment') {
      investmentBalancePaise += acc.currentBalancePaise || 0;
    } else {
      spendingBalancePaise += acc.currentBalancePaise || 0;
    }
  }
  return {
    accounts,
    summary: {
      spendingBalancePaise,
      investmentBalancePaise,
      totalNetWorthPaise: spendingBalancePaise + investmentBalancePaise,
      activeCount: accounts.filter((a) => !a.isArchived).length,
    },
  };
}

export async function cacheCategories(userId, categories = []) {
  const rows = categories.map((c) => ({
    ...c,
    id: c._id || c.id,
    userId,
  }));
  await offlineDb.transaction('rw', offlineDb.categories, async () => {
    await offlineDb.categories.where('userId').equals(userId).delete();
    if (rows.length) await offlineDb.categories.bulkPut(rows);
  });
}

export async function getCachedCategories(userId) {
  return offlineDb.categories.where('userId').equals(userId).toArray();
}

export async function cacheTransactions(userId, transactions = []) {
  const pendingLocal = await offlineDb.transactions
    .where('userId')
    .equals(userId)
    .filter((t) => t.pendingSync)
    .toArray();
  const pendingKeys = new Set(pendingLocal.map((t) => t.idempotencyKey || t.id));

  const rows = transactions
    .filter((t) => !pendingKeys.has(t.idempotencyKey || t._id || t.id))
    .map((t) => ({
      ...t,
      id: t._id || t.id,
      userId,
      pendingSync: false,
    }));

  await offlineDb.transaction('rw', offlineDb.transactions, async () => {
    await offlineDb.transactions
      .where('userId')
      .equals(userId)
      .filter((t) => !t.pendingSync)
      .delete();
    if (rows.length) await offlineDb.transactions.bulkPut(rows);
  });
}

export async function getCachedTransactions(userId) {
  const all = await offlineDb.transactions
    .where('userId')
    .equals(userId)
    .filter((t) => !t.isDeleted)
    .toArray();
  return all.sort((a, b) => new Date(b.date) - new Date(a.date));
}

export async function cacheBudgetSummary(userId, month, summary) {
  await offlineDb.budgets.put({
    ...summary,
    id: `${userId}_${month}`,
    userId,
    month,
  });
}

export async function getCachedBudgetSummary(userId, month) {
  return offlineDb.budgets.get(`${userId}_${month}`);
}

/**
 * Queues a new transaction offline, updates local IndexedDB transactions + account balances.
 */
export async function queueOfflineTransactionCreate(userId, payload) {
  const clientId = payload.clientId || `cl_${generateClientUuid()}`;
  const idempotencyKey = payload.idempotencyKey || `idem_${generateClientUuid()}`;
  const nowIso = new Date().toISOString();

  const allAccounts = await offlineDb.accounts.where('userId').equals(userId).toArray();
  const srcAcc = allAccounts.find((a) => a.id === payload.accountId);
  const destAcc = payload.destinationAccountId
    ? allAccounts.find((a) => a.id === payload.destinationAccountId)
    : null;

  const localTx = {
    ...payload,
    _id: clientId,
    id: clientId,
    userId,
    clientId,
    idempotencyKey,
    accountId: srcAcc ? { _id: srcAcc.id, name: srcAcc.name, type: srcAcc.type, color: srcAcc.color } : payload.accountId,
    destinationAccountId: destAcc
      ? { _id: destAcc.id, name: destAcc.name, type: destAcc.type, color: destAcc.color }
      : payload.destinationAccountId || null,
    date: payload.date || nowIso,
    syncVersion: 1,
    isDeleted: false,
    pendingSync: true,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  await offlineDb.transaction('rw', [offlineDb.transactions, offlineDb.accounts, offlineDb.syncQueue], async () => {
    await offlineDb.transactions.put(localTx);

    if (srcAcc) {
      const delta = payload.type === 'income' ? payload.amountPaise : -payload.amountPaise;
      await offlineDb.accounts.update(srcAcc.id, {
        currentBalancePaise: (srcAcc.currentBalancePaise || 0) + delta,
      });
    }
    if (payload.type === 'transfer' && destAcc) {
      await offlineDb.accounts.update(destAcc.id, {
        currentBalancePaise: (destAcc.currentBalancePaise || 0) + payload.amountPaise,
      });
    }

    await offlineDb.syncQueue.add({
      userId,
      entityType: 'transaction',
      action: 'create',
      entityId: clientId,
      clientId,
      idempotencyKey,
      payload: { ...payload, clientId, idempotencyKey },
      baseVersion: 0,
      status: 'pending',
      retryCount: 0,
      createdAt: nowIso,
    });
  });

  return localTx;
}

/**
 * Queues an offline edit to an existing transaction and updates local cached balance.
 */
export async function queueOfflineTransactionUpdate(userId, existingTx, updates) {
  const txId = existingTx._id || existingTx.id;
  const nowIso = new Date().toISOString();
  const nextAmount = updates.amountPaise ?? existingTx.amountPaise;
  const oldAmount = existingTx.amountPaise;
  const srcId = existingTx.accountId?._id || existingTx.accountId;

  const updatedTx = {
    ...existingTx,
    ...updates,
    id: txId,
    _id: txId,
    pendingSync: true,
    updatedAt: nowIso,
  };

  await offlineDb.transaction('rw', [offlineDb.transactions, offlineDb.accounts, offlineDb.syncQueue], async () => {
    await offlineDb.transactions.put(updatedTx);

    if (nextAmount !== oldAmount && srcId) {
      const acc = await offlineDb.accounts.get(srcId);
      if (acc) {
        const diff = nextAmount - oldAmount;
        const delta = existingTx.type === 'income' ? diff : existingTx.type === 'expense' ? -diff : -diff;
        await offlineDb.accounts.update(acc.id, {
          currentBalancePaise: (acc.currentBalancePaise || 0) + delta,
        });
      }
    }

    await offlineDb.syncQueue.add({
      userId,
      entityType: 'transaction',
      action: 'update',
      entityId: txId,
      clientId: existingTx.clientId || txId,
      idempotencyKey: `upd_${generateClientUuid()}`,
      payload: { ...updates, updatedAt: nowIso },
      baseVersion: existingTx.syncVersion || 1,
      status: 'pending',
      retryCount: 0,
      createdAt: nowIso,
    });
  });

  return updatedTx;
}

/**
 * Queues a new category created while offline.
 */
export async function queueOfflineCategoryCreate(userId, payload) {
  const clientId = payload.clientId || `cat_${generateClientUuid()}`;
  const nowIso = new Date().toISOString();
  const localCat = {
    ...payload,
    _id: clientId,
    id: clientId,
    userId,
    clientId,
    isDefault: false,
    isArchived: false,
    syncVersion: 1,
    pendingSync: true,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  await offlineDb.transaction('rw', [offlineDb.categories, offlineDb.syncQueue], async () => {
    await offlineDb.categories.put(localCat);
    await offlineDb.syncQueue.add({
      userId,
      entityType: 'category',
      action: 'create',
      entityId: clientId,
      clientId,
      idempotencyKey: `cat_${generateClientUuid()}`,
      payload: { ...payload, clientId },
      baseVersion: 0,
      status: 'pending',
      retryCount: 0,
      createdAt: nowIso,
    });
  });

  return localCat;
}

export async function getPendingQueueItems(userId) {
  return offlineDb.syncQueue.where('userId').equals(userId).sortBy('queueId');
}

export async function computeOfflineDashboard(userId, monthStr) {
  const [{ accounts, summary }, transactions, budgetSummary] = await Promise.all([
    getCachedAccounts(userId),
    getCachedTransactions(userId),
    getCachedBudgetSummary(userId, monthStr),
  ]);

  let monthlyIncomePaise = 0;
  let monthlyExpensesPaise = 0;
  const catMap = {};

  for (const tx of transactions) {
    const txMonth = new Date(tx.date).toISOString().slice(0, 7);
    if (txMonth !== monthStr) continue;
    if (tx.type === 'income') monthlyIncomePaise += tx.amountPaise;
    if (tx.type === 'expense') {
      monthlyExpensesPaise += tx.amountPaise;
      const cat = tx.categoryName || 'Other';
      catMap[cat] = (catMap[cat] || 0) + tx.amountPaise;
    }
  }

  const budgetLimit = budgetSummary?.effectiveLimitPaise ?? 200000;
  const remainingBudgetPaise = budgetLimit - monthlyExpensesPaise;
  const util = budgetLimit > 0 ? Math.round((monthlyExpensesPaise / budgetLimit) * 1000) / 10 : 0;

  return {
    month: monthStr,
    summary: {
      totalAccountBalancePaise: summary.spendingBalancePaise,
      investmentBalancePaise: summary.investmentBalancePaise,
      totalNetWorthPaise: summary.totalNetWorthPaise,
      monthlyIncomePaise,
      monthlyExpensesPaise,
      monthlySavingsPaise: monthlyIncomePaise - monthlyExpensesPaise,
      remainingBudgetPaise,
      budgetLimitPaise: budgetLimit,
      budgetUtilizationPercent: util,
    },
    accounts: accounts.filter((a) => !a.isArchived),
    recentTransactions: transactions.slice(0, 8),
    charts: {
      monthlyIncomeVsExpense: [],
      categoryExpenses: Object.entries(catMap).map(([category, totalPaise]) => ({ category, totalPaise })),
      dailySpendingTrend: [],
    },
    insights: { topCategory: null, momExpenseChangePercent: null, savingsRatePercent: null },
  };
}
