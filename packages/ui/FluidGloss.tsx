// packages/ui/FluidGloss.tsx
// Zero-re-render pointer-reactive specular gloss surface wrapper for cards & interactive panels.
// Updates CSS custom properties (--gx, --gy) directly on hover while respecting reduced-motion preferences.

import React, { useCallback, useRef } from 'react';

export interface FluidGlossProps extends React.HTMLAttributes<HTMLDivElement> {
  tone?: 'light' | 'dark' | 'brand';
  interactive?: boolean;
  ambientSheen?: boolean;
}

export const FluidGloss: React.FC<FluidGlossProps> = ({
  tone = 'light',
  interactive = true,
  ambientSheen = false,
  className = '',
  children,
  onPointerMove,
  ...rest
}) => {
  const ref = useRef<HTMLDivElement>(null);

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const el = ref.current;
      if (el && e.pointerType !== 'touch') {
        const rect = el.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          el.style.setProperty('--gx', `${Math.round(e.clientX - rect.left)}px`);
          el.style.setProperty('--gy', `${Math.round(e.clientY - rect.top)}px`);
        }
      }
      onPointerMove?.(e);
    },
    [onPointerMove]
  );

  const toneClass =
    tone === 'dark'
      ? 'gloss-obsidian gloss-pointer gloss-pointer-dark text-white'
      : tone === 'brand'
      ? 'surface-card surface-tint-brand gloss-pointer'
      : interactive
      ? 'surface-interactive gloss-pointer'
      : 'surface-card gloss-pointer';

  return (
    <div
      ref={ref}
      onPointerMove={handlePointerMove}
      className={`${toneClass} ${ambientSheen ? 'gloss-sheen-ambient' : ''} ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
};
