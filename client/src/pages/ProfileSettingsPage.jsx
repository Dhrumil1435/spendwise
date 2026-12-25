import React, { useEffect, useState } from 'react';
import { Shield, Trash2, CheckCircle2, Lock, Cloud, Download, Upload, RefreshCw, AlertTriangle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useSync } from '../context/SyncContext';
import { api, extractApiError } from '../services/api';
import { paiseToRupees, rupeesToPaise } from '../utils/currency';

export function ProfileSettingsPage() {
  const { user, updateProfile, deleteAccount, setIsLocked } = useAuth();
  const { preference, setPreference } = useTheme();
  const { syncStatus, pendingCount, lastSyncAt, conflicts, resolveConflict, syncNow } = useSync();

  const [devices, setDevices] = useState([]);
  const [backupMsg, setBackupMsg] = useState('');
  const [backupErr, setBackupErr] = useState('');

  useEffect(() => {
    api
      .get('/sync/devices')
      .then((res) => setDevices(res.data.data.devices || []))
      .catch(() => {});
  }, [lastSyncAt]);

  const handleDownloadBackup = async () => {
    setBackupErr('');
    try {
      const res = await api.get('/sync/backup');
      const blob = new Blob([JSON.stringify(res.data.data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `spendwise-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setBackupMsg('JSON backup downloaded.');
    } catch (err) {
      setBackupErr(extractApiError(err));
    }
  };

  const handleRestoreBackup = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBackupMsg('');
    setBackupErr('');
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = await api.post('/sync/restore', parsed);
      const d = res.data.data;
      setBackupMsg(
        `Restored ${d.restoredAccounts} accounts, ${d.restoredCategories} categories, ${d.restoredTransactions} transactions, ${d.restoredBudgets} budgets.`
      );
      await syncNow();
    } catch (err) {
      setBackupErr(extractApiError(err, 'Invalid backup file'));
    }
  };

  const [name, setName] = useState(user?.name || '');
  const [currency, setCurrency] = useState(user?.currency || 'INR');
  const [budgetRupees, setBudgetRupees] = useState(
    String(paiseToRupees(user?.defaultMonthlyBudgetPaise ?? 200000))
  );
  const [notifPrefs, setNotifPrefs] = useState(
    user?.notificationPreferences || {
      budgetAlerts: true,
      syncStatusAlerts: true,
      recurringReminders: true,
    }
  );
  const [profileMsg, setProfileMsg] = useState('');
  const [profileErr, setProfileErr] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwMsg, setPwMsg] = useState('');
  const [pwErr, setPwErr] = useState('');

  const [pinInput, setPinInput] = useState('');
  const [pinMsg, setPinMsg] = useState('');

  const [deletePw, setDeletePw] = useState('');
  const [deleteErr, setDeleteErr] = useState('');
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setProfileMsg('');
    setProfileErr('');
    try {
      await updateProfile({
        name,
        currency,
        themePreference: preference,
        defaultMonthlyBudgetPaise: rupeesToPaise(budgetRupees),
        notificationPreferences: notifPrefs,
      });
      setProfileMsg('Profile preferences saved.');
    } catch (err) {
      setProfileErr(extractApiError(err));
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setPwMsg('');
    setPwErr('');
    try {
      const res = await api.put('/auth/change-password', { currentPassword, newPassword });
      setPwMsg(res.data.data.message);
      setCurrentPassword('');
      setNewPassword('');
    } catch (err) {
      setPwErr(extractApiError(err));
    }
  };

  const handlePinSave = async (e) => {
    e.preventDefault();
    setPinMsg('');
    try {
      await updateProfile({ appLockPin: pinInput, appLockEnabled: true });
      setPinInput('');
      setPinMsg('Application PIN lock enabled.');
    } catch (err) {
      setPinMsg(extractApiError(err));
    }
  };

  const handleDisablePin = async () => {
    await updateProfile({ appLockEnabled: false });
    setPinMsg('Application PIN lock disabled.');
  };

  const handleDeleteAccount = async (e) => {
    e.preventDefault();
    setDeleteErr('');
    try {
      await deleteAccount(deletePw);
    } catch (err) {
      setDeleteErr(extractApiError(err));
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold">Profile & Security Settings</h1>
        <p className="text-sm text-ink-muted">Manage your personal workspace, theme, security PIN, and password.</p>
      </div>

      {/* Profile Preferences */}
      <form onSubmit={handleProfileSave} className="sw-card space-y-4">
        <h2 className="text-base font-bold">Profile & Preferences</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="sw-label" htmlFor="prof-name">Full Name</label>
            <input id="prof-name" className="sw-input" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div>
            <label className="sw-label" htmlFor="prof-email">Email</label>
            <input id="prof-email" className="sw-input opacity-75" value={user?.email || ''} disabled />
          </div>
          <div>
            <label className="sw-label" htmlFor="prof-currency">Currency</label>
            <select id="prof-currency" className="sw-input" value={currency} onChange={(e) => setCurrency(e.target.value)}>
              <option value="INR">INR (₹)</option>
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
            </select>
          </div>
          <div>
            <label className="sw-label" htmlFor="prof-budget">Default Monthly Budget (₹)</label>
            <input
              id="prof-budget"
              type="number"
              min="0"
              step="1"
              className="sw-input tabular-money"
              value={budgetRupees}
              onChange={(e) => setBudgetRupees(e.target.value)}
            />
          </div>
        </div>

        <div>
          <label className="sw-label">Theme Preference</label>
          <div className="flex gap-2">
            {['light', 'dark', 'system'].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setPreference(t)}
                className={`rounded-xl px-4 py-2 text-xs font-semibold capitalize border transition ${
                  preference === t
                    ? 'border-brand-primary bg-brand-primary-soft text-brand-primary'
                    : 'border-surface-border text-ink-muted hover:text-ink-primary'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <p className="sw-label">Notification Preferences</p>
          {[
            ['budgetAlerts', 'Budget threshold alerts (75%, 90%, 100%)'],
            ['syncStatusAlerts', 'Offline sync status notifications'],
            ['recurringReminders', 'Recurring transaction reminders'],
          ].map(([key, label]) => (
            <label key={key} className="flex items-center gap-2.5 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(notifPrefs[key])}
                onChange={(e) => setNotifPrefs((p) => ({ ...p, [key]: e.target.checked }))}
                className="h-4 w-4 rounded accent-emerald-600"
              />
              <span>{label}</span>
            </label>
          ))}
        </div>

        {profileMsg && <p className="text-xs font-medium text-emerald-600 flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5" />{profileMsg}</p>}
        {profileErr && <p className="text-xs font-medium text-rose-500">{profileErr}</p>}

        <button type="submit" className="sw-btn-primary">Save Preferences</button>
      </form>

      {/* App Lock PIN */}
      <div className="sw-card space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-brand-primary" />
            <h2 className="text-base font-bold">Application Lock (PIN)</h2>
          </div>
          {user?.appLockEnabled && (
            <button type="button" onClick={() => setIsLocked(true)} className="sw-btn-secondary text-xs py-1.5">
              Lock Now
            </button>
          )}
        </div>
        <form onSubmit={handlePinSave} className="flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[180px]">
            <label className="sw-label" htmlFor="app-pin">Set 4–6 Digit PIN</label>
            <input
              id="app-pin"
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
              placeholder="e.g. 4829"
              className="sw-input font-mono"
            />
          </div>
          <button type="submit" disabled={pinInput.length < 4} className="sw-btn-primary">
            {user?.appLockEnabled ? 'Update PIN' : 'Enable PIN Lock'}
          </button>
          {user?.appLockEnabled && (
            <button type="button" onClick={handleDisablePin} className="sw-btn-secondary">
              Disable Lock
            </button>
          )}
        </form>
        {pinMsg && <p className="text-xs font-medium text-brand-primary">{pinMsg}</p>}
      </div>

      {/* Change Password */}
      <form onSubmit={handlePasswordChange} className="sw-card space-y-4">
        <div className="flex items-center gap-2">
          <Shield className="h-4 w-4 text-brand-primary" />
          <h2 className="text-base font-bold">Change Password</h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="sw-label" htmlFor="cur-pw">Current Password</label>
            <input id="cur-pw" type="password" className="sw-input" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required />
          </div>
          <div>
            <label className="sw-label" htmlFor="new-pw">New Password</label>
            <input id="new-pw" type="password" className="sw-input" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required />
          </div>
        </div>
        {pwMsg && <p className="text-xs font-medium text-emerald-600">{pwMsg}</p>}
        {pwErr && <p className="text-xs font-medium text-rose-500">{pwErr}</p>}
        <button type="submit" className="sw-btn-secondary">Update Password</button>
      </form>

      {/* Cloud Sync, Devices & Backup/Restore */}
      <div className="sw-card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Cloud className="h-4 w-4 text-brand-primary" />
            <h2 className="text-base font-bold">Cloud Sync & Backup</h2>
          </div>
          <button type="button" onClick={syncNow} className="sw-btn-secondary text-xs py-1.5">
            <RefreshCw className="h-3.5 w-3.5" />
            Sync Now ({syncStatus}{pendingCount > 0 ? ` · ${pendingCount}` : ''})
          </button>
        </div>

        <p className="text-xs text-ink-muted">
          Last synced: {lastSyncAt ? new Date(lastSyncAt).toLocaleString('en-IN') : 'Not yet synced in this browser'}
        </p>

        {conflicts.length > 0 && (
          <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-700 dark:text-amber-300">
              <AlertTriangle className="h-4 w-4" />
              <span>Sync Conflicts Detected ({conflicts.length})</span>
            </div>
            {conflicts.map((c) => (
              <div key={c.queueId} className="rounded-lg bg-surface-card p-3 text-xs space-y-2 border border-surface-border">
                <p className="font-semibold">{c.message}</p>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => resolveConflict(c, 'keep_server')} className="sw-btn-secondary text-xs py-1">
                    Keep Cloud Version
                  </button>
                  <button type="button" onClick={() => resolveConflict(c, 'force_client')} className="sw-btn-primary text-xs py-1">
                    Overwrite with My Edit
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={handleDownloadBackup} className="sw-btn-secondary text-xs">
            <Download className="h-3.5 w-3.5" />
            Download JSON Backup
          </button>
          <label className="sw-btn-secondary text-xs cursor-pointer">
            <Upload className="h-3.5 w-3.5" />
            Restore from Backup
            <input type="file" accept="application/json" onChange={handleRestoreBackup} className="hidden" />
          </label>
        </div>
        {backupMsg && <p className="text-xs font-medium text-emerald-600">{backupMsg}</p>}
        {backupErr && <p className="text-xs font-medium text-rose-500">{backupErr}</p>}

        {devices.length > 0 && (
          <div className="pt-2 border-t border-surface-border space-y-2">
            <p className="sw-label mb-0">Synced Devices ({devices.length})</p>
            <div className="space-y-1.5">
              {devices.map((d) => (
                <div key={d._id} className="flex justify-between text-xs text-ink-muted">
                  <span className="truncate max-w-[240px]">{d.deviceName}</span>
                  <span>{new Date(d.lastSyncAt).toLocaleString('en-IN')}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Danger Zone */}
      <div className="sw-card border-rose-500/30 space-y-3">
        <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400">
          <Trash2 className="h-4 w-4" />
          <h2 className="text-base font-bold">Delete Account</h2>
        </div>
        <p className="text-xs text-ink-muted">
          Permanently delete your SpendWise account and all financial records. This action cannot be undone.
        </p>
        {!confirmDeleteOpen ? (
          <button type="button" onClick={() => setConfirmDeleteOpen(true)} className="rounded-xl border border-rose-500/40 px-4 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-500/10">
            Delete My Account
          </button>
        ) : (
          <form onSubmit={handleDeleteAccount} className="space-y-3 pt-2">
            <input
              type="password"
              value={deletePw}
              onChange={(e) => setDeletePw(e.target.value)}
              placeholder="Confirm your password to delete"
              className="sw-input"
              required
            />
            {deleteErr && <p className="text-xs text-rose-500">{deleteErr}</p>}
            <div className="flex gap-2">
              <button type="submit" className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700">
                Permanently Delete
              </button>
              <button type="button" onClick={() => setConfirmDeleteOpen(false)} className="sw-btn-secondary text-xs">
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
