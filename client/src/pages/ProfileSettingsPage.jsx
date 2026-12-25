import React, { useState } from 'react';
import { Shield, Trash2, CheckCircle2, Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { api, extractApiError } from '../services/api';
import { paiseToRupees, rupeesToPaise } from '../utils/currency';

export function ProfileSettingsPage() {
  const { user, updateProfile, deleteAccount, setIsLocked } = useAuth();
  const { preference, setPreference } = useTheme();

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
