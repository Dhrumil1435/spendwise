import React from 'react';
import { BrandLogo } from './components/common/BrandLogo';

export default function App() {
  return (
    <div className="min-h-screen bg-surface-bg text-ink-primary flex flex-col items-center justify-center p-6">
      <div className="sw-card max-w-lg w-full text-center space-y-4">
        <div className="flex justify-center">
          <BrandLogo size="lg" />
        </div>
        <h1 className="text-2xl font-bold">Personal Finance, Engineered for Clarity</h1>
        <p className="text-sm text-ink-muted">
          SpendWise foundation initialized. Multi-account tracking, offline-first sync, and precision INR budgeting.
        </p>
      </div>
    </div>
  );
}
