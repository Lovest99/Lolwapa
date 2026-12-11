// packages/ui/Overlay.tsx
// Modern Glossy Modal + Responsive Drawer (bottom sheet with grab handle on mobile, slide-over panel on desktop)

import React, { useEffect, useId } from 'react';
import { X } from 'lucide-react';

interface BaseOverlayProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: 'md' | 'lg' | 'xl';
}

export const Modal: React.FC<BaseOverlayProps> = ({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  size = 'md',
}) => {
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  const widths = {
    md: 'max-w-lg',
    lg: 'max-w-2xl',
    xl: 'max-w-4xl',
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-[5px] p-0 sm:p-4 animate-overlay-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full ${widths[size]} max-h-[92vh] flex flex-col bg-gradient-to-b from-white via-white to-slate-50/95 rounded-t-3xl sm:rounded-2xl border border-slate-950/[0.09] shadow-[inset_0_1px_0_rgba(255,255,255,0.98),0_28px_70px_-18px_rgba(15,23,42,0.34)] overflow-hidden animate-modal-in`}
      >
        <div className="sm:hidden flex justify-center pt-2.5 pb-1">
          <div className="w-10 h-1 rounded-full bg-slate-300" aria-hidden="true" />
        </div>
        <div className="flex items-start justify-between gap-4 px-5 py-3.5 border-b border-slate-200/80 bg-white/80">
          <div className="min-w-0">
            <h2 id={titleId} className="text-base sm:text-lg font-semibold text-slate-950 truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5 leading-snug">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-h-[40px] min-w-[40px] -mr-2 -mt-1.5 flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-950 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4 sm:py-5">{children}</div>
        {footer && (
          <div className="px-5 py-3 pb-safe sm:pb-3 border-t border-slate-200/80 bg-slate-50/90 flex flex-wrap items-center justify-end gap-2.5">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

export const Drawer: React.FC<BaseOverlayProps> = ({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  size = 'md',
}) => {
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  const widths = {
    md: 'sm:max-w-lg',
    lg: 'sm:max-w-xl',
    xl: 'sm:max-w-2xl',
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end bg-slate-950/45 backdrop-blur-[5px] animate-overlay-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full ${widths[size]} max-h-[92vh] sm:max-h-none sm:h-full flex flex-col bg-gradient-to-b from-white via-white to-slate-50/95 rounded-t-3xl sm:rounded-none border-t sm:border-t-0 sm:border-l border-slate-950/[0.09] shadow-[inset_0_1px_0_rgba(255,255,255,0.98),0_28px_70px_-18px_rgba(15,23,42,0.34)] overflow-hidden animate-drawer-in`}
      >
        <div className="sm:hidden flex justify-center pt-2.5 pb-1">
          <div className="w-10 h-1 rounded-full bg-slate-300" aria-hidden="true" />
        </div>
        <div className="flex items-start justify-between gap-4 px-5 py-3.5 border-b border-slate-200/80 bg-white/80">
          <div className="min-w-0">
            <h2 id={titleId} className="text-base sm:text-lg font-semibold text-slate-950 truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5 leading-snug">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="min-h-[40px] min-w-[40px] -mr-2 -mt-1.5 flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-950 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4 sm:py-5">{children}</div>
        {footer && (
          <div className="px-5 py-3 pb-safe sm:pb-3 border-t border-slate-200/80 bg-slate-50/90 flex flex-wrap items-center justify-end gap-2.5">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};
