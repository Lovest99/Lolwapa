// src/shells/PublicLinkShell.tsx
// Modern mobile-first shell for tokenized links: /t/[token], /t/[token]/paid, and /v/[token]
// Displays the workspace organization's logo & dynamic brand gradient alongside the official Lolwapa Link Logo & Install App action.

import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { type Organization } from '../../packages/core/schemas/lolwapa';
import { LOLWAPA_ICON_URL, LolwapaLogo, PWAInstallButton } from '../../packages/ui';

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
  const brandColor = org?.brandColor ?? '#B8531E';
  const orgName = org?.name ?? 'Lolwapa';

  const brandVars = {
    '--brand-color': brandColor,
    '--brand-color-deep': `color-mix(in srgb, ${brandColor} 72%, #1C0E07)`,
    '--brand-color-bright': `color-mix(in srgb, ${brandColor} 78%, #F59E0B)`,
    '--brand-color-soft': `color-mix(in srgb, ${brandColor} 10%, #FFFBF5)`,
    '--brand-color-ring': `color-mix(in srgb, ${brandColor} 24%, transparent)`,
    '--brand-gradient': `linear-gradient(135deg, color-mix(in srgb, ${brandColor} 78%, #F59E0B) 0%, ${brandColor} 52%, color-mix(in srgb, ${brandColor} 72%, #1C0E07) 100%)`,
    '--brand-surface-gradient': `linear-gradient(135deg, color-mix(in srgb, ${brandColor} 9%, #FFFBF5) 0%, #FFFFFF 64%, color-mix(in srgb, ${brandColor} 4%, #FAF6F0) 100%)`,
  } as React.CSSProperties;

  return (
    <div className="min-h-screen bg-canvas-depth flex flex-col" style={brandVars}>
      {/* Compact sticky top header (52px on mobile, strictly under 15% sticky cap) */}
      <header className="sticky top-0 z-20 h-[52px] sm:h-14 surface-glass border-b border-slate-950/[0.07] px-4">
        <div className="max-w-3xl mx-auto h-full flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="relative shrink-0">
              {org?.logoUrl ? (
                <img
                  src={org.logoUrl}
                  alt={orgName}
                  referrerPolicy="no-referrer"
                  className="h-8 w-8 rounded-xl object-cover border border-slate-200"
                />
              ) : (
                <img
                  src={LOLWAPA_ICON_URL}
                  alt={orgName}
                  className="h-8 w-8 rounded-xl object-cover ring-1 ring-amber-950/15 shadow-xs"
                />
              )}
              {org?.logoUrl && (
                <img
                  src={LOLWAPA_ICON_URL}
                  alt="Lolwapa"
                  className="h-4 w-4 rounded-md object-cover ring-1 ring-white shadow-xs absolute -bottom-1 -right-1"
                />
              )}
            </div>
            <div className="min-w-0">
              <p className="font-display font-semibold text-sm text-slate-950 truncate leading-tight">
                {title}
              </p>
              {subtitle && (
                <p className="text-xs text-slate-500 truncate leading-tight mt-0.5">{subtitle}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span className="hidden sm:inline-flex">
              <PWAInstallButton compact />
            </span>
            <Link
              to="/app"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-950 min-h-[40px] px-2.5 rounded-xl hover:bg-slate-100/80 transition-colors whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Manager view</span>
              <span className="sm:hidden">App</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-3xl mx-auto px-4 sm:px-6 py-4 sm:py-6 text-base fluid-enter">
        {children}
      </main>

      <footer className="border-t border-stone-950/[0.08] bg-[#FFFDF9] px-4 py-4 mt-8">
        <div className="max-w-3xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2.5 text-xs text-slate-500">
          <div className="flex items-center gap-2.5">
            <LolwapaLogo size="xs" showWordmark={false} />
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" style={{ color: brandColor }} />
              {orgName} · Verified Lolwapa Link · DiscHub Pay
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="sm:hidden">
              <PWAInstallButton compact />
            </span>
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
