import React from 'react';
import { AlertTriangle } from 'lucide-react';

export function ConfirmDialog({
  open,
  title = 'Confirm action',
  message,
  confirmLabel = 'Confirm',
  danger = false,
  onConfirm,
  onCancel,
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
      <div className="sw-card w-full max-w-sm space-y-4">
        <div className="flex items-start gap-3">
          <div
            className={`h-9 w-9 rounded-full flex items-center justify-center shrink-0 ${
              danger ? 'bg-rose-500/15 text-rose-500' : 'bg-brand-primary-soft text-brand-primary'
            }`}
          >
            <AlertTriangle className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-base font-bold">{title}</h3>
            <p className="text-xs text-ink-muted mt-1">{message}</p>
          </div>
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onCancel} className="sw-btn-secondary text-xs">
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={
              danger
                ? 'rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700'
                : 'sw-btn-primary text-xs'
            }
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
