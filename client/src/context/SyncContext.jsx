import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api, extractApiError } from '../services/api';
import { useAuth } from './AuthContext';
import { getOrCreateDeviceId, offlineDb } from '../offline/db';
import {
  cacheAccounts,
  cacheCategories,
  cacheTransactions,
  getPendingQueueItems,
} from '../offline/offlineStore';

const SyncContext = createContext(null);

export function SyncProvider({ children }) {
  const { user } = useAuth();
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [pendingCount, setPendingCount] = useState(0);
  const [syncStatus, setSyncStatus] = useState(() => (navigator.onLine ? 'synced' : 'offline')); // synced | pending | syncing | offline | failed
  const [lastSyncAt, setLastSyncAt] = useState(() => localStorage.getItem('spendwise_last_sync') || null);
  const [syncError, setSyncError] = useState('');
  const [conflicts, setConflicts] = useState([]);
  const syncingRef = useRef(false);

  const refreshPendingCount = useCallback(async () => {
    if (!user?.id) {
      setPendingCount(0);
      return 0;
    }
    const items = await getPendingQueueItems(user.id);
    setPendingCount(items.length);
    if (!navigator.onLine) {
      setSyncStatus('offline');
    } else if (items.some((i) => i.status === 'failed')) {
      setSyncStatus('failed');
    } else if (items.length > 0) {
      setSyncStatus('pending');
    } else {
      setSyncStatus('synced');
    }
    return items.length;
  }, [user?.id]);

  const syncNow = useCallback(async () => {
    if (!user?.id) return { synced: 0 };
    if (!navigator.onLine) {
      setSyncStatus('offline');
      return { synced: 0, offline: true };
    }
    if (syncingRef.current) return { synced: 0 };

    syncingRef.current = true;
    setSyncStatus('syncing');
    setSyncError('');

    try {
      const queueItems = await getPendingQueueItems(user.id);
      const deviceId = await getOrCreateDeviceId();

      // Try batch cloud sync endpoint if available (Milestone 9), else process item-by-item
      let syncedCount = 0;
      const detectedConflicts = [];

      if (queueItems.length > 0) {
        try {
          const pushRes = await api.post('/sync/push', {
            deviceId,
            deviceName: navigator.userAgent.slice(0, 60),
            mutations: queueItems,
          });
          const results = pushRes.data.data.results || [];
          for (const r of results) {
            if (r.status === 'applied' || r.status === 'deduplicated') {
              await offlineDb.syncQueue.delete(r.queueId);
              syncedCount += 1;
            } else if (r.status === 'conflict') {
              detectedConflicts.push(r);
              await offlineDb.syncQueue.update(r.queueId, {
                status: 'failed',
                lastError: r.message || 'Conflict detected',
              });
            } else {
              await offlineDb.syncQueue.update(r.queueId, {
                status: 'failed',
                retryCount: (r.retryCount || 0) + 1,
                lastError: r.message || 'Sync error',
              });
            }
          }
        } catch (batchErr) {
          // Fallback to direct REST replay if /api/sync/push is not mounted or fails with 404
          if (batchErr?.response?.status === 404) {
            for (const item of queueItems) {
              try {
                if (item.entityType === 'category' && item.action === 'create') {
                  await api.post('/categories', item.payload);
                } else if (item.entityType === 'transaction' && item.action === 'create') {
                  await api.post('/transactions', item.payload);
                } else if (item.entityType === 'transaction' && item.action === 'update') {
                  await api.put(`/transactions/${item.entityId}`, item.payload);
                }
                await offlineDb.syncQueue.delete(item.queueId);
                syncedCount += 1;
              } catch (itemErr) {
                await offlineDb.syncQueue.update(item.queueId, {
                  status: 'failed',
                  retryCount: (item.retryCount || 0) + 1,
                  lastError: extractApiError(itemErr),
                });
              }
            }
          } else {
            throw batchErr;
          }
        }
      }

      if (detectedConflicts.length > 0) {
        setConflicts((prev) => [...detectedConflicts, ...prev].slice(0, 20));
      }

      // Pull fresh cloud records via /api/sync/pull to restore / refresh local IndexedDB cache
      try {
        const pullRes = await api.get(`/sync/pull?deviceId=${encodeURIComponent(deviceId)}&deviceName=${encodeURIComponent(navigator.userAgent.slice(0, 60))}`);
        const pullData = pullRes.data.data;
        await Promise.all([
          cacheAccounts(user.id, pullData.accounts || []),
          cacheCategories(user.id, pullData.categories || []),
          cacheTransactions(user.id, (pullData.transactions || []).filter((t) => !t.isDeleted)),
        ]);
      } catch {
        const [accRes, catRes, txRes] = await Promise.allSettled([
          api.get('/accounts?includeArchived=true'),
          api.get('/categories?includeArchived=true'),
          api.get('/transactions?limit=200'),
        ]);
        if (accRes.status === 'fulfilled') await cacheAccounts(user.id, accRes.value.data.data.accounts);
        if (catRes.status === 'fulfilled') await cacheCategories(user.id, catRes.value.data.data.categories);
        if (txRes.status === 'fulfilled') await cacheTransactions(user.id, txRes.value.data.data.transactions);
      }

      const now = new Date().toISOString();
      setLastSyncAt(now);
      localStorage.setItem('spendwise_last_sync', now);

      const remaining = await refreshPendingCount();
      if (remaining === 0 && detectedConflicts.length === 0) {
        setSyncStatus('synced');
      } else {
        setSyncStatus('failed');
      }

      return { synced: syncedCount, conflicts: detectedConflicts.length };
    } catch (err) {
      setSyncError(extractApiError(err, 'Synchronization failed'));
      setSyncStatus('failed');
      return { synced: 0, error: true };
    } finally {
      syncingRef.current = false;
    }
  }, [user?.id, refreshPendingCount]);

  const resolveConflict = useCallback(
    async (conflict, strategy) => {
      if (!user?.id) return;
      const deviceId = await getOrCreateDeviceId();
      if (strategy === 'keep_server') {
        await offlineDb.syncQueue.delete(conflict.queueId);
      } else if (strategy === 'force_client') {
        await api.post('/sync/push', {
          deviceId,
          mutations: [
            {
              queueId: conflict.queueId,
              entityType: conflict.entityType || 'transaction',
              action: 'update',
              entityId: conflict.serverId,
              forceOverwrite: true,
              payload: conflict.clientRecord,
            },
          ],
        });
        await offlineDb.syncQueue.delete(conflict.queueId);
      }
      setConflicts((prev) => prev.filter((c) => c.queueId !== conflict.queueId));
      await syncNow();
    },
    [user?.id, syncNow]
  );

  useEffect(() => {
    refreshPendingCount();
    if (user?.id && navigator.onLine) {
      syncNow();
    }
  }, [refreshPendingCount, syncNow, user?.id]);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      syncNow();
    };
    const handleOffline = () => {
      setIsOnline(false);
      setSyncStatus('offline');
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [syncNow]);

  return (
    <SyncContext.Provider
      value={{
        isOnline,
        pendingCount,
        syncStatus,
        lastSyncAt,
        syncError,
        conflicts,
        setConflicts,
        resolveConflict,
        syncNow,
        refreshPendingCount,
      }}
    >
      {children}
    </SyncContext.Provider>
  );
}

export function useSync() {
  const ctx = useContext(SyncContext);
  if (!ctx) {
    return {
      isOnline: true,
      pendingCount: 0,
      syncStatus: 'synced',
      lastSyncAt: null,
      syncError: '',
      conflicts: [],
      setConflicts: () => {},
      syncNow: async () => ({ synced: 0 }),
      refreshPendingCount: async () => 0,
    };
  }
  return ctx;
}
