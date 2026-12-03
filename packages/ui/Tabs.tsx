// packages/ui/Tabs.tsx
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

export function Tabs<T extends string>({
  options,
  value,
  onChange,
  variant = 'segmented',
}: TabsProps<T>) {
  if (variant === 'underline') {
    return (
      <div
        role="tablist"
        className="flex items-center gap-1 border-b border-slate-200 overflow-x-auto no-scrollbar -mx-1 px-1"
      >
        {options.map((opt) => {
          const active = opt.value === value;
          return (
            <button
              key={opt.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChange(opt.value)}
              className={`min-h-[44px] px-3.5 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'text-slate-950 border-[var(--brand-color)]'
                  : 'text-slate-500 border-transparent hover:text-slate-900'
              }`}
            >
              {opt.label}
              {typeof opt.count === 'number' && (
                <span
                  className={`ml-1.5 text-xs font-mono tabular-nums ${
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

  return (
    <div
      role="tablist"
      className="inline-flex items-center gap-1 p-1 bg-slate-200/65 rounded-xl overflow-x-auto no-scrollbar max-w-full"
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={`min-h-[40px] sm:min-h-[34px] px-3.5 py-1.5 rounded-lg text-sm sm:text-xs font-medium transition-all whitespace-nowrap shrink-0 cursor-pointer ${
              active
                ? 'bg-white text-slate-950 shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {opt.label}
            {typeof opt.count === 'number' && (
              <span
                className={`ml-1.5 font-mono tabular-nums ${
                  active ? 'text-slate-600' : 'text-slate-400'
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
