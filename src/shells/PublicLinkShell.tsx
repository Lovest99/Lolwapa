// src/shells/PublicLinkShell.tsx
// Modern mobile-first shell for /t/[token], /t/[token]/paid, and /v/[token]
// Computes dynamic per-org brand gradients so multi-tenant portals match each workspace's exact identity.

import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { type Organization } from '../../packages/core/schemas/lolwapa';

export interface PublicLinkShellProps {
  org?: Organization;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}

export const PublicLinkShell: React.FC<PublicLinkShellProps> = ({
  org,
  title,
  subtitle,
  children,
}) => {
  const brandColor = org?.brandColor ?? '#0F766E';
  const orgName = org?.name ?? 'Lolwapa';

  const brandVars = {
    '--brand-color': brandColor,
    '--brand-color-deep': `color-mix(in srgb, ${brandColor} 78%, #020617)`,
    '--brand-color-bright': `color-mix(in srgb, ${brandColor} 84%, #2DD4BF)`,
    '--brand-color-soft': `color-mix(in srgb, ${brandColor} 8%, white)`,
    '--brand-gradient': `linear-gradient(135deg, color-mix(in srgb, ${brandColor} 78%, #020617) 0%, ${brandColor} 58%, color-mix(in srgb, ${brandColor} 84%, #2DD4BF) 100%)`,
    '--brand-surface-gradient': `linear-gradient(135deg, color-mix(in srgb, ${brandColor} 7%, white) 0%, #FFFFFF 65%, color-mix(in srgb, ${brandColor} 4%, #F8FAFC) 100%)`,
  } as React.CSSProperties;

  return (
    <div className="min-h-screen bg-[#F4F6F9] flex flex-col" style={brandVars}>
      {/* Compact sticky top header (52px on mobile, strictly under 15% sticky cap) */}
      <header className="sticky top-0 z-20 h-[52px] sm:h-14 bg-white/95 backdrop-blur-md border-b border-slate-200/90 px-4">
        <div className="max-w-3xl mx-auto h-full flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {org?.logoUrl ? (
              <img
                src={org.logoUrl}
                alt={orgName}
                referrerPolicy="no-referrer"
                className="h-8 w-8 rounded-xl object-cover border border-slate-200 shrink-0"
              />
            ) : (
              <div
                className="h-8 w-8 rounded-xl flex items-center justify-center text-white font-display font-bold text-sm shrink-0 shadow-xs"
                style={{ background: 'var(--brand-gradient)' }}
              >
                {orgName.slice(0, 1).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <p className="font-display font-semibold text-sm text-slate-950 truncate leading-tight">
                {title}
              </p>
              {subtitle && (
                <p className="text-xs text-slate-500 truncate leading-tight mt-0.5">{subtitle}</p>
              )}
            </div>
          </div>

          <Link
            to="/app"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-950 min-h-[40px] px-2.5 rounded-xl hover:bg-slate-100/80 transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Manager view</span>
            <span className="sm:hidden">App</span>
          </Link>
        </div>
      </header>

      <main className="flex-1 w-full max-w-3xl mx-auto px-4 sm:px-6 py-4 sm:py-7 text-base">
        {children}
      </main>

      <footer className="border-t border-slate-200/80 bg-white px-4 py-4 mt-8">
        <div className="max-w-3xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-teal-600" />
            {orgName} · Powered by Lolwapa &amp; DiscHub
          </span>
          <div className="flex items-center gap-3">
            <Link to="/" className="hover:text-slate-900 transition-colors">
              Home
            </Link>
            <span aria-hidden="true">·</span>
            <span>Encrypted direct link</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
