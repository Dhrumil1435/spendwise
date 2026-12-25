import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from '../src/context/ThemeContext';
import { AuthProvider } from '../src/context/AuthContext';
import { ToastProvider } from '../src/context/ToastContext';
import { AppLayout } from '../src/components/layout/AppLayout';

describe('Themes & Responsive Desktop/Mobile Shell', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove('dark');
    localStorage.setItem(
      'spendwise_cached_user',
      JSON.stringify({ id: 'u1', name: 'Test User', email: 't@example.com' })
    );
  });

  it('toggles dark and light mode and persists preference', () => {
    render(
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <MemoryRouter initialEntries={['/']}>
              <Routes>
                <Route path="/" element={<AppLayout />}>
                  <Route index element={<div>Dashboard Content</div>} />
                </Route>
              </Routes>
            </MemoryRouter>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    );

    const toggleBtn = screen.getByRole('button', { name: /Toggle theme/i });
    fireEvent.click(toggleBtn);
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(localStorage.getItem('spendwise_theme')).toBe('dark');

    fireEvent.click(toggleBtn);
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(localStorage.getItem('spendwise_theme')).toBe('light');
  });

  it('renders both desktop sidebar navigation and mobile bottom navigation', () => {
    render(
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <MemoryRouter initialEntries={['/']}>
              <Routes>
                <Route path="/" element={<AppLayout />}>
                  <Route index element={<div>Dashboard Content</div>} />
                </Route>
              </Routes>
            </MemoryRouter>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    );

    expect(screen.getByRole('navigation', { name: /Desktop navigation/i })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: /Mobile navigation/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Open menu/i })).toBeInTheDocument();
  });
});
