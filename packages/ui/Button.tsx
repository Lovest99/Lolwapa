// packages/ui/Button.tsx
import React from 'react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  fullWidth?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  loading = false,
  fullWidth = false,
  className = '',
  disabled,
  children,
  style,
  ...rest
}) => {
  const base =
    'inline-flex items-center justify-center gap-2 font-medium rounded-xl transition-[background-color,border-color,color,transform,filter,box-shadow] duration-150 ease-out whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed select-none active:scale-[0.98]';

  // Compact on desktop, ergonomic >=44px touch target on mobile
  const sizeClasses: Record<NonNullable<ButtonProps['size']>, string> = {
    sm: 'min-h-[40px] sm:min-h-[32px] px-3 py-1.5 text-xs',
    md: 'min-h-[44px] sm:min-h-[38px] px-4 py-2 text-sm',
    lg: 'min-h-[48px] px-5 py-2.5 text-sm sm:text-base font-semibold',
  };

  const variantClasses: Record<NonNullable<ButtonProps['variant']>, string> = {
    primary:
      'btn-fluid-gloss text-white border border-white/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.34),inset_0_-1px_0_rgba(2,6,23,0.22),0_6px_16px_-6px_rgba(15,23,42,0.4)] hover:brightness-[1.07] hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.4),0_10px_22px_-6px_rgba(15,23,42,0.44)] active:brightness-95',
    secondary:
      'bg-gradient-to-b from-white via-white to-slate-50/95 text-slate-800 border border-slate-200/95 shadow-[inset_0_1px_0_rgba(255,255,255,1),inset_0_-1px_0_rgba(15,23,42,0.03),0_1px_2px_rgba(15,23,42,0.05)] hover:from-white hover:to-slate-100/90 hover:border-slate-300 hover:shadow-[inset_0_1px_0_rgba(255,255,255,1),0_6px_14px_-6px_rgba(15,23,42,0.16)] active:from-slate-100 active:to-slate-100',
    ghost:
      'bg-transparent text-slate-700 hover:bg-gradient-to-b hover:from-slate-100/90 hover:to-slate-200/60 hover:text-slate-950 active:bg-slate-200/80',
    danger:
      'btn-fluid-gloss bg-gradient-to-br from-red-500 via-red-600 to-rose-700 text-white border border-white/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.32),0_6px_16px_-6px_rgba(185,28,28,0.45)] hover:brightness-106 active:brightness-95',
  };

  const mergedStyle: React.CSSProperties =
    variant === 'primary'
      ? { backgroundImage: 'var(--brand-gradient)', backgroundColor: 'var(--brand-color)', ...style }
      : { ...style };

  return (
    <button
      type={rest.type ?? 'button'}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      style={mergedStyle}
      className={`${base} ${sizeClasses[size]} ${variantClasses[variant]} ${
        fullWidth ? 'w-full' : ''
      } ${className}`}
      {...rest}
    >
      {loading ? (
        <span className="inline-flex items-center gap-2 relative z-10">
          <span className="inline-block h-2.5 w-14 rounded-full skeleton-pulse opacity-75" />
          <span className="sr-only">Working</span>
        </span>
      ) : (
        <span className="inline-flex items-center justify-center gap-2 relative z-10">{children}</span>
      )}
    </button>
  );
};
