import React from 'react';
import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from 'lucide-react';
import { useTestPilotStore } from '../../store/useTestPilotStore';

export const ToastContainer: React.FC = () => {
  const toasts = useTestPilotStore((s) => s.toasts);
  const dismissToast = useTestPilotStore((s) => s.dismissToast);

  if (!toasts.length) return null;

  return (
    <div
      className="no-print fixed bottom-4 right-4 z-[60] flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
      aria-live="polite"
    >
      {toasts.map((t) => {
        const Icon =
          t.type === 'success'
            ? CheckCircle2
            : t.type === 'error'
            ? AlertCircle
            : t.type === 'warning'
            ? AlertTriangle
            : Info;
        const accent =
          t.type === 'success'
            ? 'border-emerald-500/40 text-emerald-400'
            : t.type === 'error'
            ? 'border-rose-500/40 text-rose-400'
            : t.type === 'warning'
            ? 'border-amber-500/40 text-amber-400'
            : 'border-cyan-500/40 text-cyan-400';

        return (
          <div
            key={t.id}
            className={`surface-card flex items-start gap-2.5 rounded-lg border px-3.5 py-3 text-sm ${accent}`}
          >
            <Icon className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="font-medium" style={{ color: 'var(--text-primary)' }}>
                {t.title}
              </div>
              {t.description && (
                <div className="mt-0.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
                  {t.description}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              className="rounded p-0.5 opacity-70 hover:opacity-100"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
