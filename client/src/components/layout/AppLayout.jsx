import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Wallet,
  ArrowLeftRight,
  PieChart,
  Tags,
  Settings,
  Sun,
  Moon,
  LogOut,
  Bell,
  Menu,
  X,
  RefreshCw,
  WifiOff,
  CheckCircle2,
  Clock,
  AlertCircle,
} from 'lucide-react';
import { BrandLogo } from '../common/BrandLogo';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useSync } from '../../context/SyncContext';
import { AppLockOverlay } from '../auth/AppLockOverlay';
import { api } from '../../services/api';

const navItems = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/accounts', label: 'Accounts', icon: Wallet },
  { to: '/transactions', label: 'Transactions', icon: ArrowLeftRight },
  { to: '/budgets', label: 'Budgets & Categories', icon: Tags },
  { to: '/analytics', label: 'Analytics', icon: PieChart },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function AppLayout() {
  const { user, logout, updateProfile } = useAuth();
  const { effectiveTheme, toggleTheme } = useTheme();
  const { syncStatus, pendingCount, syncNow } = useSync();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    let mounted = true;
    api
      .get('/notifications')
      .then((res) => {
        if (mounted) setUnreadCount(res.data.data.unreadCount || 0);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const handleToggleTheme = async () => {
    const nextTheme = effectiveTheme === 'dark' ? 'light' : 'dark';
    toggleTheme();
    if (user && navigator.onLine) {
      try {
        await updateProfile({ themePreference: nextTheme });
      } catch {
        // Theme already persisted locally
      }
    }
  };

  const handleLogout = async () => {
    setMobileMenuOpen(false);
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-surface-bg text-ink-primary flex">
      <AppLockOverlay />

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-surface-border bg-surface-card">
        <div className="h-16 flex items-center px-5 border-b border-surface-border">
          <BrandLogo size="sm" />
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Desktop navigation">
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? 'bg-brand-primary-soft text-brand-primary font-semibold'
                    : 'text-ink-muted hover:bg-surface-elevated hover:text-ink-primary'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="p-4 border-t border-surface-border space-y-3">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-full bg-brand-primary/15 text-brand-primary font-bold flex items-center justify-center text-sm">
              {user?.name?.charAt(0)?.toUpperCase() || 'U'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold truncate">{user?.name}</p>
              <p className="text-xs text-ink-muted truncate">{user?.email}</p>
            </div>
          </div>
          <button onClick={handleLogout} className="sw-btn-secondary w-full py-2 text-xs">
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative z-10 w-72 max-w-[82vw] bg-surface-card border-r border-surface-border p-5 flex flex-col justify-between h-full">
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <BrandLogo size="sm" />
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="sw-btn-ghost p-1.5"
                  aria-label="Close menu"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <nav className="space-y-1">
                {navItems.map(({ to, label, icon: Icon, end }) => (
                  <NavLink
                    key={to}
                    to={to}
                    end={end}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                        isActive
                          ? 'bg-brand-primary-soft text-brand-primary font-semibold'
                          : 'text-ink-muted hover:bg-surface-elevated hover:text-ink-primary'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{label}</span>
                  </NavLink>
                ))}
              </nav>
            </div>
            <div className="pt-4 border-t border-surface-border space-y-3">
              <div>
                <p className="text-sm font-semibold truncate">{user?.name}</p>
                <p className="text-xs text-ink-muted truncate">{user?.email}</p>
              </div>
              <button onClick={handleLogout} className="sw-btn-secondary w-full py-2 text-xs">
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0 pb-20 lg:pb-0">
        <header className="sticky top-0 z-30 h-16 border-b border-surface-border bg-surface-card/85 backdrop-blur-md px-4 lg:px-8 flex items-center justify-between">
          <div className="flex items-center gap-2 lg:hidden">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="sw-btn-ghost p-2"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <BrandLogo size="sm" showTagline={false} />
          </div>
          <div className="hidden lg:flex items-center gap-2.5">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            <p className="text-xs font-semibold text-ink-muted">
              Welcome back, <span className="text-ink-primary">{user?.name?.split(' ')[0] || 'there'}</span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={syncNow}
              title="Click to sync now"
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold border transition ${
                syncStatus === 'offline'
                  ? 'border-slate-400/40 bg-slate-500/10 text-ink-muted'
                  : syncStatus === 'failed'
                  ? 'border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-400'
                  : syncStatus === 'pending' || syncStatus === 'syncing'
                  ? 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                  : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              }`}
            >
              {syncStatus === 'offline' ? (
                <WifiOff className="h-3.5 w-3.5" />
              ) : syncStatus === 'failed' ? (
                <AlertCircle className="h-3.5 w-3.5" />
              ) : syncStatus === 'syncing' ? (
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
              ) : syncStatus === 'pending' ? (
                <Clock className="h-3.5 w-3.5" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5" />
              )}
              <span>
                {syncStatus === 'offline'
                  ? pendingCount > 0
                    ? `Offline (${pendingCount} pending)`
                    : 'Offline'
                  : syncStatus === 'failed'
                  ? `Sync failed (${pendingCount})`
                  : syncStatus === 'syncing'
                  ? 'Syncing...'
                  : syncStatus === 'pending'
                  ? `Pending (${pendingCount})`
                  : 'Synced'}
              </span>
            </button>
            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label="Toggle theme"
              className="sw-btn-ghost rounded-xl p-2"
            >
              {effectiveTheme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <NavLink to="/notifications" aria-label="Notifications" className="sw-btn-ghost rounded-xl p-2 relative">
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 h-4 min-w-[16px] rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white flex items-center justify-center">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </NavLink>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-surface-border bg-surface-card/95 backdrop-blur-md flex justify-around py-2 px-1"
      >
        {navItems.slice(0, 5).map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex flex-col items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-medium ${
                isActive ? 'text-brand-primary' : 'text-ink-muted'
              }`
            }
          >
            <Icon className="h-4 w-4" />
            <span className="truncate max-w-[60px]">{label.split(' ')[0]}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
