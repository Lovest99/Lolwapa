// src/pages/LandingPage.tsx
// Award-winning Landing Page for Lolwapa:
// - Strict 3-zone Top Bar Contract
// - Magnificent architectural twilight hero with layered contrast scrim & gradient CTAs
// - 4-portal interactive launcher strip (Manager, Tenant, Vendor, Super Admin)
// - Asymmetric Bento capabilities featuring DiscHub local payment logos & Multi-Tenant Super Admin
// - Validated onboarding request form + quiet footer

import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  HardHat,
  Layers,
  Shield,
  Users,
} from 'lucide-react';
import {
  ALL_DISCHUB_RAILS,
  DISCHUB_RAIL_META,
  validators,
} from '../../packages/core/schemas/lolwapa';
import {
  Button,
  DiscHubLogo,
  FluidGloss,
  Input,
  LolwapaLogo,
  PWAInstallButton,
  PaymentRailLogo,
  Select,
  useToast,
} from '../../packages/ui';
import { AtmosphericShaderCanvas } from '../components/webgl/AtmosphericShaderCanvas';

const HERO_IMAGE = '/src/assets/images/hero_lolwapa_architecture_1796354914710.jpg';
const INTERIOR_IMAGE = '/src/assets/images/bento_tenant_lifestyle_1796354915836.jpg';
const AERIAL_IMAGE = '/src/assets/images/bento_estate_aerial_1796354917360.jpg';

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const { pushToast } = useToast();

  const [leadForm, setLeadForm] = useState({
    name: '',
    company: '',
    email: '',
    phone: '',
    units: '25–100 units',
  });
  const [leadErrors, setLeadErrors] = useState<Record<string, string | null>>({});
  const [submitted, setSubmitted] = useState(false);

  const validateLead = (field: keyof typeof leadForm, val: string) => {
    let err: string | null = null;
    if (field === 'name') err = validators.required(val, 'your full name');
    if (field === 'company') err = validators.required(val, 'your agency or estate name');
    if (field === 'email') err = validators.email(val);
    if (field === 'phone') err = validators.phone(val);
    setLeadErrors((p) => ({ ...p, [field]: err }));
    return err;
  };

  const handleLeadSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const fields: (keyof typeof leadForm)[] = ['name', 'company', 'email', 'phone'];
    if (fields.some((f) => validateLead(f, leadForm[f]))) return;
    setSubmitted(true);
    pushToast({
      variant: 'success',
      title: 'Workspace onboarding requested',
      description: `We have queued your multi-tenant trial for ${leadForm.company}.`,
    });
  };

  return (
    <div className="min-h-screen bg-canvas-depth text-[#17110E] flex flex-col">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 h-16 bg-[#140B06]/92 border-b border-white/10 shadow-[0_6px_24px_-12px_rgba(20,11,6,0.72)]">
        <div className="max-w-[1280px] mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
          {/* Zone 1: Official Lolwapa logo & wordmark */}
          <Link to="/" className="whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity">
            <LolwapaLogo size="sm" tone="light" />
          </Link>

          {/* Zone 2: 4 concise single-line nav links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-stone-300"
          >
            <a href="#portals" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Portals
            </a>
            <a href="#dischub" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              DiscHub Pay
            </a>
            <a href="#multitenant" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Multi-Tenant
            </a>
            <a href="#onboarding" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Get Started
            </a>
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="shrink-0">
            <Button size="sm" onClick={() => navigate('/app')}>
              Open Dashboard
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Magnificent Full-Bleed Architectural Hero with WebGL Atmospheric Depth */}
        <section className="relative overflow-hidden surface-dark-depth text-white">
          <img
            src={HERO_IMAGE}
            alt="Contemporary residential courtyard estate in Harare at twilight"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover object-center opacity-50"
          />
          {/* Layered architectural contrast scrim ensuring >7:1 text legibility */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#140B06]/95 via-[#1C0F08]/76 to-[#5A260D]/42"
          />
          <AtmosphericShaderCanvas
            accentHex="#D97236"
            warmHex="#F59E0B"
            intensity={0.95}
            className="absolute inset-0 w-full h-full opacity-75 mix-blend-screen"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#140B06] via-transparent to-[#140B06]/35"
          />

          <div className="relative z-10 max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16 sm:pt-16 sm:pb-20 lg:pt-20 lg:pb-24">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-8 items-stretch">
              {/* Left Dominant Focal Statement */}
              <div className="lg:col-span-7 flex flex-col justify-center space-y-5">
                <p className="text-xs sm:text-sm font-medium text-amber-300 tracking-wide">
                  Property Operations · Zimbabwe · Multi-Tenant SaaS
                </p>

                <h1 className="font-display font-bold tracking-tight text-white leading-[1.06] text-[clamp(2.2rem,4.5vw,3.8rem)] max-w-2xl">
                  Property management built for{' '}
                  <span className="text-gradient-hero">
                    instant local rent and calm operations.
                  </span>
                </h1>

                <p className="text-base sm:text-lg text-stone-200/90 max-w-xl leading-relaxed">
                  Collect rent via EcoCash, InnBucks, O&apos;mari, ZimSwitch, Paynow, and
                  Visa/Mastercard through DiscHub. Dispatch maintenance contractors against live
                  SLAs and run multiple estate agencies from one multi-tenant Super Admin console.
                </p>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
                  <Button size="lg" onClick={() => navigate('/app')}>
                    Launch Manager Dashboard
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                  <button
                    type="button"
                    onClick={() => navigate('/super-admin')}
                    className="btn-fluid-gloss min-h-[48px] px-5 py-2.5 rounded-xl text-sm sm:text-base font-medium text-white bg-gradient-to-b from-[#2A180D]/95 to-[#140B06]/98 hover:from-[#382012] hover:to-[#1C1009] border border-white/20 shadow-[inset_0_1px_0_rgba(255,245,232,0.18),0_10px_24px_-12px_rgba(18,10,5,0.85)] transition-all inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                  >
                    <Shield className="h-4 w-4 text-amber-300" />
                    Super Admin Console
                  </button>
                </div>

                {/* Real Local Payment Logos Strip inside Hero */}
                <div className="pt-4 border-t border-white/15 space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <DiscHubLogo compact light />
                    <span className="text-xs text-stone-400">·</span>
                    <span className="text-xs text-stone-300">
                      Zero-surcharge local settlement
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {ALL_DISCHUB_RAILS.map((rail) => (
                      <PaymentRailLogo key={rail} rail={rail} size="sm" />
                    ))}
                  </div>
                </div>
              </div>

              {/* Right Editorial Live Operations Snapshot Card (FluidGloss dark obsidian, zero backdrop-blur over WebGL) */}
              <div className="lg:col-span-5 flex flex-col justify-end">
                <FluidGloss
                  tone="dark"
                  ambientSheen
                  className="rounded-3xl p-5 sm:p-6 space-y-4"
                >
                  <div className="relative z-10 flex items-center justify-between gap-3 border-b border-white/10 pb-3.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <LolwapaLogo size="sm" showWordmark={false} tone="light" />
                      <div className="min-w-0">
                        <p className="text-xs text-stone-400">Active workspace</p>
                        <p className="font-display font-bold text-base text-white mt-0.5 truncate">
                          Zambezi Crest · Harare
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-mono text-amber-300 shrink-0 tabular-nums">
                      94.2% collected
                    </span>
                  </div>

                  {/* Subtle Fluid Progress Bar */}
                  <div className="relative z-10 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full fluid-bar-fill"
                      style={{
                        width: '94.2%',
                        backgroundImage: 'linear-gradient(90deg, #D97236 0%, #F4A261 100%)',
                      }}
                    />
                  </div>

                  <div className="relative z-10 grid grid-cols-2 gap-3">
                    <div className="rounded-2xl bg-white/[0.06] border border-white/10 p-3.5">
                      <p className="text-xs text-stone-400">Monthly rent roll</p>
                      <p className="font-mono font-bold text-xl text-white tabular-nums mt-1">
                        $10,000
                      </p>
                      <p className="text-[11px] text-amber-300 mt-1">9 of 12 units occupied</p>
                    </div>
                    <div className="rounded-2xl bg-white/[0.06] border border-white/10 p-3.5">
                      <p className="text-xs text-stone-400">Median repair SLA</p>
                      <p className="font-mono font-bold text-xl text-white tabular-nums mt-1">
                        2.1 hrs
                      </p>
                      <p className="text-[11px] text-orange-300 mt-1">2 tickets need attention</p>
                    </div>
                  </div>

                  <div className="relative z-10 space-y-2">
                    <p className="text-xs text-stone-400">Latest DiscHub settlements</p>
                    <div className="space-y-1.5">
                      {[
                        { tenant: 'Farai Moyo · Villa 1B', amount: '$850.00', rail: 'innbucks' as const },
                        { tenant: 'Kudzai Ndlovu · TH 101', amount: '$1,350.00', rail: 'omari' as const },
                        { tenant: 'Tariro Chitando · G1', amount: '$950.00', rail: 'zimswitch' as const },
                      ].map((tx) => (
                        <div
                          key={tx.tenant}
                          className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.05] border border-white/[0.06] px-3 py-2 text-xs"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <PaymentRailLogo rail={tx.rail} size="xs" />
                            <span className="text-stone-200 truncate">{tx.tenant}</span>
                          </div>
                          <span className="font-mono font-semibold text-amber-300 tabular-nums shrink-0">
                            {tx.amount}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </FluidGloss>
              </div>
            </div>
          </div>
        </section>

        {/* Full-Width 4-Column Interactive Portal Switcher Strip (below Hero Split) */}
        <section
          id="portals"
          className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 -mt-7 relative z-10"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {[
              {
                title: 'Manager Dashboard',
                sub: 'Properties, rent ledger, Kanban SLAs & owner PDFs',
                to: '/app',
                icon: Building2,
                cta: 'Open /app',
              },
              {
                title: 'Tenant Portal',
                sub: 'DiscHub local pay, digital lease, notices & repairs',
                to: '/t/tok_rumbi_1a',
                icon: Users,
                cta: 'Preview tenant',
              },
              {
                title: 'Vendor Portal',
                sub: 'Mobile work orders, site photos & job invoicing',
                to: '/v/vtok_tawanda_plumb',
                icon: HardHat,
                cta: 'Preview vendor',
              },
              {
                title: 'Super Admin',
                sub: 'Multi-tenant orgs, quotas & DiscHub routing',
                to: '/super-admin',
                icon: Shield,
                cta: 'Open console',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Link key={item.to} to={item.to} className="group block">
                  <FluidGloss className="h-full p-4 flex flex-col justify-between gap-3">
                    <div className="relative z-10 flex items-start justify-between gap-2">
                      <div
                        className="h-9 w-9 rounded-xl surface-tint-brand border border-stone-200/80 flex items-center justify-center shrink-0"
                        style={{ color: 'var(--brand-color)' }}
                      >
                        <Icon className="h-4.5 w-4.5" />
                      </div>
                      <span
                        className="text-xs font-semibold inline-flex items-center gap-1 group-hover:translate-x-0.5 transition-transform"
                        style={{ color: 'var(--brand-color)' }}
                      >
                        {item.cta}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                    <div className="relative z-10">
                      <h2 className="font-display font-bold text-base text-[#17110E]">
                        {item.title}
                      </h2>
                      <p className="text-xs text-stone-500 mt-1 leading-relaxed">{item.sub}</p>
                    </div>
                  </FluidGloss>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Asymmetric Bento Capabilities Section */}
        <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-7">
          <div className="max-w-2xl">
            <h2 className="font-display font-bold text-2xl sm:text-4xl tracking-tight text-gradient-slate">
              Four connected workflows, zero spreadsheet handoffs.
            </h2>
            <p className="text-sm sm:text-base text-stone-600 mt-2 leading-relaxed">
              Every invoice, tenant payment receipt, contractor dispatch, and multi-agency workspace
              stays reconciled in real time.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            {/* 01. DiscHub Local Payments (Wide Bento Card) */}
            <FluidGloss
              id="dischub"
              interactive={false}
              className="lg:col-span-7 rounded-3xl p-6 sm:p-7 flex flex-col justify-between gap-5"
            >
              <div className="relative z-10 space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <span
                    className="text-xs font-semibold font-mono"
                    style={{ color: 'var(--brand-color)' }}
                  >
                    01. Payments
                  </span>
                  <DiscHubLogo compact />
                </div>
                <h3 className="font-display font-bold text-xl sm:text-2xl text-[#17110E]">
                  Every local payment method in one DiscHub checkout
                </h3>
                <p className="text-sm text-stone-600 leading-relaxed">
                  Tenants tap a tokenized link on WhatsApp and settle rent in seconds using their
                  everyday wallet or bank rail. Receipts issue automatically as pre-signed PDFs.
                </p>
              </div>

              <div className="relative z-10 grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {ALL_DISCHUB_RAILS.map((rail) => {
                  const meta = DISCHUB_RAIL_META[rail];
                  return (
                    <div
                      key={rail}
                      className="gloss-chip rounded-2xl border border-stone-200/80 p-3 flex flex-col items-center justify-center text-center gap-2"
                    >
                      <PaymentRailLogo rail={rail} size="sm" />
                      <div className="min-w-0 w-full">
                        <p className="text-xs font-semibold text-[#17110E] truncate">
                          {meta.shortName}
                        </p>
                        <p className="text-[10px] text-stone-500 truncate">{meta.settlement}</p>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="relative z-10 pt-2.5 flex flex-wrap items-center justify-between gap-3 border-t border-stone-100">
                <span className="text-xs text-stone-500">
                  Real-time DiscHub webhooks + manual bank slip proof verification.
                </span>
                <Link
                  to="/t/tok_rumbi_1a"
                  className="text-xs font-semibold inline-flex items-center gap-1 hover:underline"
                  style={{ color: 'var(--brand-color)' }}
                >
                  Try tenant checkout <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </FluidGloss>

            {/* 02. Tenant Experience Card (Editorial Photo Card) */}
            <FluidGloss
              interactive={false}
              className="lg:col-span-5 rounded-3xl overflow-hidden flex flex-col"
            >
              <div className="relative h-52 sm:h-56 overflow-hidden bg-stone-100">
                <img
                  src={INTERIOR_IMAGE}
                  alt="Sunlit modern apartment living space managed via Lolwapa"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#140B06]/80 via-[#140B06]/20 to-transparent flex items-end p-5">
                  <span className="text-xs font-medium text-white/95 font-mono">
                    02. Resident Portal · No passwords needed
                  </span>
                </div>
              </div>
              <div className="relative z-10 p-6 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <h3 className="font-display font-bold text-xl text-[#17110E]">
                    Everything a tenant needs on one mobile screen
                  </h3>
                  <p className="text-sm text-stone-600 leading-relaxed">
                    Current balance, DiscHub pay-now, digital lease agreement, building notices,
                    direct manager messaging, and 4-photo repair tickets with step-by-step progress.
                  </p>
                </div>
                <div>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => navigate('/t/tok_rumbi_1a')}
                  >
                    Open live tenant portal
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </FluidGloss>

            {/* 03. Multi-Tenant Super Admin Card */}
            <FluidGloss
              id="multitenant"
              tone="dark"
              ambientSheen
              className="lg:col-span-5 rounded-3xl overflow-hidden flex flex-col"
            >
              <div className="relative h-48 overflow-hidden">
                <img
                  src={AERIAL_IMAGE}
                  alt="Multi-building residential portfolio estate at dusk"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover opacity-75"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#140B06] via-[#140B06]/45 to-transparent flex items-end p-5">
                  <span className="text-xs font-medium text-amber-300 font-mono">
                    03. Multi-Tenant Architecture
                  </span>
                </div>
              </div>
              <div className="relative z-10 p-6 flex-1 flex flex-col justify-between gap-5">
                <div className="space-y-2">
                  <h3 className="font-display font-bold text-xl text-white">
                    Run unlimited property agencies from Super Admin
                  </h3>
                  <p className="text-sm text-stone-300 leading-relaxed">
                    Provision isolated workspaces with custom subdomains, brand colors, unit
                    quotas, currency localization (USD, ZWG, ZAR, BWP), and per-tenant DiscHub
                    payment rail switches.
                  </p>
                </div>
                <div className="flex items-center justify-between gap-3 pt-3 border-t border-white/10">
                  <span className="text-xs font-mono text-stone-400">4 agencies live in demo</span>
                  <Button size="sm" onClick={() => navigate('/super-admin')}>
                    <Layers className="h-3.5 w-3.5" />
                    Super Admin
                  </Button>
                </div>
              </div>
            </FluidGloss>

            {/* 04. Proof of Impact & Attributable Testimonial */}
            <FluidGloss
              tone="brand"
              interactive={false}
              className="lg:col-span-7 rounded-3xl p-6 sm:p-7 flex flex-col justify-between gap-5"
            >
              <div className="relative z-10 space-y-1.5">
                <span
                  className="text-xs font-semibold font-mono"
                  style={{ color: 'var(--brand-color)' }}
                >
                  04. Portfolio Proof
                </span>
                <h3 className="font-display font-bold text-xl sm:text-2xl text-[#17110E]">
                  Faster collections, tighter SLAs, automated owner statements
                </h3>
              </div>

              <div className="relative z-10 grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  {
                    value: '94.2%',
                    label: 'Rent settled within 5 days of due date via DiscHub links',
                  },
                  {
                    value: '62% faster',
                    label: 'Contractor turnaround with photo-rich vendor dispatch links',
                  },
                  {
                    value: '1 click',
                    label: 'Monthly owner payout statements generated as PDFs',
                  },
                ].map((stat) => (
                  <div
                    key={stat.value}
                    className="gloss-chip rounded-2xl border border-stone-200/85 p-4"
                  >
                    <p className="font-display font-bold text-2xl text-gradient-brand font-mono tabular-nums">
                      {stat.value}
                    </p>
                    <p className="text-xs text-stone-600 mt-1.5 leading-relaxed">{stat.label}</p>
                  </div>
                ))}
              </div>

              <blockquote className="relative z-10 rounded-2xl bg-white/95 border border-stone-200/80 p-4 sm:p-5 space-y-2">
                <p className="text-sm text-stone-700 leading-relaxed">
                  &ldquo;Before Lolwapa, reconciling bank slips and chasing WhatsApp maintenance
                  messages took our team four days every month. Switching to DiscHub local payment
                  links lifted on-time rent settlement from 71% to 94% in two billing cycles.&rdquo;
                </p>
                <footer className="text-xs text-stone-500">
                  <span className="font-semibold text-[#17110E]">Tatenda Mutasa</span> · Managing
                  Director, Zambezi Crest Properties (Harare)
                </footer>
              </blockquote>
            </FluidGloss>
          </div>
        </section>

        {/* Onboarding Lead Capture Section */}
        <section
          id="onboarding"
          className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pb-16"
        >
          <div className="relative overflow-hidden rounded-3xl surface-dark-depth p-6 sm:p-9 text-white grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <AtmosphericShaderCanvas
              accentHex="#D97236"
              warmHex="#F59E0B"
              intensity={0.75}
              className="absolute inset-0 w-full h-full opacity-60"
            />
            <div className="relative z-10 lg:col-span-6 space-y-4">
              <p className="text-xs font-mono text-amber-300">Ready in under 5 minutes</p>
              <h2 className="font-display font-bold text-2xl sm:text-3xl leading-tight">
                Provision your own branded{' '}
                <span className="text-gradient-hero">Lolwapa workspace.</span>
              </h2>
              <p className="text-sm text-stone-300 leading-relaxed max-w-lg">
                Whether you manage 12 townhouses or operate a multi-branch residential agency,
                Lolwapa gives every property owner clarity and every tenant an effortless way to
                pay locally.
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <Button onClick={() => navigate('/super-admin')}>
                  Provision org in Super Admin
                  <ArrowRight className="h-4 w-4" />
                </Button>
                <button
                  type="button"
                  onClick={() => navigate('/app')}
                  className="btn-fluid-gloss min-h-[44px] px-4 rounded-xl text-sm font-medium text-stone-200 hover:text-white border border-white/15 hover:bg-white/10 transition-colors cursor-pointer"
                >
                  Explore demo workspace
                </button>
              </div>
            </div>

            <div className="relative z-10 lg:col-span-6">
              {submitted ? (
                <div className="surface-card text-[#17110E] p-6 space-y-3">
                  <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                    <CheckCircle2 className="h-5 w-5" />
                  </div>
                  <h3 className="font-display font-bold text-lg">Onboarding request received</h3>
                  <p className="text-sm text-stone-600 leading-relaxed">
                    Thank you, {leadForm.name}. We will send DiscHub merchant activation and your
                    dedicated workspace link for <strong>{leadForm.company}</strong> to{' '}
                    <span className="font-mono">{leadForm.email}</span>.
                  </p>
                  <Button size="sm" onClick={() => navigate('/app')}>
                    Open live dashboard now
                  </Button>
                </div>
              ) : (
                <form
                  onSubmit={handleLeadSubmit}
                  className="surface-card text-[#17110E] p-5 sm:p-6 space-y-3.5 shadow-xl"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Input
                      label="Your name"
                      required
                      placeholder="e.g. Chipo Chigumba"
                      value={leadForm.name}
                      onChange={(e) => setLeadForm({ ...leadForm, name: e.target.value })}
                      onBlur={(e) => validateLead('name', e.target.value)}
                      error={leadErrors.name}
                    />
                    <Input
                      label="Agency / Portfolio name"
                      required
                      placeholder="e.g. Msasa Urban Living"
                      value={leadForm.company}
                      onChange={(e) => setLeadForm({ ...leadForm, company: e.target.value })}
                      onBlur={(e) => validateLead('company', e.target.value)}
                      error={leadErrors.company}
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Input
                      label="Work email"
                      type="email"
                      required
                      placeholder="you@agency.co.zw"
                      value={leadForm.email}
                      onChange={(e) => setLeadForm({ ...leadForm, email: e.target.value })}
                      onBlur={(e) => validateLead('email', e.target.value)}
                      error={leadErrors.email}
                    />
                    <Input
                      label="Phone / WhatsApp"
                      type="tel"
                      required
                      placeholder="+263 77 000 0000"
                      value={leadForm.phone}
                      onChange={(e) => setLeadForm({ ...leadForm, phone: e.target.value })}
                      onBlur={(e) => validateLead('phone', e.target.value)}
                      error={leadErrors.phone}
                    />
                  </div>
                  <Select
                    label="Portfolio size"
                    value={leadForm.units}
                    onChange={(e) => setLeadForm({ ...leadForm, units: e.target.value })}
                    options={[
                      { value: '1–25 units', label: '1–25 residential units (Starter)' },
                      { value: '25–100 units', label: '25–100 residential units (Growth)' },
                      { value: '100+ units', label: '100+ units / Multi-branch (Enterprise)' },
                    ]}
                  />
                  <Button type="submit" fullWidth size="lg">
                    Request Multi-Tenant Onboarding
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </form>
              )}
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="bg-[#FFFDF9] border-t border-stone-200/80">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-7 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-stone-500">
          <div className="flex items-center gap-3">
            <LolwapaLogo size="xs" />
            <span>·</span>
            <span>Harare · Bulawayo · Victoria Falls</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <Link to="/app" className="hover:text-[#17110E] transition-colors">
              Manager Dashboard
            </Link>
            <Link to="/t/tok_rumbi_1a" className="hover:text-[#17110E] transition-colors">
              Tenant Portal
            </Link>
            <Link to="/v/vtok_tawanda_plumb" className="hover:text-[#17110E] transition-colors">
              Vendor Portal
            </Link>
            <Link to="/super-admin" className="hover:text-[#17110E] transition-colors">
              Super Admin
            </Link>
            <PWAInstallButton compact />
          </div>
        </div>
      </footer>
    </div>
  );
};
