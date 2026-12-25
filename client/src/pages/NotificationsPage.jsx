import React, { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck, AlertTriangle, Info, CheckCircle2 } from 'lucide-react';
import { api } from '../services/api';

export function NotificationsPage() {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/notifications');
      setNotifications(res.data.data.notifications || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const markRead = async (id) => {
    await api.patch(`/notifications/${id}/read`);
    await load();
  };

  const markAll = async () => {
    await api.patch('/notifications/read-all');
    await load();
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Notifications</h1>
          <p className="text-sm text-ink-muted">Budget threshold alerts (75%, 90%, 100%) and sync updates.</p>
        </div>
        {notifications.some((n) => !n.isRead) && (
          <button type="button" onClick={markAll} className="sw-btn-secondary text-xs">
            <CheckCheck className="h-3.5 w-3.5" />
            Mark all read
          </button>
        )}
      </div>

      {loading ? (
        <div className="sw-card h-32 animate-pulse bg-surface-elevated" />
      ) : notifications.length === 0 ? (
        <div className="sw-card text-center py-12 space-y-2">
          <Bell className="h-8 w-8 text-ink-muted mx-auto" />
          <p className="text-sm text-ink-muted">No notifications yet.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {notifications.map((n) => {
            const Icon = n.severity === 'critical' || n.severity === 'warning' ? AlertTriangle : n.severity === 'success' ? CheckCircle2 : Info;
            return (
              <div
                key={n._id}
                className={`sw-card flex items-start justify-between gap-4 ${
                  n.isRead ? 'opacity-70' : 'border-brand-primary/40'
                }`}
              >
                <div className="flex items-start gap-3">
                  <Icon
                    className={`h-5 w-5 mt-0.5 shrink-0 ${
                      n.severity === 'critical'
                        ? 'text-rose-500'
                        : n.severity === 'warning'
                        ? 'text-amber-500'
                        : 'text-brand-primary'
                    }`}
                  />
                  <div>
                    <p className="text-sm font-bold">{n.title}</p>
                    <p className="text-xs text-ink-muted mt-0.5">{n.message}</p>
                    <p className="text-[11px] text-ink-muted mt-1">
                      {new Date(n.createdAt).toLocaleString('en-IN')}
                    </p>
                  </div>
                </div>
                {!n.isRead && (
                  <button type="button" onClick={() => markRead(n._id)} className="sw-btn-ghost text-xs shrink-0">
                    Mark read
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
