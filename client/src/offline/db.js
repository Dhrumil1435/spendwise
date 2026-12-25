import Dexie from 'dexie';

export const offlineDb = new Dexie('SpendWiseOfflineDB');

offlineDb.version(1).stores({
  accounts: 'id, userId, clientId, isArchived',
  categories: 'id, userId, clientId, name, isArchived',
  transactions: 'id, userId, clientId, idempotencyKey, accountId, date, type, isDeleted, pendingSync',
  budgets: 'id, userId, month',
  syncQueue: '++queueId, userId, entityType, action, entityId, clientId, idempotencyKey, status, createdAt',
  syncMeta: 'key',
});

export function generateClientUuid() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `sw_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export async function getOrCreateDeviceId() {
  const existing = await offlineDb.syncMeta.get('deviceId');
  if (existing?.value) return existing.value;
  const deviceId = `dev_${generateClientUuid()}`;
  await offlineDb.syncMeta.put({ key: 'deviceId', value: deviceId });
  return deviceId;
}
