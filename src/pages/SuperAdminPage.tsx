// src/pages/SuperAdminPage.tsx
// Super Admin Multi-Tenant Management Console (/super-admin)
// Enables provisioning isolated tenant organizations, switching active workspaces, managing unit quotas,
// subscription tiers, status suspension/activation, per-organization DiscHub payment rails, and audit trails.

import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  Check,
  ExternalLink,
  Globe,
  Layers,
  Plus,
  Shield,
  Sliders,
} from 'lucide-react';
import { lolwapaApi } from '../../packages/core/api-client/lolwapa';
import {
  ALL_DISCHUB_RAILS,
  DISCHUB_RAIL_META,
  PLAN_LABELS,
  formatCurrency,
  formatDateTime,
  formatShortDate,
  validators,
  type CurrencyCode,
  type DiscHubLocalRail,
  type OrgStatus,
  type SubscriptionPlan,
  type TenantOrganizationSummary,
} from '../../packages/core/schemas/lolwapa';
import {
  Button,
  DiscHubLogo,
  Drawer,
  EmptyState,
  FluidGloss,
  Input,
  LolwapaLogo,
  Modal,
  PWAInstallButton,
  PaymentRailLogo,
  Select,
  Skeleton,
  Tabs,
  useToast,
} from '../../packages/ui';
import { AtmosphericShaderCanvas } from '../components/webgl/AtmosphericShaderCanvas';
import { useLolwapaQuery } from '../hooks/useLolwapaData';

type AdminTab = 'orgs' | 'gateway' | 'audit';
type OrgFilter = 'all' | OrgStatus;

const ORG_STATUS_STYLES: Record<OrgStatus, string> = {
  active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  trial: 'bg-amber-50 text-amber-700 border-amber-200',
  suspended: 'bg-red-50 text-red-700 border-red-200',
};

export const SuperAdminPage: React.FC = () => {
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const { data, loading, error, reload } = useLolwapaQuery(() =>
    lolwapaApi.getSuperAdminOverview()
  );

  const [tab, setTab] = useState<AdminTab>('orgs');
  const [statusFilter, setStatusFilter] = useState<OrgFilter>('all');
  const [search, setSearch] = useState('');

  // Provision new tenant org modal
  const [provisionOpen, setProvisionOpen] = useState(false);
  const [provisioning, setProvisioning] = useState(false);
  const [newOrg, setNewOrg] = useState({
    name: '',
    slug: '',
    customDomain: '',
    currency: 'USD' as CurrencyCode,
    timezone: 'Africa/Harare',
    brandColor: '#B8531E',
    plan: 'growth' as SubscriptionPlan,
    unitQuota: '100',
    adminEmail: '',
    enabledPaymentRails: [
      'ecocash',
      'innbucks',
      'omari',
      'zimswitch',
      'paynow',
      'visa_mastercard',
    ] as DiscHubLocalRail[],
  });
  const [newOrgErrors, setNewOrgErrors] = useState<Record<string, string | null>>({});

  // Selected org drawer
  const [selectedOrg, setSelectedOrg] = useState<TenantOrganizationSummary | null>(null);
  const [editDrawerState, setEditDrawerState] = useState<{
    plan: SubscriptionPlan;
    status: OrgStatus;
    unitQuota: string;
    brandColor: string;
    customDomain: string;
    enabledPaymentRails: DiscHubLocalRail[];
  } | null>(null);
  const [savingOrg, setSavingOrg] = useState(false);

  // Platform fee rate editor
  const [feeInput, setFeeInput] = useState<string>('');
  const [savingFee, setSavingFee] = useState(false);

  const organizations = data?.organizations ?? [];

  const filteredOrgs = useMemo(() => {
    return organizations.filter((org) => {
      if (statusFilter !== 'all' && org.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          org.name.toLowerCase().includes(q) ||
          org.slug.toLowerCase().includes(q) ||
          org.adminEmail.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [organizations, statusFilter, search]);

  const openManageDrawer = (org: TenantOrganizationSummary) => {
    setSelectedOrg(org);
    setEditDrawerState({
      plan: org.plan,
      status: org.status,
      unitQuota: String(org.unitQuota),
      brandColor: org.brandColor,
      customDomain: org.customDomain ?? `${org.slug}.lolwapa.app`,
      enabledPaymentRails: [...org.enabledPaymentRails],
    });
  };

  const handleImpersonate = (org: TenantOrganizationSummary) => {
    if (org.status === 'suspended') {
      pushToast({
        variant: 'error',
        title: `${org.name} is suspended`,
        description: 'Reactivate the organization first before entering its workspace.',
      });
      return;
    }
    lolwapaApi.switchActiveOrganization(org.id);
    pushToast({
      variant: 'success',
      title: `Switched workspace to ${org.name}`,
      description: `Isolated tenant database & ${org.currency} currency loaded.`,
    });
    navigate('/app');
  };

  const validateNewField = (field: string, val: string) => {
    let err: string | null = null;
    if (field === 'name') err = validators.required(val, 'an organization name');
    if (field === 'slug') err = validators.slug(val);
    if (field === 'adminEmail') err = validators.email(val);
    if (field === 'brandColor') err = validators.hexColor(val);
    if (field === 'unitQuota') err = validators.positiveNumber(val, 'unit quota');
    setNewOrgErrors((p) => ({ ...p, [field]: err }));
    return err;
  };

  const handleProvisionOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    const checks = [
      validateNewField('name', newOrg.name),
      validateNewField('slug', newOrg.slug),
      validateNewField('adminEmail', newOrg.adminEmail),
      validateNewField('brandColor', newOrg.brandColor),
      validateNewField('unitQuota', newOrg.unitQuota),
    ];
    if (checks.some(Boolean)) return;

    setProvisioning(true);
    try {
      const created = await lolwapaApi.createOrganization({
        name: newOrg.name,
        slug: newOrg.slug,
        customDomain: newOrg.customDomain,
        currency: newOrg.currency,
        timezone: newOrg.timezone,
        brandColor: newOrg.brandColor,
        plan: newOrg.plan,
        unitQuota: Number(newOrg.unitQuota),
        adminEmail: newOrg.adminEmail,
        enabledPaymentRails: newOrg.enabledPaymentRails,
      });
      pushToast({
        variant: 'success',
        title: `${created.name} provisioned`,
        description: `Tenant workspace ${created.slug}.lolwapa.app is ready to launch.`,
        actionLabel: 'Enter workspace',
        onAction: () => {
          lolwapaApi.switchActiveOrganization(created.id);
          navigate('/app');
        },
      });
      setProvisionOpen(false);
      setNewOrg({
        name: '',
        slug: '',
        customDomain: '',
        currency: 'USD',
        timezone: 'Africa/Harare',
        brandColor: '#B8531E',
        plan: 'growth',
        unitQuota: '100',
        adminEmail: '',
        enabledPaymentRails: [
          'ecocash',
          'innbucks',
          'omari',
          'zimswitch',
          'paynow',
          'visa_mastercard',
        ],
      });
      setNewOrgErrors({});
    } catch (err) {
      pushToast({
        variant: 'error',
        title: 'Could not provision organization',
        description: err instanceof Error ? err.message : 'Please check your inputs.',
      });
    } finally {
      setProvisioning(false);
    }
  };

  const handleSaveOrgConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrg || !editDrawerState) return;
    setSavingOrg(true);
    try {
      await lolwapaApi.updateOrganizationAdmin(selectedOrg.id, {
        plan: editDrawerState.plan,
        status: editDrawerState.status,
        unitQuota: Math.max(10, Number(editDrawerState.unitQuota) || 50),
        brandColor: editDrawerState.brandColor,
        customDomain: editDrawerState.customDomain,
        enabledPaymentRails: editDrawerState.enabledPaymentRails,
      });
      pushToast({
        variant: 'success',
        title: `${selectedOrg.name} updated`,
        description: 'Quota, branding, and DiscHub payment rails saved.',
      });
      setSelectedOrg(null);
    } catch (err) {
      pushToast({
        variant: 'error',
        title: 'Update failed',
        description: err instanceof Error ? err.message : 'Try again.',
      });
    } finally {
      setSavingOrg(false);
    }
  };

  const toggleRailInList = (
    list: DiscHubLocalRail[],
    rail: DiscHubLocalRail
  ): DiscHubLocalRail[] => {
    if (list.includes(rail)) {
      return list.length > 1 ? list.filter((r) => r !== rail) : list;
    }
    return [...list, rail];
  };

  if (loading && !data) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] p-6 max-w-6xl mx-auto space-y-6">
        <Skeleton className="h-14 w-full rounded-2xl" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          {[1, 2, 3, 4].map((n) => (
            <Skeleton key={n} className="h-24 w-full rounded-2xl" />
          ))}
        </div>
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] p-6 flex items-center justify-center">
        <EmptyState
          title="Could not load Super Admin console"
          description={error ?? 'Retry loading multi-tenant platform metrics.'}
          ctaLabel="Retry"
          onCta={reload}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-canvas-depth flex flex-col">
      {/* Compact Dark Espresso Gradient Super Admin Top Bar */}
      <header className="sticky top-0 z-30 h-14 bg-gradient-to-r from-[#120A05] via-[#23140A] to-[#1A0F08] border-b border-white/10 shadow-[0_6px_22px_-12px_rgba(20,11,6,0.68)] text-white">
        <div className="max-w-[1280px] mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              to="/"
              className="whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity"
            >
              <LolwapaLogo size="sm" tone="light" />
            </Link>
            <span className="text-white/25" aria-hidden="true">
              /
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-amber-200 truncate">
              <Shield className="h-3.5 w-3.5 shrink-0" />
              Super Admin
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden sm:inline-flex">
              <PWAInstallButton tone="light" compact />
            </span>
            <Link
              to="/app"
              className="min-h-[38px] px-3 rounded-xl text-xs font-medium text-stone-200 hover:text-white bg-white/8 hover:bg-white/15 border border-white/15 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              Active Dashboard
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
            <Button size="sm" onClick={() => setProvisionOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              New Org
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-5 space-y-5 fluid-enter">
        {/* Compact Hero Header with WebGL Atmospheric Depth */}
        <div className="relative overflow-hidden rounded-3xl surface-dark-depth gloss-sheen-ambient text-white p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <AtmosphericShaderCanvas
            accentHex="#D97236"
            warmHex="#F59E0B"
            intensity={0.85}
            className="absolute inset-0 w-full h-full opacity-70"
          />
          <div className="relative z-10 space-y-1">
            <p className="text-xs font-mono text-amber-300">Multi-Tenant Control Plane</p>
            <h1 className="font-display font-bold text-2xl sm:text-[28px] tracking-tight text-gradient-hero">
              Tenant Organizations & DiscHub Routing
            </h1>
            <p className="text-xs sm:text-sm text-stone-300 max-w-2xl">
              Provision isolated property management agencies, enforce unit quotas, configure local
              DiscHub payment rails per tenant, and switch directly into any organization workspace.
            </p>
          </div>
          <div className="relative z-10 shrink-0">
            <Button size="md" onClick={() => setProvisionOpen(true)}>
              <Plus className="h-4 w-4" />
              Provision Organization
            </Button>
          </div>
        </div>

        {/* 4 Compact Platform KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <FluidGloss interactive={false} className="p-4">
            <p className="text-xs text-stone-500">Tenant organizations</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-gradient-slate mt-1">
              {data.totalOrgs}
            </p>
            <p className="text-xs text-emerald-700 font-medium mt-1">
              {data.activeOrgs} active · {data.totalOrgs - data.activeOrgs} trial/paused
            </p>
          </FluidGloss>
          <FluidGloss interactive={false} className="p-4">
            <p className="text-xs text-stone-500">Units managed</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-gradient-slate mt-1">
              {data.totalUnits}
            </p>
            <p className="text-xs text-stone-500 mt-1">
              Across {data.totalProperties} properties
            </p>
          </FluidGloss>
          <FluidGloss tone="brand" interactive={false} className="p-4">
            <p className="text-xs text-stone-600">Monthly DiscHub GMV (USD eq.)</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-gradient-brand mt-1">
              {formatCurrency(data.monthlyPlatformGmv, 'USD')}
            </p>
            <p className="text-xs font-medium mt-1" style={{ color: 'var(--brand-color)' }}>
              Multi-currency settled
            </p>
          </FluidGloss>
          <FluidGloss interactive={false} className="p-4">
            <p className="text-xs text-stone-500">Platform fee rate</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-gradient-slate mt-1">
              {data.platformFeeRate.toFixed(2)}%
            </p>
            <p className="text-xs text-stone-500 mt-1">DiscHub instant clearing</p>
          </FluidGloss>
        </div>

        {/* Zero-Scroll Navigation Tabs */}
        <Tabs<AdminTab>
          variant="underline"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'orgs', label: 'Organizations', count: data.totalOrgs },
            { value: 'gateway', label: 'DiscHub Gateway', count: ALL_DISCHUB_RAILS.length },
            { value: 'audit', label: 'Audit Log', count: data.auditLog.length },
          ]}
        />

        {/* TAB 1: Multi-Tenant Organizations Directory */}
        {tab === 'orgs' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <Tabs<OrgFilter>
                value={statusFilter}
                onChange={setStatusFilter}
                options={[
                  { value: 'all', label: 'All', count: organizations.length },
                  {
                    value: 'active',
                    label: 'Active',
                    count: organizations.filter((o) => o.status === 'active').length,
                  },
                  {
                    value: 'trial',
                    label: 'Trial',
                    count: organizations.filter((o) => o.status === 'trial').length,
                  },
                  {
                    value: 'suspended',
                    label: 'Paused',
                    count: organizations.filter((o) => o.status === 'suspended').length,
                  },
                ]}
              />
              <div className="sm:w-64">
                <Input
                  placeholder="Search org, slug, or admin..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  aria-label="Search organizations"
                />
              </div>
            </div>

            {filteredOrgs.length === 0 ? (
              <EmptyState
                icon={<Layers className="h-5 w-5" />}
                title="No organizations match your filter"
                description="Reset filters or provision a new isolated tenant workspace."
                ctaLabel="Reset filters"
                onCta={() => {
                  setStatusFilter('all');
                  setSearch('');
                }}
              />
            ) : (
              <>
                {/* Mobile Native Cards */}
                <div className="md:hidden space-y-3">
                  {filteredOrgs.map((org) => {
                    const isActiveWs = org.id === data.activeOrgId;
                    const quotaPct = Math.min(
                      100,
                      Math.round((org.unitsUsed / Math.max(1, org.unitQuota)) * 100)
                    );
                    return (
                      <div key={org.id} className="surface-card p-4 space-y-3">
                        <div className="flex items-start justify-between gap-2.5">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className="h-9 w-9 rounded-xl text-white font-display font-bold text-sm flex items-center justify-center shrink-0 shadow-xs"
                              style={{ backgroundColor: org.brandColor }}
                            >
                              {org.name.slice(0, 1).toUpperCase()}
                            </span>
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-slate-950 truncate">
                                {org.name}
                              </p>
                              <p className="text-xs font-mono text-slate-500 truncate">
                                {org.customDomain || `${org.slug}.lolwapa.app`}
                              </p>
                            </div>
                          </div>
                          <span
                            className={`text-[11px] font-medium px-2 py-0.5 rounded-lg border capitalize shrink-0 ${ORG_STATUS_STYLES[org.status]}`}
                          >
                            {org.status}
                          </span>
                        </div>

                        <div className="grid grid-cols-3 gap-2 text-xs bg-slate-50 rounded-xl p-2.5">
                          <div>
                            <span className="text-slate-400 block">Plan</span>
                            <span className="font-semibold text-slate-900">
                              {PLAN_LABELS[org.plan]}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400 block">Units</span>
                            <span className="font-mono font-semibold text-slate-900 tabular-nums">
                              {org.unitsUsed}/{org.unitQuota}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400 block">Currency</span>
                            <span className="font-mono font-semibold text-slate-900">
                              {org.currency}
                            </span>
                          </div>
                        </div>

                        <div className="h-1.5 w-full rounded-full bg-stone-100 overflow-hidden">
                          <div
                            className="h-full rounded-full fluid-bar-fill"
                            style={{ width: `${Math.max(4, quotaPct)}%`, backgroundColor: org.brandColor }}
                          />
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {org.enabledPaymentRails.map((rail) => (
                            <PaymentRailLogo key={rail} rail={rail} size="xs" />
                          ))}
                        </div>

                        <div className="grid grid-cols-2 gap-2 pt-1">
                          <Button
                            size="sm"
                            variant="secondary"
                            fullWidth
                            onClick={() => openManageDrawer(org)}
                          >
                            <Sliders className="h-3.5 w-3.5" />
                            Configure
                          </Button>
                          <Button
                            size="sm"
                            fullWidth
                            onClick={() => handleImpersonate(org)}
                          >
                            {isActiveWs ? 'Current App' : 'Open App'}
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Table */}
                <div className="hidden md:block surface-card overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-stone-200/80 bg-stone-50/75 text-xs text-stone-500">
                          <th className="text-left font-medium px-5 py-3">Organization & Domain</th>
                          <th className="text-left font-medium px-4 py-3">Plan & Quota</th>
                          <th className="text-left font-medium px-4 py-3">DiscHub Rails</th>
                          <th className="text-right font-medium px-4 py-3">Monthly Settled</th>
                          <th className="text-left font-medium px-4 py-3">Status</th>
                          <th className="text-right font-medium px-5 py-3">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100">
                        {filteredOrgs.map((org) => {
                          const isActiveWs = org.id === data.activeOrgId;
                          const quotaPct = Math.min(
                            100,
                            Math.round((org.unitsUsed / Math.max(1, org.unitQuota)) * 100)
                          );
                          return (
                            <tr key={org.id} className="hover:bg-stone-50/70 transition-colors">
                              <td className="px-5 py-3">
                                <div className="flex items-center gap-3">
                                  <span
                                    className="h-9 w-9 rounded-xl text-white font-display font-bold text-sm flex items-center justify-center shrink-0"
                                    style={{ backgroundColor: org.brandColor }}
                                  >
                                    {org.name.slice(0, 1).toUpperCase()}
                                  </span>
                                  <div className="min-w-0">
                                    <p className="font-semibold text-[#17110E] flex items-center gap-2">
                                      <span>{org.name}</span>
                                      {isActiveWs && (
                                        <span
                                          className="text-[10px] font-mono font-semibold"
                                          style={{ color: 'var(--brand-color)' }}
                                        >
                                          · Active session
                                        </span>
                                      )}
                                    </p>
                                    <p className="text-xs font-mono text-stone-500">
                                      {org.customDomain || `${org.slug}.lolwapa.app`} · {org.currency}
                                    </p>
                                  </div>
                                </div>
                              </td>
                              <td className="px-4 py-3">
                                <p className="text-xs font-semibold text-stone-900">
                                  {PLAN_LABELS[org.plan]} ·{' '}
                                  <span className="font-mono tabular-nums">
                                    {org.unitsUsed}/{org.unitQuota} units
                                  </span>
                                </p>
                                <div className="mt-1.5 h-1.5 w-28 rounded-full bg-stone-100 overflow-hidden">
                                  <div
                                    className="h-full rounded-full fluid-bar-fill"
                                    style={{
                                      width: `${Math.max(5, quotaPct)}%`,
                                      backgroundColor: org.brandColor,
                                    }}
                                  />
                                </div>
                              </td>
                              <td className="px-4 py-3.5">
                                <div className="flex flex-wrap items-center gap-1 max-w-[200px]">
                                  {org.enabledPaymentRails.map((rail) => (
                                    <PaymentRailLogo key={rail} rail={rail} size="xs" />
                                  ))}
                                </div>
                              </td>
                              <td className="px-4 py-3.5 text-right font-mono tabular-nums font-semibold text-slate-950">
                                {formatCurrency(org.monthlyGmv, org.currency)}
                              </td>
                              <td className="px-4 py-3.5">
                                <span
                                  className={`inline-flex items-center px-2.5 py-0.5 rounded-lg text-xs font-medium border capitalize ${ORG_STATUS_STYLES[org.status]}`}
                                >
                                  {org.status}
                                </span>
                              </td>
                              <td className="px-5 py-3.5 text-right">
                                <div className="inline-flex items-center gap-2">
                                  <Button
                                    size="sm"
                                    variant="secondary"
                                    onClick={() => openManageDrawer(org)}
                                  >
                                    Configure
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant={isActiveWs ? 'secondary' : 'primary'}
                                    onClick={() => handleImpersonate(org)}
                                  >
                                    {isActiveWs ? 'Open' : 'Switch'}
                                    <ArrowRight className="h-3.5 w-3.5" />
                                  </Button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* TAB 2: DiscHub Global Payment Gateway Configuration */}
        {tab === 'gateway' && (
          <div className="space-y-5">
            <div className="surface-card p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <DiscHubLogo />
                <p className="text-xs sm:text-sm text-slate-600 max-w-xl">
                  All Zimbabwe and regional payment rails are routed through DiscHub Gateway with
                  automated tenant-org merchant sub-accounts and instant ledger reconciliation.
                </p>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const num = Number(feeInput || data.platformFeeRate);
                  if (Number.isNaN(num) || num < 0 || num > 10) {
                    pushToast({
                      variant: 'error',
                      title: 'Invalid settlement fee',
                      description: 'Enter a fee percentage between 0% and 10%.',
                    });
                    return;
                  }
                  setSavingFee(true);
                  try {
                    await lolwapaApi.updatePlatformFeeRate(num);
                    pushToast({
                      variant: 'success',
                      title: `Platform fee updated to ${num.toFixed(2)}%`,
                    });
                    setFeeInput('');
                  } finally {
                    setSavingFee(false);
                  }
                }}
                className="flex items-end gap-2 shrink-0"
              >
                <div className="w-32">
                  <Input
                    label="Platform fee (%)"
                    type="number"
                    step="0.1"
                    min="0"
                    max="10"
                    placeholder={String(data.platformFeeRate)}
                    value={feeInput}
                    onChange={(e) => setFeeInput(e.target.value)}
                  />
                </div>
                <Button type="submit" loading={savingFee}>
                  Update
                </Button>
              </form>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {ALL_DISCHUB_RAILS.map((rail) => {
                const meta = DISCHUB_RAIL_META[rail];
                const enabledOrgs = organizations.filter((o) =>
                  o.enabledPaymentRails.includes(rail)
                ).length;
                return (
                  <FluidGloss key={rail} className="p-4 space-y-3">
                    <div className="relative z-10 flex items-center justify-between gap-3">
                      <PaymentRailLogo rail={rail} size="md" />
                      <span className="text-xs font-mono text-emerald-700 font-semibold">
                        {meta.settlement}
                      </span>
                    </div>
                    <div className="relative z-10">
                      <h3 className="text-sm font-bold text-[#17110E]">{meta.name}</h3>
                      <p className="text-xs text-stone-500 mt-0.5">{meta.subtitle}</p>
                    </div>
                    <div className="relative z-10 pt-2 border-t border-stone-100 flex items-center justify-between text-xs text-stone-600">
                      <span>Enabled on</span>
                      <span className="font-mono font-semibold text-[#17110E] tabular-nums">
                        {enabledOrgs} / {organizations.length} orgs
                      </span>
                    </div>
                  </FluidGloss>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: Platform Audit Log */}
        {tab === 'audit' && (
          <div className="surface-card divide-y divide-slate-100 overflow-hidden">
            {data.auditLog.map((ev) => (
              <div
                key={ev.id}
                className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-950">{ev.action}</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {ev.actor} · Target: <span className="font-medium text-slate-700">{ev.targetOrgName}</span> ·{' '}
                    <span className="capitalize">{ev.category}</span>
                  </p>
                </div>
                <span className="text-xs font-mono tabular-nums text-slate-400 shrink-0">
                  {formatDateTime(ev.timestamp)}
                </span>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Provision New Tenant Organization Modal */}
      <Modal
        open={provisionOpen}
        onClose={() => setProvisionOpen(false)}
        title="Provision new tenant organization"
        subtitle="Create an isolated multi-tenant workspace with custom branding, currency, and DiscHub rails."
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setProvisionOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="provision-org-form" loading={provisioning}>
              Provision workspace
            </Button>
          </>
        }
      >
        <form id="provision-org-form" onSubmit={handleProvisionOrg} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Input
              label="Organization name"
              required
              placeholder="e.g. Nyanga Mountain Estates"
              value={newOrg.name}
              onChange={(e) => {
                const name = e.target.value;
                const autoSlug = name
                  .toLowerCase()
                  .replace(/[^a-z0-9]+/g, '-')
                  .replace(/^-|-$/g, '');
                setNewOrg((prev) => ({
                  ...prev,
                  name,
                  slug: prev.slug === '' || prev.slug === autoSlug.slice(0, -1) ? autoSlug : prev.slug,
                }));
              }}
              onBlur={(e) => validateNewField('name', e.target.value)}
              error={newOrgErrors.name}
            />
            <Input
              label="Subdomain slug"
              required
              placeholder="nyanga-estates"
              hint={newOrg.slug ? `${newOrg.slug}.lolwapa.app` : 'Lowercase letters & hyphens'}
              value={newOrg.slug}
              onChange={(e) => setNewOrg({ ...newOrg, slug: e.target.value.toLowerCase() })}
              onBlur={(e) => validateNewField('slug', e.target.value)}
              error={newOrgErrors.slug}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Input
              label="Primary admin email"
              type="email"
              required
              placeholder="admin@nyangaestates.co.zw"
              value={newOrg.adminEmail}
              onChange={(e) => setNewOrg({ ...newOrg, adminEmail: e.target.value })}
              onBlur={(e) => validateNewField('adminEmail', e.target.value)}
              error={newOrgErrors.adminEmail}
            />
            <Input
              label="Custom portal domain (optional)"
              placeholder="portal.nyangaestates.co.zw"
              value={newOrg.customDomain}
              onChange={(e) => setNewOrg({ ...newOrg, customDomain: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <Select
              label="Currency"
              value={newOrg.currency}
              onChange={(e) =>
                setNewOrg({ ...newOrg, currency: e.target.value as CurrencyCode })
              }
              options={[
                { value: 'USD', label: 'USD ($)' },
                { value: 'ZWG', label: 'ZWG (ZiG)' },
                { value: 'ZAR', label: 'ZAR (R)' },
                { value: 'BWP', label: 'BWP (P)' },
              ]}
            />
            <Select
              label="Plan tier"
              value={newOrg.plan}
              onChange={(e) =>
                setNewOrg({ ...newOrg, plan: e.target.value as SubscriptionPlan })
              }
              options={[
                { value: 'starter', label: 'Starter (up to 40 units)' },
                { value: 'growth', label: 'Growth (up to 120 units)' },
                { value: 'enterprise', label: 'Enterprise (250+ units)' },
              ]}
            />
            <Input
              label="Unit quota"
              type="number"
              min={1}
              required
              value={newOrg.unitQuota}
              onChange={(e) => setNewOrg({ ...newOrg, unitQuota: e.target.value })}
              onBlur={(e) => validateNewField('unitQuota', e.target.value)}
              error={newOrgErrors.unitQuota}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Select
              label="Timezone"
              value={newOrg.timezone}
              onChange={(e) => setNewOrg({ ...newOrg, timezone: e.target.value })}
              options={[
                { value: 'Africa/Harare', label: 'Africa/Harare (CAT)' },
                { value: 'Africa/Johannesburg', label: 'Africa/Johannesburg (SAST)' },
                { value: 'Africa/Gaborone', label: 'Africa/Gaborone (CAT)' },
                { value: 'Africa/Windhoek', label: 'Africa/Windhoek (CAT)' },
              ]}
            />
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-slate-800">Brand color</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={
                    /^#[0-9A-Fa-f]{6}$/.test(newOrg.brandColor) ? newOrg.brandColor : '#B8531E'
                  }
                  onChange={(e) => setNewOrg({ ...newOrg, brandColor: e.target.value })}
                  className="h-10 w-12 rounded-xl border border-stone-200 p-1 bg-white cursor-pointer"
                />
                <div className="flex-1">
                  <Input
                    value={newOrg.brandColor}
                    onChange={(e) => setNewOrg({ ...newOrg, brandColor: e.target.value })}
                    onBlur={(e) => validateNewField('brandColor', e.target.value)}
                    error={newOrgErrors.brandColor}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-2 pt-1">
            <p className="text-xs font-semibold text-stone-700">
              Enabled DiscHub local payment rails
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {ALL_DISCHUB_RAILS.map((rail) => {
                const active = newOrg.enabledPaymentRails.includes(rail);
                return (
                  <button
                    key={rail}
                    type="button"
                    onClick={() =>
                      setNewOrg((prev) => ({
                        ...prev,
                        enabledPaymentRails: toggleRailInList(prev.enabledPaymentRails, rail),
                      }))
                    }
                    className={`flex items-center gap-2 p-2 rounded-xl border text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-amber-700 bg-amber-50/75'
                        : 'border-stone-200 bg-white opacity-60 hover:opacity-100'
                    }`}
                  >
                    <PaymentRailLogo rail={rail} size="xs" />
                    <span className="text-xs font-medium text-stone-900 truncate flex-1">
                      {DISCHUB_RAIL_META[rail].shortName}
                    </span>
                    {active && <Check className="h-3.5 w-3.5 text-amber-700 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        </form>
      </Modal>

      {/* Organization Management Drawer */}
      <Drawer
        open={Boolean(selectedOrg && editDrawerState)}
        onClose={() => setSelectedOrg(null)}
        title={selectedOrg?.name ?? 'Organization'}
        subtitle={
          selectedOrg
            ? `Merchant ${selectedOrg.dischubMerchantId} · Created ${formatShortDate(selectedOrg.createdAt)}`
            : undefined
        }
        footer={
          selectedOrg && (
            <div className="flex flex-wrap items-center justify-between gap-2 w-full">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => handleImpersonate(selectedOrg)}
              >
                <Building2 className="h-3.5 w-3.5" />
                Impersonate workspace
              </Button>
              <div className="flex items-center gap-2">
                <Button variant="secondary" size="sm" onClick={() => setSelectedOrg(null)}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  form="edit-org-admin-form"
                  size="sm"
                  loading={savingOrg}
                >
                  Save changes
                </Button>
              </div>
            </div>
          )
        }
      >
        {selectedOrg && editDrawerState && (
          <form id="edit-org-admin-form" onSubmit={handleSaveOrgConfig} className="space-y-5">
            <div className="grid grid-cols-3 gap-2.5 rounded-2xl bg-slate-50 border border-slate-200/80 p-3.5 text-xs">
              <div>
                <p className="text-slate-400">Properties</p>
                <p className="font-mono font-bold text-base text-slate-950 mt-0.5">
                  {selectedOrg.propertiesCount}
                </p>
              </div>
              <div>
                <p className="text-slate-400">Units used</p>
                <p className="font-mono font-bold text-base text-slate-950 mt-0.5">
                  {selectedOrg.unitsUsed}
                </p>
              </div>
              <div>
                <p className="text-slate-400">Active tenants</p>
                <p className="font-mono font-bold text-base text-slate-950 mt-0.5">
                  {selectedOrg.activeTenantsCount}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <Select
                label="Workspace status"
                value={editDrawerState.status}
                onChange={(e) =>
                  setEditDrawerState({ ...editDrawerState, status: e.target.value as OrgStatus })
                }
                options={[
                  { value: 'active', label: 'Active (live)' },
                  { value: 'trial', label: 'Trial period' },
                  { value: 'suspended', label: 'Suspended (blocked)' },
                ]}
              />
              <Select
                label="Subscription plan"
                value={editDrawerState.plan}
                onChange={(e) =>
                  setEditDrawerState({
                    ...editDrawerState,
                    plan: e.target.value as SubscriptionPlan,
                  })
                }
                options={[
                  { value: 'starter', label: 'Starter' },
                  { value: 'growth', label: 'Growth' },
                  { value: 'enterprise', label: 'Enterprise' },
                ]}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <Input
                label="Unit quota"
                type="number"
                min={10}
                value={editDrawerState.unitQuota}
                onChange={(e) =>
                  setEditDrawerState({ ...editDrawerState, unitQuota: e.target.value })
                }
              />
              <Input
                label="Custom portal domain"
                value={editDrawerState.customDomain}
                onChange={(e) =>
                  setEditDrawerState({ ...editDrawerState, customDomain: e.target.value })
                }
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-slate-800">
                Tenant brand color
              </label>
              <div className="flex items-center gap-2.5">
                <input
                  type="color"
                  value={editDrawerState.brandColor}
                  onChange={(e) =>
                    setEditDrawerState({ ...editDrawerState, brandColor: e.target.value })
                  }
                  className="h-10 w-12 rounded-xl border border-slate-200 p-1 bg-white cursor-pointer"
                />
                <div className="flex-1">
                  <Input
                    value={editDrawerState.brandColor}
                    onChange={(e) =>
                      setEditDrawerState({ ...editDrawerState, brandColor: e.target.value })
                    }
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-slate-200/80">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-800">
                  DiscHub local payment rails for {selectedOrg.name}
                </p>
                <span className="text-[11px] font-mono text-slate-400">
                  {editDrawerState.enabledPaymentRails.length} enabled
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {ALL_DISCHUB_RAILS.map((rail) => {
                  const active = editDrawerState.enabledPaymentRails.includes(rail);
                  return (
                    <button
                      key={rail}
                      type="button"
                      onClick={() =>
                        setEditDrawerState({
                          ...editDrawerState,
                          enabledPaymentRails: toggleRailInList(
                            editDrawerState.enabledPaymentRails,
                            rail
                          ),
                        })
                      }
                      className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-amber-700 bg-amber-50/75'
                          : 'border-stone-200 bg-white opacity-60 hover:opacity-100'
                      }`}
                    >
                      <PaymentRailLogo rail={rail} size="xs" />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-stone-900 truncate">
                          {DISCHUB_RAIL_META[rail].name}
                        </p>
                      </div>
                      {active && <Check className="h-3.5 w-3.5 text-amber-700 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 flex items-center gap-2.5 text-xs text-slate-600">
              <Globe className="h-4 w-4 text-slate-500 shrink-0" />
              <span>
                Tenant links resolve automatically under{' '}
                <strong className="font-mono text-slate-900">{editDrawerState.customDomain}</strong>
              </span>
            </div>
          </form>
        )}
      </Drawer>
    </div>
  );
};
