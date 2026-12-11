// packages/ui/LolwapaBrand.tsx
// Official Lolwapa logo mark (sourced from /assets/aistudio/lolwapa-app-icon-1024_2b66f03e.png)
// + PWA Install App Pack hook and prompt button for Android, Desktop, and iOS Safari.

import React, { useEffect, useState } from 'react';
import { Download, Smartphone } from 'lucide-react';
import { Modal } from './Overlay';
import { Button } from './Button';

export const LOLWAPA_ICON_URL = '/assets/aistudio/lolwapa-app-icon-1024_2b66f03e.png';

export interface LolwapaLogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  tone?: 'dark' | 'light';
  subtitle?: string;
}

const SIZE_CLASSES: Record<NonNullable<LolwapaLogoProps['size']>, string> = {
  xs: 'h-6 w-6 rounded-lg',
  sm: 'h-7 w-7 rounded-xl',
  md: 'h-8 w-8 rounded-xl',
  lg: 'h-10 w-10 rounded-2xl',
};

export const LolwapaLogo: React.FC<LolwapaLogoProps> = ({
  size = 'sm',
  showWordmark = true,
  tone = 'dark',
  subtitle,
}) => (
  <span className="inline-flex items-center gap-2.5 min-w-0 select-none">
    <span
      className={`${SIZE_CLASSES[size]} relative overflow-hidden shrink-0 shadow-[0_2px_8px_-2px_rgba(35,20,10,0.28)] ring-1 ${
        tone === 'light' ? 'ring-white/30' : 'ring-amber-950/15'
      }`}
    >
      <img
        src={LOLWAPA_ICON_URL}
        alt="Lolwapa"
        className="h-full w-full object-cover"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/25 via-transparent to-black/15"
      />
    </span>
    {showWordmark && (
      <span className="min-w-0 inline-flex flex-col leading-none">
        <span
          className={`font-display font-bold tracking-tight truncate ${
            size === 'lg' ? 'text-xl' : size === 'md' ? 'text-lg' : 'text-base'
          } ${tone === 'light' ? 'text-white' : 'text-slate-950'}`}
        >
          Lolwapa
        </span>
        {subtitle && (
          <span
            className={`text-[10px] font-medium truncate mt-0.5 ${
              tone === 'light' ? 'text-slate-300' : 'text-slate-500'
            }`}
          >
            {subtitle}
          </span>
        )}
      </span>
    )}
  </span>
);

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    isIOS,
    install,
  };
}

export const PWAInstallButton: React.FC<{
  tone?: 'dark' | 'light';
  compact?: boolean;
  fullWidth?: boolean;
}> = ({ tone = 'dark', compact = false, fullWidth = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  // Only show ambient install guide button when installable or on iOS or in compact sidebar/footer contexts
  const baseClass =
    tone === 'light'
      ? 'bg-white/10 hover:bg-white/18 text-white border-white/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]'
      : 'bg-gradient-to-b from-white to-slate-50/90 hover:to-slate-100 text-slate-700 border-slate-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.98),0_1px_2px_rgba(15,23,42,0.04)]';

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`${
          fullWidth ? 'w-full justify-between' : ''
        } btn-fluid-gloss inline-flex items-center gap-2 ${
          compact ? 'px-2.5 min-h-[34px] text-xs' : 'px-3 min-h-[38px] text-xs'
        } font-medium rounded-xl border transition-all duration-150 cursor-pointer whitespace-nowrap ${baseClass}`}
      >
        <span className="inline-flex items-center gap-2 relative z-10">
          <Download className="h-3.5 w-3.5 shrink-0" />
          <span>{isInstallable ? 'Install App' : isIOS ? 'Add to Home' : 'Install App'}</span>
        </span>
      </button>

      <Modal
        open={showGuide}
        onClose={() => setShowGuide(false)}
        title="Install Lolwapa App"
        subtitle="Use the full-screen app icon on your phone or desktop."
      >
        <div className="space-y-4">
          <div className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-[#F7EBD8]/65 border border-amber-900/10">
            <img
              src={LOLWAPA_ICON_URL}
              alt="Lolwapa App Icon"
              className="h-14 w-14 rounded-2xl object-cover shadow-sm shrink-0"
            />
            <div className="min-w-0">
              <p className="font-display font-bold text-base text-slate-950">Lolwapa</p>
              <p className="text-xs text-slate-600 mt-0.5">
                Offline-ready PWA · Instant access to Portals &amp; Operations
              </p>
            </div>
          </div>

          {isIOS ? (
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-sm text-slate-700 space-y-1.5">
              <p className="font-semibold text-slate-950 flex items-center gap-2">
                <Smartphone className="h-4 w-4 text-slate-600" />
                iPhone &amp; iPad (Safari)
              </p>
              <p>1. Tap the <strong>Share</strong> icon in Safari&apos;s toolbar.</p>
              <p>2. Scroll down and tap <strong>Add to Home Screen</strong>.</p>
            </div>
          ) : (
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-sm text-slate-700 space-y-1.5">
              <p className="font-semibold text-slate-950">Desktop Chrome, Edge &amp; Android</p>
              <p>
                Open your browser menu or click the <strong>Install</strong> icon in the address bar
                to add Lolwapa to your apps.
              </p>
            </div>
          )}

          <div className="flex justify-end">
            <Button variant="secondary" onClick={() => setShowGuide(false)}>
              Done
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
};
