import React, { createContext, useContext, useEffect, useState } from 'react';

const ThemeContext = createContext(null);
const THEME_STORAGE_KEY = 'spendwise_theme';

function resolveEffectiveTheme(preference) {
  if (preference === 'dark') return 'dark';
  if (preference === 'light') return 'light';
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'light';
}

export function ThemeProvider({ children }) {
  const [preference, setPreference] = useState(() => {
    return localStorage.getItem(THEME_STORAGE_KEY) || 'system';
  });
  const [effectiveTheme, setEffectiveTheme] = useState(() => resolveEffectiveTheme(preference));

  useEffect(() => {
    localStorage.setItem(THEME_STORAGE_KEY, preference);
    const apply = () => {
      const next = resolveEffectiveTheme(preference);
      setEffectiveTheme(next);
      document.documentElement.classList.toggle('dark', next === 'dark');
    };
    apply();

    if (preference === 'system' && window.matchMedia) {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      mq.addEventListener('change', apply);
      return () => mq.removeEventListener('change', apply);
    }
    return undefined;
  }, [preference]);

  const toggleTheme = () => {
    setPreference((prev) => {
      const current = resolveEffectiveTheme(prev);
      return current === 'dark' ? 'light' : 'dark';
    });
  };

  return (
    <ThemeContext.Provider value={{ preference, effectiveTheme, setPreference, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}
