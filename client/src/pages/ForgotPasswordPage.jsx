import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail } from 'lucide-react';
import { BrandLogo } from '../components/common/BrandLogo';
import { api, extractApiError } from '../services/api';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setSubmitting(true);
    try {
      const res = await api.post('/auth/forgot-password', { email });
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
            <h1 className="text-xl font-bold">Reset your password</h1>
            <p className="text-sm text-ink-muted mt-1">
              Enter your registered email to receive password reset instructions.
            </p>
          </div>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="forgot-email" className="sw-label">
                Email Address
              </label>
              <input
                id="forgot-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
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
              <Mail className="h-4 w-4" />
              {submitting ? 'Sending...' : 'Send Reset Instructions'}
            </button>
          </form>
          <div className="flex justify-between text-xs text-ink-muted">
            <Link to="/login" className="hover:text-brand-primary">
              Back to Sign In
            </Link>
            <Link to="/reset-password" className="hover:text-brand-primary">
              Already have a reset token?
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
