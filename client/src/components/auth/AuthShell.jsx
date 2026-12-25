import React from 'react';
import { ShieldCheck, WifiOff, WalletCards, TrendingUp } from 'lucide-react';
import { BrandLogo } from '../common/BrandLogo';

const HIGHLIGHTS = [
  {
    icon: WalletCards,
    title: 'Multi-Account Clarity',
    desc: 'Separate bank, cash, UPI, and investment accounts with atomic transfers.',
  },
  {
    icon: TrendingUp,
    title: 'Zero-Drift INR Budgeting',
    desc: 'Exact integer-paise math with 75%, 90%, and 100% spending alerts.',
  },
  {
    icon: WifiOff,
    title: 'Offline-First Sync',
    desc: 'Record expenses anywhere and sync automatically across Web & Mobile.',
  },
];

export function AuthShell({ children }) {
  return (
    <div className="min-h-screen sw-auth-bg flex items-center justify-center p-4 lg:p-8">
      <div className="w-full max-w-5xl grid lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Fintech Showcase Panel (Desktop) */}
        <div className="hidden lg:flex lg:col-span-6 sw-hero-card flex-col justify-between p-8">
          <div className="absolute -right-14 -top-14 h-52 w-52 rounded-full bg-white/10 blur-2xl pointer-events-none" />
          <div className="absolute -left-12 -bottom-16 h-56 w-56 rounded-full bg-indigo-400/20 blur-2xl pointer-events-none" />

          <div className="relative space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur-sm">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-200" />
              <span>Private Personal Finance Ledger</span>
            </div>

            <div className="space-y-2">
              <h2 className="text-3xl font-extrabold leading-tight tracking-tight text-white">
                Master every rupee with precision and calm.
              </h2>
              <p className="text-sm text-emerald-50/85 leading-relaxed">
                Track bank accounts, cash wallets, transfers, monthly budgets, and analytics seamlessly across desktop and mobile.
              </p>
            </div>
          </div>

          <div className="relative space-y-3.5 pt-8">
            {HIGHLIGHTS.map(({ icon: Icon, title, desc }) => (
              <div
                key={title}
                className="flex items-start gap-3.5 rounded-2xl bg-white/10 border border-white/15 p-3.5 backdrop-blur-sm"
              >
                <div className="h-9 w-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                  <Icon className="h-4 w-4 text-emerald-100" />
                </div>
                <div>
                  <p className="text-sm font-bold text-white">{title}</p>
                  <p className="text-xs text-emerald-50/80 mt-0.5">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="lg:col-span-6 flex flex-col justify-center">
          <div className="w-full max-w-md mx-auto space-y-5">
            <div className="flex justify-center">
              <BrandLogo size="lg" />
            </div>
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
