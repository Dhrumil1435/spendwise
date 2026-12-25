import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { KeyRound } from 'lucide-react';
import { BrandLogo } from '../components/common/BrandLogo';
import { api, extractApiError } from '../services/api';

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const [token, setToken] = useState(searchParams.get('token') || '');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setSubmitting(true);
    try {
      const res = await api.post('/auth/reset-password', { token, password });
      setMessage(res.data.data.message);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface-bg flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="flex justify-center">
          <BrandLogo size="lg" />
        </div>
        <div className="sw-card space-y-5">
          <div>
            <h1 className="text-xl font-bold">Choose a new password</h1>
            <p className="text-sm text-ink-muted mt-1">Paste your reset token and set a strong new password.</p>
          </div>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="reset-token" className="sw-label">
                Reset Token
              </label>
              <input
                id="reset-token"
                type="text"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Paste reset token"
                className="sw-input font-mono text-xs"
                required
              />
            </div>
            <div>
              <label htmlFor="reset-password" className="sw-label">
                New Password
              </label>
              <input
                id="reset-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min 8 chars, include letters & numbers"
                className="sw-input"
                required
              />
            </div>
            {message && (
              <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/20 px-3.5 py-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                {message}
              </div>
            )}
            {error && (
              <div className="rounded-xl bg-rose-500/10 border border-rose-500/20 px-3.5 py-2.5 text-xs font-medium text-rose-600">
                {error}
              </div>
            )}
            <button type="submit" disabled={submitting} className="sw-btn-primary w-full">
              <KeyRound className="h-4 w-4" />
              {submitting ? 'Updating...' : 'Reset Password'}
            </button>
          </form>
          <p className="text-center text-xs text-ink-muted">
            <Link to="/login" className="font-semibold text-brand-primary hover:underline">
              Return to Sign In
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
