import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { AppLayout } from './components/layout/AppLayout';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { ProfileSettingsPage } from './pages/ProfileSettingsPage';
import { PlaceholderPage } from './pages/PlaceholderPage';

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />

            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <AppLayout />
                </ProtectedRoute>
              }
            >
              <Route
                index
                element={
                  <PlaceholderPage
                    title="Dashboard"
                    description="Your financial overview will populate as accounts, transactions, and budgets are added."
                  />
                }
              />
              <Route
                path="accounts"
                element={<PlaceholderPage title="Accounts" description="Multi-account management module." />}
              />
              <Route
                path="transactions"
                element={<PlaceholderPage title="Transactions" description="Transaction ledger module." />}
              />
              <Route
                path="budgets"
                element={<PlaceholderPage title="Budgets & Categories" description="Categories and monthly budgets." />}
              />
              <Route
                path="analytics"
                element={<PlaceholderPage title="Analytics & Reports" description="Monthly and yearly reports." />}
              />
              <Route
                path="notifications"
                element={<PlaceholderPage title="Notifications" description="Budget and sync alerts." />}
              />
              <Route path="settings" element={<ProfileSettingsPage />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
