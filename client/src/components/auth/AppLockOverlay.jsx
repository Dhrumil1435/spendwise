import React, { useState } from 'react';
import { Lock } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { BrandLogo } from '../common/BrandLogo';
import { extractApiError } from '../../services/api';

export function AppLockOverlay() {
  const { isLocked, unlockWithPin, logout, user } = useAuth();
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!isLocked || !user) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await unlockWithPin(pin);
      setPin('');
    } catch (err) {
      setError(extractApiError(err, 'Invalid PIN'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4">
      <div className="sw-card w-full max-w-sm space-y-5 text-center">
        <div className="flex justify-center">
          <BrandLogo variant="icon" size="lg" />
        </div>
        <div>
          <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-brand-primary-soft text-brand-primary">
            <Lock className="h-5 w-5" />
          </div>
          <h2 className="text-lg font-bold">SpendWise Locked</h2>
          <p className="text-xs text-ink-muted mt-1">Enter your security PIN for {user.email}</p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            type="password"
            inputMode="numeric"
            maxLength={6}
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
            placeholder="4–6 digit PIN"
            className="sw-input text-center text-lg tracking-[0.4em] font-mono"
            autoFocus
            required
          />
          {error && <p className="text-xs text-rose-500 font-medium">{error}</p>}
          <button type="submit" disabled={submitting || pin.length < 4} className="sw-btn-primary w-full">
            {submitting ? 'Verifying...' : 'Unlock SpendWise'}
          </button>
          <button type="button" onClick={logout} className="sw-btn-ghost w-full text-xs">
            Sign out instead
          </button>
        </form>
      </div>
    </div>
  );
}
