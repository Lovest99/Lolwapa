// packages/ui/Feedback.tsx
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, WifiOff, X } from 'lucide-react';
import { Button } from './Button';

// Layout-matched skeleton block (never spinners)
export const Skeleton: React.FC<{ className?: string }> = ({ className = 'h-4 w-full' }) => (
  <div aria-hidden="true" className={`rounded-lg skeleton-pulse ${className}`} />
);

// Empty state always carries exactly one CTA
export interface EmptyStateProps {
  title: string;
  description: string;
  ctaLabel: string;
  onCta: () => void;
  icon?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  ctaLabel,
  onCta,
  icon,
}) => (
  <div className="surface-card px-6 py-12 text-center max-w-xl mx-auto my-6">
    {icon && (
      <div className="mx-auto mb-4 h-12 w-12 rounded-2xl surface-tint-brand border border-slate-200/70 text-slate-700 flex items-center justify-center">
        {icon}
      </div>
    )}
    <h3 className="text-lg font-semibold text-slate-950">{title}</h3>
    <p className="text-sm text-slate-600 mt-1.5 max-w-md mx-auto leading-relaxed">{description}</p>
    <div className="mt-6 flex justify-center">
      <Button onClick={onCta}>{ctaLabel}</Button>
    </div>
  </div>
);

// Non-intrusive offline connectivity banner for 2027 PWA resilience (no pulsing dots)
export const OfflineIndicator: React.FC = () => {
  const [offline, setOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  useEffect(() => {
    const goOffline = () => setOffline(true);
    const goOnline = () => setOffline(false);
    window.addEventListener('offline', goOffline);
    window.addEventListener('online', goOnline);
    return () => {
      window.removeEventListener('offline', goOffline);
      window.removeEventListener('online', goOnline);
    };
  }, []);

  if (!offline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-3 left-1/2 -translate-x-1/2 z-[70] px-4 py-2 rounded-xl bg-slate-950 text-white text-xs font-medium shadow-xl border border-white/15 flex items-center gap-2 whitespace-nowrap animate-modal-in"
    >
      <WifiOff className="h-3.5 w-3.5 text-amber-300 shrink-0" />
      <span>Offline mode — local workspace changes are cached safely</span>
    </div>
  );
};

// Toast system supporting optimistic rollback notifications + retry
export type ToastVariant = 'success' | 'error' | 'info';

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: ToastVariant;
  actionLabel?: string;
  onAction?: () => void;
}

interface ToastContextValue {
  pushToast: (toast: Omit<ToastItem, 'id'>) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastItem, 'id'>) => {
      const id = `toast_${Math.random().toString(36).slice(2, 9)}`;
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
      setTimeout(() => {
        dismiss(id);
      }, toast.variant === 'error' ? 7000 : 4500);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ pushToast }}>
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-20 lg:bottom-5 right-3 left-3 sm:left-auto sm:right-5 z-[60] flex flex-col gap-2.5 sm:w-96 pointer-events-none"
      >
        {toasts.map((t) => {
          const icon =
            t.variant === 'error' ? (
              <div className="h-7 w-7 rounded-lg bg-red-50 text-red-600 flex items-center justify-center shrink-0">
                <AlertCircle className="h-4 w-4" />
              </div>
            ) : t.variant === 'success' ? (
              <div className="h-7 w-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                <CheckCircle2 className="h-4 w-4" />
              </div>
            ) : (
              <div className="h-7 w-7 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
                <Info className="h-4 w-4" />
              </div>
            );

          return (
            <div
              key={t.id}
              role={t.variant === 'error' ? 'alert' : 'status'}
              className={`pointer-events-auto animate-modal-in surface-glass border rounded-2xl shadow-[0_14px_34px_-10px_rgba(15,23,42,0.18)] px-3.5 py-3 flex items-start gap-3 ${
                t.variant === 'error' ? 'border-red-200/90' : 'border-slate-950/[0.08]'
              }`}
            >
              {icon}
              <div className="flex-1 min-w-0 pt-0.5">
                <p className="text-sm font-semibold text-slate-950 leading-snug">{t.title}</p>
                {t.description && (
                  <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{t.description}</p>
                )}
                {t.actionLabel && t.onAction && (
                  <button
                    type="button"
                    onClick={() => {
                      t.onAction?.();
                      dismiss(t.id);
                    }}
                    className="mt-2 text-xs font-semibold underline cursor-pointer"
                    style={{ color: 'var(--brand-color)' }}
                  >
                    {t.actionLabel}
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismiss(t.id)}
                aria-label="Dismiss notification"
                className="min-h-[36px] min-w-[36px] -mr-1 -mt-0.5 flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100/80 transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
};

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within ToastProvider');
  }
  return ctx;
}
