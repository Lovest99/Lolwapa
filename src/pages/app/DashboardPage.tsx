// src/pages/app/DashboardPage.tsx
import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Bell, Building2, Plus } from 'lucide-react';
import { lolwapaApi } from '../../../packages/core/api-client/lolwapa';
import {
  formatCurrency,
  getDaysOverdue,
  getSlaInfo,
  type TicketUrgency,
} from '../../../packages/core/schemas/lolwapa';
import {
  Button,
  DiscHubAcceptedStrip,
  DiscHubLogo,
  EmptyState,
  FluidGloss,
  RentStatusPill,
  Skeleton,
  UrgencyChip,
  useToast,
} from '../../../packages/ui';
import { useLolwapaQuery } from '../../hooks/useLolwapaData';

const OccupancyRing: React.FC<{ percent: number }> = ({ percent }) => {
  const radius = 28;
  const stroke = 5.5;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, percent));
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative h-[70px] w-[70px] shrink-0 flex items-center justify-center">
      <svg className="h-[70px] w-[70px] -rotate-90" viewBox="0 0 68 68" aria-hidden="true">
        <defs>
          <linearGradient id="lolwapa-occ-ring" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="var(--brand-color-bright)" />
            <stop offset="55%" stopColor="var(--brand-color)" />
            <stop offset="100%" stopColor="var(--brand-color-deep)" />
          </linearGradient>
        </defs>
        <circle
          cx="34"
          cy="34"
          r={radius}
          fill="none"
          stroke="#E2E8F0"
          strokeWidth={stroke}
        />
        <circle
          cx="34"
          cy="34"
          r={radius}
          fill="none"
          stroke="url(#lolwapa-occ-ring)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-[stroke-dashoffset] duration-300 ease-out"
        />
      </svg>
      <span className="absolute text-xs font-mono font-semibold tabular-nums text-slate-900">
        {clamped}%
      </span>
    </div>
  );
};

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const { data, loading, error, reload } = useLolwapaQuery(() =>
    lolwapaApi.getDashboardSummary()
  );
  const [activeDayIdx, setActiveDayIdx] = useState<number | null>(null);
  const [remindingId, setRemindingId] = useState<string | null>(null);

  const snapshot = lolwapaApi.getSnapshot();
  const currency = snapshot.settings.org.currency;

  const handleQuickRemind = async (e: React.MouseEvent, invoiceId: string, tenantName: string) => {
    e.stopPropagation();
    setRemindingId(invoiceId);
    try {
      await lolwapaApi.sendRentReminder(invoiceId);
      pushToast({
        variant: 'success',
        title: `Reminder sent to ${tenantName}`,
        description: 'Payment link dispatched with current overdue balance.',
      });
    } catch (err) {
      pushToast({
        variant: 'error',
        title: 'Could not send reminder',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setRemindingId(null);
    }
  };

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <Skeleton className="h-7 w-48" />
            <Skeleton className="h-4 w-72" />
          </div>
          <Skeleton className="h-10 w-36" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5 sm:gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="surface-card p-5 space-y-3">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-8 w-36" />
              <Skeleton className="h-3 w-full" />
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 surface-card p-5 space-y-3">
            <Skeleton className="h-5 w-36" />
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-11 w-full" />
          </div>
          <div className="lg:col-span-7 surface-card p-5 space-y-3">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <EmptyState
        title="Could not load dashboard overview"
        description={error}
        ctaLabel="Retry"
        onCta={reload}
      />
    );
  }

  if (!data || !data.hasProperties) {
    return (
      <div className="py-8">
        <EmptyState
          icon={<Building2 className="h-5 w-5" />}
          title="Add your first property"
          description="Set up a property and its units to track rent collection, ageing balances, and maintenance SLAs across your portfolio."
          ctaLabel="Add your first property"
          onCta={() => navigate('/app/properties?new=1')}
        />
      </div>
    );
  }

  const collectionPct =
    data.dueThisMonth > 0
      ? Math.min(100, Math.round((data.collectedThisMonth / data.dueThisMonth) * 100))
      : 0;
  const maxDaily = Math.max(1, ...data.cashCollected7dDaily.map((d) => d.amount));
  const urgencies: TicketUrgency[] = ['emergency', 'high', 'medium', 'low'];
  const focusedDay =
    activeDayIdx !== null ? data.cashCollected7dDaily[activeDayIdx] : null;
  const vacantCount = snapshot.units.filter((u) => u.status === 'vacant').length;
  const maintCount = snapshot.units.filter((u) => u.status === 'maintenance').length;
  const totalArrears = data.ageing.reduce((s, b) => s + b.total, 0);

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-bold text-gradient-slate tracking-tight leading-tight">
            Portfolio overview
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Live occupancy, monthly collections, arrears ageing, and maintenance SLA alerts.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={() => navigate('/app/rent')}>
            Rent ledger
          </Button>
          <Button onClick={() => navigate('/app/properties?new=1')}>
            <Plus className="h-4 w-4" />
            Add property
          </Button>
        </div>
      </div>

      {/* 4 StatCards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5 sm:gap-4">
        {/* 1. Occupancy % (ring) */}
        <FluidGloss interactive={false} className="p-5 flex items-center justify-between gap-4">
          <div className="relative z-10 min-w-0">
            <p className="text-xs font-medium text-slate-500">Portfolio occupancy</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-gradient-slate mt-1">
              {data.occupancyRate}%
            </p>
            <p className="text-xs text-slate-600 mt-1.5 tabular-nums">
              {data.occupiedUnits}/{data.totalUnits} occupied
              {vacantCount > 0 ? ` · ${vacantCount} vacant` : ''}
              {maintCount > 0 ? ` · ${maintCount} maint.` : ''}
            </p>
          </div>
          <div className="relative z-10">
            <OccupancyRing percent={data.occupancyRate} />
          </div>
        </FluidGloss>

        {/* 2. Collected vs Due this month (bar) */}
        <FluidGloss tone="brand" interactive={false} className="p-5 flex flex-col justify-between">
          <div className="relative z-10">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-slate-600">Collected vs due</p>
              <span
                className="text-xs font-mono font-semibold tabular-nums"
                style={{ color: 'var(--brand-color)' }}
              >
                {collectionPct}%
              </span>
            </div>
            <p className="text-2xl font-bold font-mono tabular-nums text-gradient-brand mt-1">
              {formatCurrency(data.collectedThisMonth, currency)}
            </p>
            <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
              of {formatCurrency(data.dueThisMonth, currency)} billed
            </p>
          </div>
          <div className="relative z-10 mt-4">
            <div className="h-2 w-full rounded-full bg-stone-200/75 overflow-hidden">
              <div
                className="fluid-bar-fill h-full rounded-full transition-[width] duration-300"
                style={{
                  width: `${collectionPct}%`,
                  background: 'var(--brand-gradient)',
                }}
              />
            </div>
          </div>
        </FluidGloss>

        {/* 3. Open tickets by urgency (clickable stacked chips) */}
        <FluidGloss interactive={false} className="p-5 flex flex-col justify-between">
          <div className="relative z-10 flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-slate-500">Open tickets</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-slate-950 mt-1">
                {data.totalOpenTickets}
              </p>
            </div>
            <Link
              to="/app/tickets"
              className="text-xs font-medium hover:underline"
              style={{ color: 'var(--brand-color)' }}
            >
              Board
            </Link>
          </div>
          <div className="relative z-10 mt-3 flex flex-wrap gap-1.5">
            {urgencies.map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => navigate(`/app/tickets?urgency=${u}`)}
                className="cursor-pointer rounded-full transition-transform active:scale-95"
                title={`Filter tickets by ${u} urgency`}
              >
                <UrgencyChip urgency={u} count={data.openTicketsByUrgency[u]} />
              </button>
            ))}
          </div>
        </FluidGloss>

        {/* 4. Cash collected last 7d (interactive bars) */}
        <FluidGloss interactive={false} className="p-5 flex flex-col justify-between">
          <div className="relative z-10">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-slate-500">Cash collected (7d)</p>
              {focusedDay && (
                <span className="text-[11px] font-mono tabular-nums text-slate-700 font-medium">
                  {focusedDay.day}: {formatCurrency(focusedDay.amount, currency)}
                </span>
              )}
            </div>
            <p className="text-2xl font-bold font-mono tabular-nums text-slate-950 mt-1">
              {formatCurrency(data.cashCollectedLast7d, currency)}
            </p>
          </div>
          <div
            className="relative z-10 mt-3 flex items-end justify-between gap-1.5 h-11"
            aria-label="7 day collections"
            onMouseLeave={() => setActiveDayIdx(null)}
          >
            {data.cashCollected7dDaily.map((d, idx) => {
              const heightPct =
                d.amount > 0 ? Math.max(20, Math.round((d.amount / maxDaily) * 100)) : 10;
              const isSelected = activeDayIdx === idx;
              return (
                <button
                  key={`${d.day}-${idx}`}
                  type="button"
                  onMouseEnter={() => setActiveDayIdx(idx)}
                  onFocus={() => setActiveDayIdx(idx)}
                  onClick={() => setActiveDayIdx(isSelected ? null : idx)}
                  aria-label={`${d.day}: ${formatCurrency(d.amount, currency)}`}
                  className="flex-1 flex flex-col items-center gap-1 h-full justify-end cursor-pointer group"
                >
                  <div
                    className="w-full rounded-md transition-all duration-150"
                    style={{
                      height: `${heightPct}%`,
                      background:
                        d.amount > 0
                          ? 'var(--brand-gradient)'
                          : isSelected
                          ? '#CBD5E1'
                          : '#E5DDD2',
                      opacity: activeDayIdx === null || isSelected ? 1 : 0.45,
                    }}
                  />
                  <span
                    className={`text-[10px] font-mono ${
                      isSelected ? 'text-slate-900 font-semibold' : 'text-slate-400'
                    }`}
                  >
                    {d.day.slice(0, 1)}
                  </span>
                </button>
              );
            })}
          </div>
        </FluidGloss>
      </div>

      {/* Ageing Table & Needs Attention */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Ageing table: 0-7 / 8-30 / 31+ */}
        <section className="lg:col-span-5 surface-card overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200/80 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-950">Arrears ageing</h2>
              <p className="text-xs text-slate-500 mt-0.5">Unpaid rent grouped by days past due</p>
            </div>
            <Link
              to="/app/rent"
              className="text-xs font-medium hover:underline inline-flex items-center gap-1 whitespace-nowrap"
              style={{ color: 'var(--brand-color)' }}
            >
              Ledger <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs text-slate-500">
                  <th className="text-left font-medium px-5 py-3">Ageing bucket</th>
                  <th className="text-right font-medium px-4 py-3">Count</th>
                  <th className="text-right font-medium px-5 py-3">Total unpaid</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.ageing.map((bucket) => {
                  const sharePct =
                    totalArrears > 0 ? Math.round((bucket.total / totalArrears) * 100) : 0;
                  return (
                    <tr key={bucket.key} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-3.5">
                        <span className="font-medium text-slate-800">{bucket.label}</span>
                        {bucket.total > 0 && (
                          <div className="mt-1.5 h-1 w-24 rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                bucket.key === '31_plus'
                                  ? 'bg-red-500'
                                  : bucket.key === '8_30'
                                  ? 'bg-amber-500'
                                  : 'bg-slate-400'
                              }`}
                              style={{ width: `${Math.max(8, sharePct)}%` }}
                            />
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono tabular-nums text-slate-600">
                        {bucket.count}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono tabular-nums font-semibold text-slate-950">
                        {formatCurrency(bucket.total, currency)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="bg-slate-50/80 border-t border-slate-200/80">
                  <td className="px-5 py-3.5 font-semibold text-slate-950">Total arrears</td>
                  <td className="px-4 py-3.5 text-right font-mono tabular-nums font-semibold text-slate-900">
                    {data.ageing.reduce((s, b) => s + b.count, 0)}
                  </td>
                  <td className="px-5 py-3.5 text-right font-mono tabular-nums font-bold text-slate-950">
                    {formatCurrency(totalArrears, currency)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
          <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/40 flex flex-wrap items-center justify-between gap-2">
            <DiscHubLogo compact />
            <DiscHubAcceptedStrip rails={snapshot.settings.org.enabledPaymentRails} size="xs" />
          </div>
        </section>

        {/* Needs attention: SLA-breached tickets & invoices overdue >7d */}
        <section className="lg:col-span-7 surface-card overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200/80 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-950">Needs attention</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                SLA-breached maintenance tickets and rent overdue more than 7 days
              </p>
            </div>
            <span className="text-xs font-mono font-medium tabular-nums text-slate-600">
              {data.slaBreachedTickets.length + data.overdueInvoicesOver7d.length} active
            </span>
          </div>

          {data.slaBreachedTickets.length === 0 && data.overdueInvoicesOver7d.length === 0 ? (
            <div className="px-5 py-12 text-center">
              <p className="text-sm font-semibold text-slate-900">Everything is on schedule.</p>
              <p className="text-xs text-slate-500 mt-1">
                No SLA-breached tickets or invoices overdue more than 7 days.
              </p>
            </div>
          ) : (
            <div>
              {data.slaBreachedTickets.length > 0 && (
                <div>
                  <div className="px-5 py-2 bg-slate-50/80 border-b border-slate-100 text-xs font-medium text-slate-500">
                    SLA-breached tickets ({data.slaBreachedTickets.length})
                  </div>
                  <div className="divide-y divide-slate-100">
                    {data.slaBreachedTickets.map((ticket) => {
                      const unit = snapshot.units.find((u) => u.id === ticket.unitId);
                      const prop = snapshot.properties.find((p) => p.id === ticket.propertyId);
                      const sla = getSlaInfo(ticket.slaDueAt, ticket.status);
                      return (
                        <button
                          key={ticket.id}
                          type="button"
                          onClick={() => navigate(`/app/tickets?ticket=${ticket.id}`)}
                          className="w-full text-left px-5 py-3.5 hover:bg-slate-50/90 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-950 truncate">
                              {ticket.title}
                            </p>
                            <p className="text-xs text-slate-500 mt-0.5">
                              <span className="font-mono">{ticket.code}</span> · {prop?.name} ·{' '}
                              {unit?.label}
                            </p>
                          </div>
                          <div className="flex items-center gap-2.5 shrink-0">
                            <UrgencyChip urgency={ticket.urgency} />
                            <span className="text-xs font-mono tabular-nums font-semibold text-red-700">
                              {sla.label}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {data.overdueInvoicesOver7d.length > 0 && (
                <div>
                  <div className="px-5 py-2 bg-slate-50/80 border-y border-slate-100 text-xs font-medium text-slate-500">
                    Invoices overdue &gt; 7 days ({data.overdueInvoicesOver7d.length})
                  </div>
                  <div className="divide-y divide-slate-100">
                    {data.overdueInvoicesOver7d.map((inv) => {
                      const tenant = snapshot.tenants.find((t) => t.id === inv.tenantId);
                      const unit = snapshot.units.find((u) => u.id === inv.unitId);
                      const days = getDaysOverdue(inv.dueDate);
                      const balance = Math.max(0, inv.amountDue - inv.amountPaid);
                      return (
                        <div
                          key={inv.id}
                          onClick={() => navigate('/app/rent?tab=overdue')}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              navigate('/app/rent?tab=overdue');
                            }
                          }}
                          className="px-5 py-3.5 hover:bg-slate-50/90 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-950 truncate">
                              {tenant?.fullName ?? 'Tenant'} · {unit?.label}
                            </p>
                            <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                              {days}d overdue · Balance{' '}
                              <span className="font-semibold text-slate-800">
                                {formatCurrency(balance, currency)}
                              </span>
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <RentStatusPill status={inv.status} />
                            <Button
                              size="sm"
                              variant="secondary"
                              loading={remindingId === inv.id}
                              onClick={(e) =>
                                handleQuickRemind(e, inv.id, tenant?.fullName ?? 'tenant')
                              }
                            >
                              <Bell className="h-3.5 w-3.5" />
                              Remind
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
