import React, { createContext, useContext, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import { BRAND_COLORS } from '@spendwise/finance-core';
import type { ThemePreference } from '../types/finance';

export interface ThemePalette {
  mode: 'light' | 'dark';
  primary: string;
  primarySoft: string;
  accent: string;
  accentSoft: string;
  income: string;
  expense: string;
  transfer: string;
  warning: string;
  bg: string;
  surface: string;
  elevated: string;
  border: string;
  text: string;
  textMuted: string;
}

interface ThemeContextValue {
  preference: ThemePreference;
  palette: ThemePalette;
  setPreference: (pref: ThemePreference) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [preference, setPreference] = useState<ThemePreference>('system');

  const resolvedMode: 'light' | 'dark' =
    preference === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : preference;

  const palette = useMemo<ThemePalette>(() => {
    const isDark = resolvedMode === 'dark';
    const base = isDark ? BRAND_COLORS.dark : BRAND_COLORS.light;
    return {
      mode: resolvedMode,
      primary: isDark ? BRAND_COLORS.primaryDark : BRAND_COLORS.primary,
      primarySoft: isDark ? 'rgba(16, 185, 129, 0.16)' : '#ECFDF5',
      accent: isDark ? BRAND_COLORS.accentDark : BRAND_COLORS.accent,
      accentSoft: isDark ? 'rgba(99, 102, 241, 0.18)' : '#EEF2FF',
      income: isDark ? '#34D399' : BRAND_COLORS.income,
      expense: isDark ? '#FB7185' : BRAND_COLORS.expense,
      transfer: isDark ? '#818CF8' : BRAND_COLORS.transfer,
      warning: isDark ? '#FBBF24' : BRAND_COLORS.warning,
      ...base,
    };
  }, [resolvedMode]);

  const toggleTheme = () => {
    setPreference((prev) => {
      const current = prev === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : prev;
      return current === 'dark' ? 'light' : 'dark';
    });
  };

  return (
    <ThemeContext.Provider value={{ preference, palette, setPreference, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}
