import React from 'react';

export function BrandLogo({ variant = 'full', size = 'md', showTagline = true, className = '' }) {
  const iconSizes = {
    sm: 'h-8 w-8',
    md: 'h-10 w-10',
    lg: 'h-12 w-12',
  };

  const wordmarkSizes = {
    sm: 'text-lg',
    md: 'text-xl',
    lg: 'text-2xl',
  };

  return (
    <div className={`inline-flex items-center gap-3 select-none ${className}`}>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 64 64"
        fill="none"
        role="img"
        aria-label="SpendWise Icon"
        className={`${iconSizes[size] || iconSizes.md} shrink-0`}
      >
        <defs>
          <linearGradient id="sw-brand-grad" x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#059669" />
            <stop offset="55%" stopColor="#0D9488" />
            <stop offset="100%" stopColor="#4F46E5" />
          </linearGradient>
        </defs>
        <rect x="4" y="4" width="56" height="56" rx="16" fill="url(#sw-brand-grad)" />
        <rect
          x="4.75"
          y="4.75"
          width="54.5"
          height="54.5"
          rx="15.25"
          stroke="#FFFFFF"
          strokeOpacity="0.18"
          strokeWidth="1.5"
        />
        <path
          d="M18 27.5C18 21.701 22.701 17 28.5 17H43.5L37.2 23.3H28.5C26.18 23.3 24.3 25.18 24.3 27.5C24.3 29.82 26.18 31.7 28.5 31.7H35.5C41.299 31.7 46 36.401 46 42.2C46 47.999 41.299 52.7 35.5 52.7H20.5L26.8 46.4H35.5C37.82 46.4 39.7 44.52 39.7 42.2C39.7 39.88 37.82 38 35.5 38H28.5C22.701 38 18 33.299 18 27.5Z"
          fill="#FFFFFF"
        />
        <circle cx="44" cy="19" r="3" fill="#34D399" stroke="#064E3B" strokeWidth="1.2" />
      </svg>

      {variant === 'full' && (
        <div className="flex flex-col leading-none">
          <span className={`font-display font-extrabold tracking-tight ${wordmarkSizes[size] || wordmarkSizes.md}`}>
            <span className="text-ink-primary">Spend</span>
            <span className="text-brand-primary">Wise</span>
          </span>
          {showTagline && (
            <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
              Track Smart. Spend Wise.
            </span>
          )}
        </div>
      )}
    </div>
  );
}
