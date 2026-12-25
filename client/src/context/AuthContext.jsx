import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, getStoredToken, setStoredToken } from '../services/api';
import { useTheme } from './ThemeContext';

const AuthContext = createContext(null);
const CACHED_USER_KEY = 'spendwise_cached_user';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const raw = localStorage.getItem(CACHED_USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);
  const [isLocked, setIsLocked] = useState(false);
  const { setPreference } = useTheme();

  const applyUser = useCallback(
    (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        localStorage.setItem(CACHED_USER_KEY, JSON.stringify(nextUser));
        if (nextUser.themePreference) {
          setPreference(nextUser.themePreference);
        }
      } else {
        localStorage.removeItem(CACHED_USER_KEY);
      }
    },
    [setPreference]
  );

  const refreshSession = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      applyUser(null);
      setLoading(false);
      return;
    }
    try {
      const res = await api.get('/auth/me');
      const me = res.data.data.user;
      applyUser(me);
      if (me.appLockEnabled && !sessionStorage.getItem('spendwise_pin_unlocked')) {
        setIsLocked(true);
      }
    } catch (err) {
      // Only clear session on explicit auth failure; preserve cached user when offline
      if (err?.response?.status === 401) {
        setStoredToken(null);
        applyUser(null);
      }
    } finally {
      setLoading(false);
    }
  }, [applyUser]);

  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  const register = async (payload) => {
    const res = await api.post('/auth/register', payload);
    setStoredToken(res.data.data.token);
    sessionStorage.setItem('spendwise_pin_unlocked', '1');
    applyUser(res.data.data.user);
    setIsLocked(false);
    return res.data.data.user;
  };

  const login = async (payload) => {
    const res = await api.post('/auth/login', payload);
    setStoredToken(res.data.data.token);
    sessionStorage.setItem('spendwise_pin_unlocked', '1');
    applyUser(res.data.data.user);
    setIsLocked(false);
    return res.data.data.user;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Ignore network errors during logout
    }
    setStoredToken(null);
    sessionStorage.removeItem('spendwise_pin_unlocked');
    applyUser(null);
    setIsLocked(false);
  };

  const updateProfile = async (payload) => {
    const res = await api.put('/auth/profile', payload);
    applyUser(res.data.data.user);
    return res.data.data.user;
  };

  const unlockWithPin = async (pin) => {
    await api.post('/auth/verify-pin', { pin });
    sessionStorage.setItem('spendwise_pin_unlocked', '1');
    setIsLocked(false);
  };

  const deleteAccount = async (password) => {
    await api.delete('/auth/account', { data: { password } });
    setStoredToken(null);
    sessionStorage.removeItem('spendwise_pin_unlocked');
    applyUser(null);
    setIsLocked(false);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isLocked,
        setIsLocked,
        register,
        login,
        logout,
        updateProfile,
        unlockWithPin,
        deleteAccount,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
