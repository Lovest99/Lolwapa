// src/shells/DashboardShell.tsx
// Modern PC + Mobile multi-tenant shell for /app/*:
// - Desktop (lg+): Compact 248px sidebar with multi-tenant workspace switcher, gradient brand emblem, live counts, Cmd/Ctrl+K Quick Jump, Super Admin link
// - Mobile (<lg / 375px): Compact 52px top bar + 56px thumb-zone bottom tab bar (<= 13.5% total sticky height) + More drawer with workspace switcher

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Building2,
  Check,
  ChevronsUpDown,
  CreditCard,
  ExternalLink,
  FileSpreadsheet,
  Globe,
  HardHat,
  LayoutDashboard,
  MoreHorizontal,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { lolwapaApi } from '../../packages/core/api-client/lolwapa';
import {
  Button,
  Checkbox,
  Input,
  LolwapaLogo,
  Modal,
  PWAInstallButton,
  useToast,
} from '../../packages/ui';

interface NavItemDef {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  end?: boolean;
  countKey?: 'overdue' | 'openTickets';
}

const PORTFOLIO_NAV: NavItemDef[] = [
  { to: '/app', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/app/properties', label: 'Properties', icon: Building2 },
  { to: '/app/tenants', label: 'Tenants', icon: Users },
  { to: '/app/rent', label: 'Rent', icon: CreditCard, countKey: 'overdue' },
  { to: '/app/tickets', label: 'Tickets', icon: Wrench, countKey: 'openTickets' },
];

const ADMIN_NAV: NavItemDef[] = [
  { to: '/app/vendors', label: 'Vendors', icon: HardHat },
  { to: '/app/statements', label: 'Statements', icon: FileSpreadsheet },
  { to: '/app/settings', label: 'Settings', icon: Settings },
];

const MOBILE_PRIMARY_TABS: NavItemDef[] = [
  { to: '/app', label: 'Home', icon: LayoutDashboard, end: true },
  { to: '/app/properties', label: 'Properties', icon: Building2 },
  { to: '/app/rent', label: 'Rent', icon: CreditCard },
  { to: '/app/tickets', label: 'Tickets', icon: Wrench },
];

function getBreadcrumb(pathname: string): { parent?: string; current: string } {
  if (pathname === '/app' || pathname === '/app/') return { current: 'Dashboard' };
  if (pathname.startsWith('/app/properties/'))
    return { parent: 'Properties', current: 'Property detail' };
  if (pathname.startsWith('/app/properties')) return { current: 'Properties' };
  if (pathname.startsWith('/app/tenants')) return { current: 'Tenants' };
  if (pathname.startsWith('/app/rent')) return { current: 'Rent ledger' };
  if (pathname.startsWith('/app/tickets')) return { current: 'Maintenance tickets' };
  if (pathname.startsWith('/app/vendors')) return { current: 'Vendors' };
  if (pathname.startsWith('/app/statements')) return { current: 'Owner statements' };
  if (pathname.startsWith('/app/settings')) return { current: 'Settings' };
  return { current: 'Dashboard' };
}

export const DashboardShell: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [qaOpen, setQaOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [workspaceOpen, setWorkspaceOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState('');
  const [, setTick] = useState(0);
  const workspaceMenuRef = useRef<HTMLDivElement>(null);

  // Subscribe to store so nav counts, active workspace, and org brand stay live
  useEffect(() => {
    return lolwapaApi.subscribe(() => setTick((n) => n + 1));
  }, []);

  // Cmd/Ctrl + K Quick Jump shortcut & Escape handling for open popovers/sheets
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setWorkspaceOpen(false);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Close workspace switcher on outside click
  useEffect(() => {
    if (!workspaceOpen) return;
    const onDocDown = (e: MouseEvent) => {
      if (workspaceMenuRef.current && !workspaceMenuRef.current.contains(e.target as Node)) {
        setWorkspaceOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocDown);
    return () => document.removeEventListener('mousedown', onDocDown);
  }, [workspaceOpen]);

  const snapshot = lolwapaApi.getSnapshot();
  const organizations = lolwapaApi.getOrganizationsList();
  const qa = lolwapaApi.getQaConfig();
  const org = snapshot.settings.org;
  const crumb = getBreadcrumb(location.pathname);

  const primaryTenantToken = snapshot.tenants[0]?.portalToken ?? 'tok_rumbi_1a';
  const primaryVendorToken = snapshot.vendors[0]?.portalToken ?? 'vtok_tawanda_plumb';

  const navCounts = {
    overdue: snapshot.invoices.filter((i) => i.status === 'overdue').length,
    openTickets: snapshot.tickets.filter(
      (t) => t.status !== 'resolved' && t.status !== 'closed'
    ).length,
  };

  const handleSwitchWorkspace = (orgId: string) => {
    const switched = lolwapaApi.switchActiveOrganization(orgId);
    setWorkspaceOpen(false);
    setMobileMenuOpen(false);
    pushToast({
      variant: 'success',
      title: `Switched to ${switched.name}`,
      description: `Isolated workspace loaded (${switched.currency} · ${switched.plan}).`,
    });
    if (location.pathname.startsWith('/app/properties/')) {
      navigate('/app/properties');
    }
  };

  const quickResults = useMemo(() => {
    const q = quickQuery.trim().toLowerCase();
    const results: { id: string; group: string; label: string; sub: string; to: string }[] = [];

    snapshot.properties.forEach((p) => {
      if (!q || p.name.toLowerCase().includes(q) || p.address.toLowerCase().includes(q)) {
        results.push({
          id: p.id,
          group: 'Properties',
          label: p.name,
          sub: p.address,
          to: `/app/properties/${p.id}`,
        });
      }
    });

    snapshot.tenants.forEach((t) => {
      if (!q || t.fullName.toLowerCase().includes(q) || t.phone.toLowerCase().includes(q)) {
        results.push({
          id: t.id,
          group: 'Tenants',
          label: t.fullName,
          sub: `${t.phone} · Tenant portal available`,
          to: `/app/tenants`,
        });
      }
    });

    snapshot.tickets.forEach((t) => {
      if (!q || t.title.toLowerCase().includes(q) || t.code.toLowerCase().includes(q)) {
        results.push({
          id: t.id,
          group: 'Tickets',
          label: `${t.code} · ${t.title}`,
          sub: `${t.category} · ${t.urgency}`,
          to: `/app/tickets?ticket=${t.id}`,
        });
      }
    });

    if (
      !q ||
      'super admin'.includes(q) ||
      'multi-tenant'.includes(q) ||
      'tenant portal'.includes(q) ||
      'vendor portal'.includes(q) ||
      'landing'.includes(q)
    ) {
      results.push(
        {
          id: 'super_admin',
          group: 'Platform',
          label: 'Super Admin Console',
          sub: 'Multi-tenant organizations, quotas & DiscHub rails',
          to: '/super-admin',
        },
        {
          id: 'portal_t',
          group: 'Public portals',
          label: 'Open Tenant Portal preview',
          sub: `/t/${primaryTenantToken}`,
          to: `/t/${primaryTenantToken}`,
        },
        {
          id: 'portal_v',
          group: 'Public portals',
          label: 'Open Vendor Portal preview',
          sub: `/v/${primaryVendorToken}`,
          to: `/v/${primaryVendorToken}`,
        },
        {
          id: 'landing_home',
          group: 'Platform',
          label: 'Lolwapa Landing Page',
          sub: 'Public showcase & workspace onboarding',
          to: '/',
        }
      );
    }

    return results.slice(0, 10);
  }, [
    quickQuery,
    snapshot.properties,
    snapshot.tenants,
    snapshot.tickets,
    primaryTenantToken,
    primaryVendorToken,
  ]);

  const toggleQa = (patch: Partial<typeof qa>) => {
    lolwapaApi.setQaConfig(patch);
    setTick((n) => n + 1);
  };

  const renderGroup = (title: string, items: NavItemDef[], onNavigate?: () => void) => (
    <div className="space-y-1">
      <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
        {title}
      </p>
      <div className="space-y-0.5">
        {items.map((item) => {
          const Icon = item.icon;
          const count = item.countKey ? navCounts[item.countKey] : 0;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={onNavigate}
              style={({ isActive }) =>
                isActive
                  ? {
                      background: 'var(--brand-surface-gradient)',
                      color: 'var(--brand-color)',
                      borderColor: 'color-mix(in srgb, var(--brand-color) 18%, transparent)',
                    }
                  : undefined
              }
              className={({ isActive }) =>
                `flex items-center justify-between gap-2 px-3 min-h-[42px] sm:min-h-[36px] rounded-xl text-sm font-medium border border-transparent transition-all whitespace-nowrap ${
                  isActive
                    ? 'font-semibold shadow-[0_1px_2px_rgba(15,23,42,0.04)]'
                    : 'text-slate-600 hover:text-slate-950 hover:bg-slate-100/80'
                }`
              }
            >
              <span className="inline-flex items-center gap-2.5 min-w-0">
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {count > 0 && (
                <span className="text-xs font-mono tabular-nums opacity-80">{count}</span>
              )}
            </NavLink>
          );
        })}
      </div>
    </div>
  );

  const isMoreActive =
    location.pathname.startsWith('/app/tenants') ||
    location.pathname.startsWith('/app/vendors') ||
    location.pathname.startsWith('/app/statements') ||
    location.pathname.startsWith('/app/settings');

  return (
    <div className="min-h-screen bg-canvas-depth flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[248px] lg:fixed lg:inset-y-0 bg-gradient-to-b from-[#FFFDF9] via-white to-[#FAF6F0]/95 border-r border-stone-950/[0.08] shadow-[1px_0_16px_-12px_rgba(35,20,10,0.16)] z-30">
        {/* Brand Row */}
        <div className="h-14 px-4 flex items-center justify-between gap-2 border-b border-stone-950/[0.06]">
          <Link to="/" className="flex items-center min-w-0 group hover:opacity-85 transition-opacity">
            <LolwapaLogo size="sm" />
          </Link>
          <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
            {org.currency}
          </span>
        </div>

        {/* Compact Multi-Tenant Workspace Switcher */}
        <div ref={workspaceMenuRef} className="px-3 pt-3 pb-1 relative">
          <button
            type="button"
            aria-expanded={workspaceOpen}
            aria-haspopup="menu"
            onClick={() => setWorkspaceOpen((v) => !v)}
            className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border border-slate-950/[0.08] bg-slate-50/70 hover:bg-slate-100/70 transition-colors cursor-pointer text-left"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="h-6 w-6 rounded-lg text-white text-[11px] font-bold flex items-center justify-center shrink-0"
                style={{ background: 'var(--brand-gradient)' }}
              >
                {org.name.slice(0, 1).toUpperCase()}
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900 truncate leading-tight">
                  {org.name}
                </p>
                <p className="text-[10px] text-slate-500 font-mono truncate leading-tight mt-0.5 capitalize">
                  {org.plan} · {organizations.length} orgs
                </p>
              </div>
            </div>
            <ChevronsUpDown className="h-3.5 w-3.5 text-slate-400 shrink-0" />
          </button>

          {workspaceOpen && (
            <div
              role="menu"
              className="absolute left-3 right-3 top-[62px] z-40 bg-white border border-slate-950/[0.1] rounded-2xl shadow-[0_18px_40px_-12px_rgba(15,23,42,0.2)] p-1.5 space-y-0.5 animate-modal-in"
            >
              <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Switch workspace
              </p>
              {organizations.map((item) => {
                const isCurrent = item.id === org.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSwitchWorkspace(item.id)}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-left text-xs transition-colors cursor-pointer ${
                      isCurrent
                        ? 'bg-slate-100 font-semibold text-slate-950'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: item.brandColor }}
                      />
                      <span className="truncate">{item.name}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 shrink-0 font-mono text-[10px] text-slate-500">
                      {item.currency}
                      {isCurrent && <Check className="h-3.5 w-3.5 text-emerald-600" />}
                    </span>
                  </button>
                );
              })}
              <div className="pt-1 mt-1 border-t border-stone-100">
                <Link
                  to="/super-admin"
                  onClick={() => setWorkspaceOpen(false)}
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold hover:bg-amber-50/80 transition-colors"
                  style={{ color: 'var(--brand-color)' }}
                >
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                  Super Admin Console
                </Link>
              </div>
            </div>
          )}
        </div>

        <nav aria-label="Primary navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {renderGroup('Portfolio', PORTFOLIO_NAV)}
          {renderGroup('Operations', ADMIN_NAV)}
        </nav>

        {/* Platform Footer: Super Admin + Install App + Portals/QA */}
        <div className="p-3 border-t border-stone-200/80 space-y-1.5 bg-[#FAF7F2]/75">
          <Link
            to="/super-admin"
            className="btn-fluid-gloss w-full flex items-center justify-between gap-2 px-3 min-h-[36px] rounded-xl text-xs font-semibold text-white shadow-xs transition-all hover:opacity-95"
            style={{
              background: 'linear-gradient(135deg, #160C06 0%, #361B0D 56%, #B8531E 100%)',
            }}
          >
            <span className="inline-flex items-center gap-2 truncate">
              <ShieldCheck className="h-3.5 w-3.5 text-amber-300 shrink-0" />
              Super Admin
            </span>
            <span className="text-[10px] font-mono text-amber-200">{organizations.length}</span>
          </Link>
          <PWAInstallButton compact fullWidth />
          <button
            type="button"
            onClick={() => setQaOpen(true)}
            className="w-full flex items-center justify-between gap-2 px-3 min-h-[34px] rounded-xl text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-2 truncate">
              <SlidersHorizontal className="h-3.5 w-3.5 text-slate-500 shrink-0" />
              Portals & QA controls
            </span>
          </button>
        </div>
      </aside>

      {/* Mobile More Sheet / Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex items-end bg-slate-950/45 backdrop-blur-[2px] animate-overlay-in"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileMenuOpen(false);
          }}
        >
          <div className="w-full max-h-[88vh] bg-white rounded-t-3xl flex flex-col border-t border-slate-200 shadow-2xl overflow-hidden animate-drawer-in">
            <div className="flex justify-center pt-2.5 pb-1">
              <div className="w-10 h-1 rounded-full bg-slate-300" aria-hidden="true" />
            </div>
            <div className="px-5 py-3 flex items-center justify-between border-b border-slate-200/80">
              <div className="min-w-0">
                <p className="font-display font-bold text-base text-slate-950 truncate">
                  {org.name}
                </p>
                <p className="text-xs text-slate-500">
                  Switch organization or jump to any portal
                </p>
              </div>
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => setMobileMenuOpen(false)}
                className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
              {/* Mobile Multi-Tenant Workspace Switcher */}
              <div className="px-1 space-y-2">
                <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Workspaces ({organizations.length})
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {organizations.map((item) => {
                    const isCurrent = item.id === org.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSwitchWorkspace(item.id)}
                        className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                          isCurrent
                            ? 'border-slate-900 bg-slate-900 text-white'
                            : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                        }`}
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: item.brandColor }}
                        />
                        <span className="min-w-0">
                          <span className="block text-xs font-semibold truncate">{item.name}</span>
                          <span
                            className={`block text-[10px] font-mono ${
                              isCurrent ? 'text-slate-300' : 'text-slate-500'
                            }`}
                          >
                            {item.currency} · {item.plan}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {renderGroup('Portfolio', PORTFOLIO_NAV, () => setMobileMenuOpen(false))}
              {renderGroup('Operations', ADMIN_NAV, () => setMobileMenuOpen(false))}
            </div>
            <div className="p-4 pb-safe border-t border-slate-200/80 bg-slate-50/70 grid grid-cols-2 gap-2">
              <Button
                variant="secondary"
                size="sm"
                fullWidth
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigate('/super-admin');
                }}
              >
                <ShieldCheck className="h-4 w-4" />
                Super Admin
              </Button>
              <Button
                variant="secondary"
                size="sm"
                fullWidth
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigate(`/t/${primaryTenantToken}`);
                }}
              >
                Tenant portal
              </Button>
              <Button
                variant="secondary"
                size="sm"
                fullWidth
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigate('/');
                }}
              >
                <Globe className="h-4 w-4" />
                Landing page
              </Button>
              <Button
                variant="secondary"
                size="sm"
                fullWidth
                onClick={() => {
                  setMobileMenuOpen(false);
                  setQaOpen(true);
                }}
              >
                <SlidersHorizontal className="h-4 w-4" />
                QA controls
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Viewport */}
      <div className="flex-1 lg:pl-[248px] flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-[52px] lg:h-14 surface-glass border-b border-slate-950/[0.07] px-4 sm:px-6 flex items-center justify-between gap-4">
          {/* Left: Brand on mobile / Breadcrumb on desktop */}
          <div className="flex items-center gap-2 text-sm min-w-0">
            <Link
              to="/"
              className="lg:hidden inline-flex items-center shrink-0"
              aria-label="Lolwapa home"
            >
              <LolwapaLogo size="sm" showWordmark={false} />
            </Link>
            <Link
              to="/app"
              className="text-slate-500 hover:text-slate-900 transition-colors hidden lg:inline whitespace-nowrap"
            >
              {org.name}
            </Link>
            <span className="text-slate-300 hidden lg:inline" aria-hidden="true">
              /
            </span>
            {crumb.parent && (
              <>
                <Link
                  to="/app/properties"
                  className="text-slate-500 hover:text-slate-900 hidden sm:inline whitespace-nowrap"
                >
                  {crumb.parent}
                </Link>
                <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                  /
                </span>
              </>
            )}
            <span className="font-semibold text-slate-950 truncate">{crumb.current}</span>
          </div>

          {/* Right: Quick Search + QA alert if active */}
          <div className="flex items-center gap-2 shrink-0">
            {(qa.emptyMode || qa.simulateError) && (
              <button
                type="button"
                onClick={() => setQaOpen(true)}
                className="min-h-[34px] px-2.5 py-1 rounded-xl text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200 whitespace-nowrap cursor-pointer"
              >
                {qa.emptyMode ? 'Empty QA' : 'Error QA'}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setQuickQuery('');
                setQuickOpen(true);
              }}
              aria-label="Quick search"
              className="min-h-[40px] min-w-[40px] sm:min-h-[34px] sm:min-w-0 sm:px-3 inline-flex items-center justify-center gap-2 rounded-xl border border-slate-950/[0.09] bg-slate-50/80 hover:bg-white hover:border-slate-300 text-xs text-slate-500 transition-colors cursor-pointer"
            >
              <Search className="h-4 w-4 sm:h-3.5 sm:w-3.5 text-slate-500" />
              <span className="hidden sm:inline">Quick jump...</span>
              <kbd className="hidden md:inline font-mono text-[10px] text-slate-400 bg-white border border-slate-200 rounded-md px-1.5 py-0.5">
                ⌘K
              </kbd>
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 pt-4 pb-24 lg:py-5 max-w-[1360px] w-full mx-auto fluid-enter">
          <Outlet />
        </main>
      </div>

      {/* Mobile Fixed Bottom Tab Bar (56px height, ergonomic thumb zone) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 surface-glass border-t border-slate-950/[0.08] pb-safe"
      >
        <div className="grid grid-cols-5 h-14 items-center">
          {MOBILE_PRIMARY_TABS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                style={({ isActive }) =>
                  isActive ? { color: 'var(--brand-color)' } : undefined
                }
                className={({ isActive }) =>
                  `h-full flex flex-col items-center justify-center gap-0.5 transition-colors ${
                    isActive ? 'font-semibold' : 'text-slate-500'
                  }`
                }
              >
                <Icon className="h-5 w-5" />
                <span className="text-[11px] leading-none">{item.label}</span>
              </NavLink>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            style={isMoreActive ? { color: 'var(--brand-color)' } : undefined}
            className={`h-full flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
              isMoreActive ? 'font-semibold' : 'text-slate-500'
            }`}
          >
            <MoreHorizontal className="h-5 w-5" />
            <span className="text-[11px] leading-none">More</span>
          </button>
        </div>
      </nav>

      {/* Quick Jump Command Modal (Cmd/Ctrl + K) */}
      <Modal
        open={quickOpen}
        onClose={() => setQuickOpen(false)}
        title="Quick jump"
        subtitle="Search properties, tenants, maintenance tickets, Super Admin, or public portals."
      >
        <div className="space-y-4">
          <Input
            autoFocus
            placeholder="Type a property name, tenant, ticket code, or 'super admin'..."
            value={quickQuery}
            onChange={(e) => setQuickQuery(e.target.value)}
            aria-label="Search workspace"
          />
          {quickResults.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-6">
              No matches found for &ldquo;{quickQuery}&rdquo;. Try a property name or ticket code.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden">
              {quickResults.map((res) => (
                <button
                  key={res.id}
                  type="button"
                  onClick={() => {
                    setQuickOpen(false);
                    navigate(res.to);
                  }}
                  className="w-full text-left px-4 py-3 hover:bg-slate-50 flex items-center justify-between gap-3 cursor-pointer min-h-[48px]"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{res.label}</p>
                    <p className="text-xs text-slate-500 truncate mt-0.5">{res.sub}</p>
                  </div>
                  <span className="text-xs text-slate-400 shrink-0">{res.group}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </Modal>

      {/* Portals & QA Testing Modal */}
      <Modal
        open={qaOpen}
        onClose={() => setQaOpen(false)}
        title="Public Portals & QA Controls"
        subtitle="Launch tokenized public portals, switch to Super Admin, or toggle edge states."
      >
        <div className="space-y-5">
          <div className="space-y-2.5">
            <h3 className="text-sm font-semibold text-slate-900">Portals & Platform Views</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <Button
                variant="secondary"
                fullWidth
                onClick={() => {
                  setQaOpen(false);
                  navigate(`/t/${primaryTenantToken}`);
                }}
              >
                Tenant Portal
                <ExternalLink className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant="secondary"
                fullWidth
                onClick={() => {
                  setQaOpen(false);
                  navigate(`/v/${primaryVendorToken}`);
                }}
              >
                Vendor Portal
                <ExternalLink className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant="secondary"
                fullWidth
                onClick={() => {
                  setQaOpen(false);
                  navigate('/super-admin');
                }}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Super Admin Console
              </Button>
              <Button
                variant="secondary"
                fullWidth
                onClick={() => {
                  setQaOpen(false);
                  navigate('/');
                }}
              >
                <Globe className="h-3.5 w-3.5" />
                Landing Page
              </Button>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 space-y-2">
            <h3 className="text-sm font-semibold text-slate-900">Verification Toggles</h3>
            <Checkbox
              label="Simulate empty workspace (inspect every empty state & CTA)"
              checked={qa.emptyMode}
              onChange={(e) => toggleQa({ emptyMode: e.target.checked })}
            />
            <Checkbox
              label="Simulate API failures (verify optimistic rollback & retry toast)"
              checked={qa.simulateError}
              onChange={(e) => toggleQa({ simulateError: e.target.checked })}
            />
          </div>

          <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-3">
            <p className="text-xs text-slate-500">Restore all multi-tenant seeded workspaces.</p>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                lolwapaApi.resetDemoData();
                setTick((n) => n + 1);
                pushToast({ variant: 'info', title: 'Platform data reset to initial seed.' });
                setQaOpen(false);
              }}
            >
              Reset seed data
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
