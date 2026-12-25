import React from 'react';

export function PlaceholderPage({ title, description }) {
  return (
    <div className="sw-card space-y-2">
      <h1 className="text-xl font-bold">{title}</h1>
      <p className="text-sm text-ink-muted">{description}</p>
    </div>
  );
}
