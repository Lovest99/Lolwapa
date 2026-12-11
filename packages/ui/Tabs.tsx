// packages/ui/Tabs.tsx
// Zero-horizontal-scroll TabView for both Mobile (375px) and Desktop (1440px).
// Glossy tactile active capsule & crisp specular border highlights without horizontal scrolling.

import React from 'react';

export interface TabOption<T extends string> {
  value: T;
  label: string;
  count?: number;
}

export interface TabsProps<T extends string> {
  options: TabOption<T>[];
  value: T;
  onChange: (value: T) => void;
  variant?: 'segmented' | 'underline';
}

function getMobileGridClass(count: number): string {
  if (count <= 2) return 'grid-cols-2';
  if (count === 3) return 'grid-cols-3';
  if (count === 4) return 'grid-cols-2';
  return 'grid-cols-3';
}

export function Tabs<T extends string>({
  options,
  value,
  onChange,
  variant = 'segmented',
}: TabsProps<T>) {
  const mobileGrid = getMobileGridClass(options.length);

  if (variant === 'underline') {
    return (
      <div
        role="tablist"
        className={`grid ${mobileGrid} gap-1.5 p-1 bg-slate-200/65 shadow-[inset_0_1px_2px_rgba(15,23,42,0.06)] rounded-2xl sm:flex sm:flex-wrap sm:items-center sm:gap-1 sm:p-0 sm:bg-transparent sm:shadow-none sm:rounded-none sm:border-b sm:border-slate-200/90`}
      >
        {options.map((opt, idx) => {
          const active = opt.value === value;
          const spanClass =
            options.length === 5 && idx === 0 ? 'col-span-2 sm:col-span-1' : '';
          return (
            <button
              key={opt.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChange(opt.value)}
              style={
                active
                  ? {
                      borderBottomColor: 'var(--brand-color)',
                    }
                  : undefined
              }
              className={`${spanClass} min-h-[40px] sm:min-h-[40px] px-2.5 sm:px-3.5 py-2 rounded-xl sm:rounded-none sm:rounded-t-xl text-xs sm:text-sm font-medium transition-all duration-150 ease-out flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-gradient-to-b from-white to-slate-50/80 text-slate-950 font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,0.98),0_2px_6px_-2px_rgba(15,23,42,0.12)] sm:bg-none sm:bg-transparent sm:shadow-none sm:border-b-2'
                  : 'text-slate-600 hover:text-slate-950 sm:border-b-2 sm:border-transparent'
              }`}
            >
              <span className="truncate">{opt.label}</span>
              {typeof opt.count === 'number' && (
                <span
                  className={`text-[11px] font-mono tabular-nums px-1.5 py-0.5 rounded-md transition-colors ${
                    active
                      ? 'bg-slate-100 text-slate-800 sm:bg-slate-200/75'
                      : 'text-slate-400'
                  }`}
                >
                  {opt.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      role="tablist"
      className={`grid ${mobileGrid} sm:inline-flex sm:flex-wrap items-center gap-1 p-1 bg-slate-200/70 shadow-[inset_0_1px_2px_rgba(15,23,42,0.06)] rounded-2xl w-full sm:w-auto`}
    >
      {options.map((opt, idx) => {
        const active = opt.value === value;
        const spanClass =
          options.length === 5 && idx === 0 ? 'col-span-2 sm:col-span-1' : '';
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={`${spanClass} min-h-[38px] sm:min-h-[32px] px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-medium transition-all duration-150 ease-out flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
              active
                ? 'bg-gradient-to-b from-white to-slate-50/85 text-slate-950 font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,1),0_2px_8px_-2px_rgba(15,23,42,0.14)]'
                : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            <span className="truncate">{opt.label}</span>
            {typeof opt.count === 'number' && (
              <span
                className={`font-mono tabular-nums text-[11px] ${
                  active ? 'text-slate-700' : 'text-slate-400'
                }`}
              >
                {opt.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
