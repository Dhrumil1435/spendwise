import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { useQueryClient } from '@tanstack/react-query';
import { api, extractApiError } from '../services/api';
import { useAuth } from './AuthContext';
import {
  cacheAccounts,
  cacheCategories,
  cacheNotifications,
  cacheTransactions,
  deleteSyncQueueItem,
  getLastSyncAt,
  getOrCreateDeviceId,
  getPendingQueueItems,
  markSyncQueueItemFailed,
  setLastSyncAt,
} from '../offline/offlineStore';
import type { SyncConflict } from '../types/finance';

export type SyncStatus = 'synced' | 'pending' | 'syncing' | 'offline' | 'failed';

interface SyncContextValue {
  isOnline: boolean;
  pendingCount: number;
  syncStatus: SyncStatus;
  lastSyncAt: string | null;
  syncError: string;
  conflicts: SyncConflict[];
  syncNow: () => Promise<{ synced: number; conflicts?: number }>;
  resolveConflict: (conflict: SyncConflict, strategy: 'keep_server' | 'force_client') => Promise<void>;
  refreshPendingCount: () => Promise<number>;
}

const SyncContext = createContext<SyncContextValue | null>(null);

export function SyncProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [isOnline, setIsOnline] = useState(true);
  const [pendingCount, setPendingCount] = useState(0);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('synced');
  const [lastSyncAt, setLastSyncState] = useState<string | null>(null);
  const [syncError, setSyncError] = useState('');
  const [conflicts, setConflicts] = useState<SyncConflict[]>([]);

  const onlineRef = useRef(true);
  const syncingRef = useRef(false);

  const refreshPendingCount = useCallback(async () => {
    if (!user?.id) {
      setPendingCount(0);
      return 0;
    }
    const items = await getPendingQueueItems(user.id);
    setPendingCount(items.length);
    if (!onlineRef.current) {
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
    if (!onlineRef.current) {
      setSyncStatus('offline');
      return { synced: 0 };
    }
    if (syncingRef.current) return { synced: 0 };

    syncingRef.current = true;
    setSyncStatus('syncing');
    setSyncError('');

    try {
      const queueItems = await getPendingQueueItems(user.id);
      const deviceId = await getOrCreateDeviceId();
      const deviceName = `SpendWise Mobile (${Platform.OS})`;
      let syncedCount = 0;
      const newConflicts: SyncConflict[] = [];

      if (queueItems.length > 0) {
        const pushRes = await api.post('/sync/push', {
          deviceId,
          deviceName,
          platform: Platform.OS,
          mutations: queueItems,
        });

        const results = (pushRes.data.data.results || []) as Array<{
          queueId: number;
          status: string;
          message?: string;
          serverId?: string;
          entityType?: 'transaction' | 'category' | 'account';
          serverRecord?: SyncConflict['serverRecord'];
          clientRecord?: Record<string, unknown>;
        }>;

        for (const r of results) {
          if (r.status === 'applied' || r.status === 'deduplicated') {
            await deleteSyncQueueItem(Number(r.queueId));
            syncedCount += 1;
          } else if (r.status === 'conflict' && r.serverId && r.serverRecord) {
            newConflicts.push({
              queueId: r.queueId,
              entityType: r.entityType || 'transaction',
              serverId: r.serverId,
              message: r.message || 'Server record is newer',
              serverRecord: r.serverRecord,
              clientRecord: r.clientRecord || {},
            });
            await markSyncQueueItemFailed(Number(r.queueId), r.message || 'Conflict detected');
          } else {
            await markSyncQueueItemFailed(Number(r.queueId), r.message || 'Sync failed');
          }
        }
      }

      if (newConflicts.length > 0) {
        setConflicts((prev) => [...newConflicts, ...prev].slice(0, 20));
      }

      // Pull fresh cloud state so SQLite matches MongoDB across web & mobile
      const pullRes = await api.get(
        `/sync/pull?deviceId=${encodeURIComponent(deviceId)}&deviceName=${encodeURIComponent(deviceName)}&platform=${Platform.OS}`
      );
      const pullData = pullRes.data.data;

      await Promise.all([
        cacheAccounts(user.id, pullData.accounts || []),
        cacheCategories(user.id, pullData.categories || []),
        cacheTransactions(user.id, (pullData.transactions || []).filter((t: { isDeleted?: boolean }) => !t.isDeleted)),
        cacheNotifications(user.id, pullData.notifications || []),
      ]);

      const now = new Date().toISOString();
      await setLastSyncAt(user.id, now);
      setLastSyncState(now);

      const remaining = await refreshPendingCount();
      if (remaining === 0 && newConflicts.length === 0) {
        setSyncStatus('synced');
      } else {
        setSyncStatus('failed');
      }

      await queryClient.invalidateQueries();
      return { synced: syncedCount, conflicts: newConflicts.length };
    } catch (err) {
      setSyncError(extractApiError(err, 'Synchronization failed'));
      setSyncStatus(onlineRef.current ? 'failed' : 'offline');
      return { synced: 0 };
    } finally {
      syncingRef.current = false;
    }
  }, [user?.id, refreshPendingCount, queryClient]);

  const resolveConflict = useCallback(
    async (conflict: SyncConflict, strategy: 'keep_server' | 'force_client') => {
      if (!user?.id) return;
      const deviceId = await getOrCreateDeviceId();
      if (strategy === 'keep_server') {
        await deleteSyncQueueItem(Number(conflict.queueId));
      } else {
        await api.post('/sync/push', {
          deviceId,
          platform: Platform.OS,
          mutations: [
            {
              queueId: conflict.queueId,
              entityType: conflict.entityType,
              action: 'update',
              entityId: conflict.serverId,
              forceOverwrite: true,
              payload: conflict.clientRecord,
            },
          ],
        });
        await deleteSyncQueueItem(Number(conflict.queueId));
      }
      setConflicts((prev) => prev.filter((c) => c.queueId !== conflict.queueId));
      await syncNow();
    },
    [user?.id, syncNow]
  );

  useEffect(() => {
    if (!user?.id) return;
    getLastSyncAt(user.id).then(setLastSyncState);
    refreshPendingCount();
  }, [user?.id, refreshPendingCount]);

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      const connected = Boolean(state.isConnected && state.isInternetReachable !== false);
      const wasOffline = !onlineRef.current;
      onlineRef.current = connected;
      setIsOnline(connected);

      if (!connected) {
        setSyncStatus('offline');
      } else if (wasOffline || user?.id) {
        syncNow();
      }
    });

    return () => unsubscribe();
  }, [syncNow, user?.id]);

  return (
    <SyncContext.Provider
      value={{
        isOnline,
        pendingCount,
        syncStatus,
        lastSyncAt,
        syncError,
        conflicts,
        syncNow,
        resolveConflict,
        refreshPendingCount,
      }}
    >
      {children}
    </SyncContext.Provider>
  );
}

export function useSync() {
  const ctx = useContext(SyncContext);
  if (!ctx) throw new Error('useSync must be used within SyncProvider');
  return ctx;
}
