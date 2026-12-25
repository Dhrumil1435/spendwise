import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  api,
  getStoredToken,
  getStoredUserJson,
  setStoredToken,
  setStoredUserJson,
} from '../services/api';
import { useTheme } from '../theme/ThemeContext';
import type { User } from '../types/finance';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  register: (payload: { name: string; email: string; password: string }) => Promise<User>;
  login: (payload: { email: string; password: string }) => Promise<User>;
  logout: () => Promise<void>;
  updateProfile: (payload: Partial<User>) => Promise<User>;
  refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const { setPreference } = useTheme();

  const applyUser = useCallback(
    async (nextUser: User | null) => {
      setUser(nextUser);
      if (nextUser) {
        await setStoredUserJson(JSON.stringify(nextUser));
        if (nextUser.themePreference) {
          setPreference(nextUser.themePreference);
        }
      } else {
        await setStoredUserJson(null);
      }
    },
    [setPreference]
  );

  const refreshSession = useCallback(async () => {
    try {
      const [token, cachedRaw] = await Promise.all([getStoredToken(), getStoredUserJson()]);
      if (!token) {
        await applyUser(null);
        setLoading(false);
        return;
      }

      if (cachedRaw) {
        try {
          const parsed = JSON.parse(cachedRaw) as User;
          setUser(parsed);
          if (parsed.themePreference) setPreference(parsed.themePreference);
        } catch {
          // Ignore malformed cache
        }
      }

      const res = await api.get('/auth/me');
      await applyUser(res.data.data.user);
    } catch (err) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 401) {
        await setStoredToken(null);
        await applyUser(null);
      }
    } finally {
      setLoading(false);
    }
  }, [applyUser, setPreference]);

  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  const register = async (payload: { name: string; email: string; password: string }) => {
    const res = await api.post('/auth/register', payload);
    await setStoredToken(res.data.data.token);
    await applyUser(res.data.data.user);
    return res.data.data.user as User;
  };

  const login = async (payload: { email: string; password: string }) => {
    const res = await api.post('/auth/login', payload);
    await setStoredToken(res.data.data.token);
    await applyUser(res.data.data.user);
    return res.data.data.user as User;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Allow logout offline
    }
    await setStoredToken(null);
    await applyUser(null);
  };

  const updateProfile = async (payload: Partial<User>) => {
    const res = await api.put('/auth/profile', payload);
    await applyUser(res.data.data.user);
    return res.data.data.user as User;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        register,
        login,
        logout,
        updateProfile,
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
