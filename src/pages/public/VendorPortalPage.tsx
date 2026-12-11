// src/pages/public/VendorPortalPage.tsx
// Public Route 2: /v/[token] — mobile-first vendor dispatch portal with one-tap call, copy address, and Active/Completed tabs.

import React, { useState } from 'react';
import { useParams } from 'react-router-dom';
import { Check, CheckCircle2, Copy, Phone, Play, Wrench, X } from 'lucide-react';
import { lolwapaApi } from '../../../packages/core/api-client/lolwapa';
import {
  CATEGORY_LABELS,
  formatCurrency,
  formatDateTime,
  getSlaInfo,
  validators,
  type TicketStatus,
} from '../../../packages/core/schemas/lolwapa';
import {
  Button,
  EmptyState,
  FluidGloss,
  Input,
  Modal,
  Skeleton,
  Tabs,
  Textarea,
  TicketStatusPill,
  UrgencyChip,
  useToast,
} from '../../../packages/ui';
import { PublicLinkShell } from '../../shells/PublicLinkShell';
import { useLolwapaQuery, useOptimisticMutation } from '../../hooks/useLolwapaData';

type VendorFilterTab = 'active' | 'completed';

export const VendorPortalPage: React.FC = () => {
  const { token = '' } = useParams();
  const { pushToast } = useToast();
  const runOptimistic = useOptimisticMutation();

  const { data, setData, loading, error, reload } = useLolwapaQuery(
    () => lolwapaApi.getPublicVendorPortal(token),
    [token]
  );

  const [tab, setTab] = useState<VendorFilterTab>('active');
  const [lightboxPhoto, setLightboxPhoto] = useState<string | null>(null);

  const [resolvingTicketId, setResolvingTicketId] = useState<string | null>(null);
  const [resolveNote, setResolveNote] = useState('');
  const [resolveCost, setResolveCost] = useState('');
  const [resolveNoteErr, setResolveNoteErr] = useState<string | null>(null);
  const [resolveCostErr, setResolveCostErr] = useState<string | null>(null);

  const [decliningTicketId, setDecliningTicketId] = useState<string | null>(null);
  const [declineNote, setDeclineNote] = useState('');
  const [declineErr, setDeclineErr] = useState<string | null>(null);

  if (loading && !data) {
    return (
      <PublicLinkShell title="Assigned tickets">
        <div className="space-y-4">
          <Skeleton className="h-6 w-48" />
          {[1, 2].map((n) => (
            <div key={n} className="surface-card p-5 space-y-3">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-32 w-full rounded-xl" />
              <Skeleton className="h-11 w-full rounded-lg" />
            </div>
          ))}
        </div>
      </PublicLinkShell>
    );
  }

  if (error || !data) {
    return (
      <PublicLinkShell title="Assigned tickets">
        <EmptyState
          title="Vendor link unavailable"
          description={
            error ??
            'This dispatch link is invalid or expired. Ask the property manager to resend your vendor link.'
          }
          ctaLabel="Retry"
          onCta={reload}
        />
      </PublicLinkShell>
    );
  }

  const { org, vendor, tickets } = data;
  const currency = org.currency;

  const activeJobs = tickets.filter((t) => t.status !== 'resolved' && t.status !== 'closed');
  const completedJobs = tickets.filter((t) => t.status === 'resolved' || t.status === 'closed');
  const visibleTickets = tab === 'active' ? activeJobs : completedJobs;

  const copyAddress = (address: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(address).catch(() => {});
    }
    pushToast({ variant: 'info', title: 'Address copied to clipboard' });
  };

  const handleQuickAction = async (
    ticketId: string,
    action: 'accept' | 'in_progress',
    optimisticStatus: TicketStatus,
    successTitle: string
  ) => {
    await runOptimistic({
      applyOptimistic: () => {
        const prev = data;
        setData({
          ...data,
          tickets: data.tickets.map((t) =>
            t.id === ticketId ? { ...t, status: optimisticStatus } : t
          ),
        });
        return () => setData(prev);
      },
      mutation: () => lolwapaApi.vendorActOnTicket(token, ticketId, action),
      successTitle,
      errorTitle: 'Could not update ticket',
    });
  };

  const handleDeclineSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!decliningTicketId) return;
    const err = validators.required(declineNote, 'a short reason for declining');
    setDeclineErr(err);
    if (err) return;

    const tid = decliningTicketId;
    const reason = declineNote.trim();
    setDecliningTicketId(null);
    setDeclineNote('');
    setDeclineErr(null);

    await runOptimistic({
      applyOptimistic: () => {
        const prev = data;
        setData({
          ...data,
          tickets: data.tickets.filter((t) => t.id !== tid),
        });
        return () => setData(prev);
      },
      mutation: () => lolwapaApi.vendorActOnTicket(token, tid, 'decline', reason),
      successTitle: 'Assignment declined',
      successDescription: 'Returned to the property manager for reassignment.',
      errorTitle: 'Could not decline ticket',
    });
  };

  const handleResolveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolvingTicketId) return;
    const nErr = validators.required(resolveNote, 'a work completion note');
    let cErr: string | null = null;
    if (resolveCost.trim() !== '') {
      cErr = validators.positiveNumber(resolveCost, 'job cost');
    }
    setResolveNoteErr(nErr);
    setResolveCostErr(cErr);
    if (nErr || cErr) return;

    const tid = resolvingTicketId;
    const note = resolveNote.trim();
    const cost = resolveCost.trim() ? Number(resolveCost) : undefined;
    setResolvingTicketId(null);
    setResolveNote('');
    setResolveCost('');
    setResolveNoteErr(null);
    setResolveCostErr(null);

    await runOptimistic({
      applyOptimistic: () => {
        const prev = data;
        setData({
          ...data,
          tickets: data.tickets.map((t) =>
            t.id === tid ? { ...t, status: 'resolved', costAmount: cost ?? t.costAmount } : t
          ),
        });
        return () => setData(prev);
      },
      mutation: () => lolwapaApi.vendorActOnTicket(token, tid, 'resolved', note, cost),
      successTitle: 'Ticket marked resolved',
      successDescription: cost
        ? `Logged cost of ${formatCurrency(cost, currency)}.`
        : 'Property manager notified.',
      errorTitle: 'Could not mark ticket resolved',
    });
  };

  return (
    <PublicLinkShell
      org={org}
      title={org.name}
      subtitle={`Assigned tickets · ${vendor.name} (${vendor.company})`}
    >
      <div className="space-y-4">
        {/* Compact Gradient Vendor Dispatch Banner */}
        <section className="surface-gradient-brand gloss-sheen-ambient rounded-3xl p-5 text-white shadow-[0_14px_34px_-18px_rgba(28,14,7,0.45)]">
          <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs font-medium text-white/80">
                {vendor.company} · {CATEGORY_LABELS[vendor.trade]}
              </p>
              <h1 className="text-2xl font-display font-bold tracking-tight mt-0.5 text-gradient-hero">
                Assigned work orders
              </h1>
              <p className="text-xs text-white/85 mt-1">
                Tap Accept, mark in progress, or close out jobs with completion notes and cost.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5 shrink-0 sm:w-52">
              <div className="rounded-2xl bg-slate-950/24 border border-white/18 shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] px-3.5 py-2.5">
                <p className="text-[11px] text-white/80">Active</p>
                <p className="text-xl font-bold font-mono tabular-nums mt-0.5">{activeJobs.length}</p>
              </div>
              <div className="rounded-2xl bg-slate-950/24 border border-white/18 shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] px-3.5 py-2.5">
                <p className="text-[11px] text-white/80">Completed</p>
                <p className="text-xl font-bold font-mono tabular-nums mt-0.5">{completedJobs.length}</p>
              </div>
            </div>
          </div>
        </section>

        <Tabs<VendorFilterTab>
          value={tab}
          onChange={setTab}
          options={[
            { value: 'active', label: 'Active jobs', count: activeJobs.length },
            { value: 'completed', label: 'Completed', count: completedJobs.length },
          ]}
        />

        {visibleTickets.length === 0 ? (
          <EmptyState
            icon={<Wrench className="h-5 w-5" />}
            title={
              tab === 'active' ? 'No assigned tickets right now' : 'No completed jobs yet'
            }
            description={
              tab === 'active'
                ? 'When the property manager dispatches a job to you, it will appear here with unit details and photos.'
                : 'Resolved tickets and logged job costs will appear here for your records.'
            }
            ctaLabel={tab === 'active' ? 'Refresh work orders' : 'View active jobs'}
            onCta={tab === 'active' ? reload : () => setTab('active')}
          />
        ) : (
          <div className="space-y-4">
            {visibleTickets.map((t) => {
              const sla = getSlaInfo(t.slaDueAt, t.status);
              const isResolved = t.status === 'resolved' || t.status === 'closed';
              const isInProgress = t.status === 'in_progress';
              const hasAccepted = t.events.some((ev) => ev.type === 'vendor_accepted');

              return (
                <FluidGloss
                  key={t.id}
                  interactive={false}
                  className="p-5 space-y-4"
                >
                  {/* Top metadata */}
                  <div className="relative z-10 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs text-slate-500 font-mono">
                        {t.code} · {CATEGORY_LABELS[t.category]}
                      </p>
                      <h2 className="text-lg font-semibold text-slate-950 mt-0.5 leading-snug">
                        {t.unitLabel} · {t.propertyName}
                      </h2>
                      <p className="text-sm text-slate-500 mt-0.5">{t.propertyAddress}</p>
                    </div>
                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      <UrgencyChip urgency={t.urgency} />
                      <TicketStatusPill status={t.status} />
                    </div>
                  </div>

                  {/* Field utility strip: SLA, Copy address, Call tenant */}
                  <div className="flex flex-wrap items-center justify-between gap-2 py-2.5 border-y border-slate-100 text-xs">
                    <span
                      className={`font-mono tabular-nums ${
                        sla.breached ? 'text-red-700 font-semibold' : 'text-slate-600'
                      }`}
                    >
                      SLA: {sla.label}
                    </span>

                    <div className="flex flex-wrap items-center gap-2">
                      {t.propertyAddress && (
                        <button
                          type="button"
                          onClick={() => copyAddress(t.propertyAddress)}
                          className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl border border-slate-200/95 bg-white text-slate-700 hover:bg-slate-50 hover:border-slate-300 font-medium transition-colors cursor-pointer"
                        >
                          <Copy className="h-3.5 w-3.5" />
                          Copy address
                        </button>
                      )}
                      {t.tenantPhone && (
                        <a
                          href={`tel:${t.tenantPhone}`}
                          className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl border border-slate-200/95 bg-white font-medium hover:bg-slate-50 hover:border-slate-300 transition-colors"
                          style={{ color: 'var(--brand-color)' }}
                        >
                          <Phone className="h-3.5 w-3.5" />
                          Call {t.tenantName?.split(' ')[0] ?? 'tenant'}
                        </a>
                      )}
                    </div>
                  </div>

                  {/* Description */}
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-slate-950">{t.title}</p>
                    <p className="text-base sm:text-sm text-slate-700 leading-relaxed">
                      {t.description}
                    </p>
                  </div>

                  {/* Photo Grid */}
                  {t.photos.length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {t.photos.map((src, i) => (
                        <button
                          key={`${src}-${i}`}
                          type="button"
                          onClick={() => setLightboxPhoto(src)}
                          className="aspect-[4/3] rounded-xl overflow-hidden border border-slate-200 bg-slate-100 cursor-pointer"
                        >
                          <img
                            src={src}
                            alt={`Issue photo ${i + 1}`}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Actions */}
                  {isResolved ? (
                    <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 px-4 py-3 flex items-center justify-between gap-2 text-sm text-emerald-900">
                      <span className="inline-flex items-center gap-2 font-medium">
                        <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                        Resolved {t.resolvedAt ? formatDateTime(t.resolvedAt) : ''}
                      </span>
                      {t.costAmount ? (
                        <span className="font-mono font-semibold tabular-nums">
                          {formatCurrency(t.costAmount, currency)}
                        </span>
                      ) : null}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                      {!hasAccepted && !isInProgress && (
                        <>
                          <Button
                            fullWidth
                            onClick={() =>
                              handleQuickAction(t.id, 'accept', 'assigned', 'Work order accepted')
                            }
                          >
                            <Check className="h-4 w-4" />
                            Accept
                          </Button>
                          <Button
                            fullWidth
                            variant="secondary"
                            onClick={() => {
                              setDecliningTicketId(t.id);
                              setDeclineNote('');
                              setDeclineErr(null);
                            }}
                          >
                            <X className="h-4 w-4" />
                            Decline
                          </Button>
                        </>
                      )}

                      {!isInProgress && (
                        <Button
                          fullWidth
                          variant={hasAccepted ? 'primary' : 'secondary'}
                          onClick={() =>
                            handleQuickAction(
                              t.id,
                              'in_progress',
                              'in_progress',
                              'Marked in progress'
                            )
                          }
                        >
                          <Play className="h-4 w-4" />
                          Mark in progress
                        </Button>
                      )}

                      <Button
                        fullWidth
                        variant={isInProgress ? 'primary' : 'secondary'}
                        onClick={() => {
                          setResolvingTicketId(t.id);
                          setResolveNote('');
                          setResolveCost('');
                          setResolveNoteErr(null);
                          setResolveCostErr(null);
                        }}
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Mark resolved
                      </Button>
                    </div>
                  )}
                </FluidGloss>
              );
            })}
          </div>
        )}
      </div>

      {/* Photo Lightbox */}
      <Modal
        open={Boolean(lightboxPhoto)}
        onClose={() => setLightboxPhoto(null)}
        title="Tenant photo"
        size="lg"
      >
        {lightboxPhoto && (
          <img
            src={lightboxPhoto}
            alt="Full size maintenance photo"
            referrerPolicy="no-referrer"
            className="w-full rounded-xl border border-slate-200 max-h-[70vh] object-contain"
          />
        )}
      </Modal>

      {/* Decline Reason Modal */}
      <Modal
        open={Boolean(decliningTicketId)}
        onClose={() => setDecliningTicketId(null)}
        title="Decline work order"
        subtitle="Let the property manager know why you cannot take this job so they can reassign quickly."
        footer={
          <>
            <Button variant="secondary" onClick={() => setDecliningTicketId(null)}>
              Cancel
            </Button>
            <Button type="submit" form="decline-ticket-form" variant="danger">
              Confirm decline
            </Button>
          </>
        }
      >
        <form id="decline-ticket-form" onSubmit={handleDeclineSubmit} className="space-y-4">
          <Textarea
            label="Reason"
            required
            placeholder="e.g. Fully booked until Monday; outside service area..."
            value={declineNote}
            onChange={(e) => setDeclineNote(e.target.value)}
            onBlur={(e) =>
              setDeclineErr(validators.required(e.target.value, 'a short reason for declining'))
            }
            error={declineErr}
          />
        </form>
      </Modal>

      {/* Mark Resolved Modal */}
      <Modal
        open={Boolean(resolvingTicketId)}
        onClose={() => setResolvingTicketId(null)}
        title="Mark ticket resolved"
        subtitle="Summarize the work completed and optionally enter the final invoice cost."
        footer={
          <>
            <Button variant="secondary" onClick={() => setResolvingTicketId(null)}>
              Cancel
            </Button>
            <Button type="submit" form="resolve-ticket-form">
              Mark resolved
            </Button>
          </>
        }
      >
        <form id="resolve-ticket-form" onSubmit={handleResolveSubmit} className="space-y-4">
          <Textarea
            label="Completion note"
            required
            placeholder="e.g. Replaced 40mm P-trap washer, tested sink drainage with zero leaks."
            value={resolveNote}
            onChange={(e) => setResolveNote(e.target.value)}
            onBlur={(e) =>
              setResolveNoteErr(validators.required(e.target.value, 'a work completion note'))
            }
            error={resolveNoteErr}
          />
          <Input
            label={`Job cost in ${currency} (optional)`}
            type="number"
            step="0.01"
            placeholder="e.g. 850"
            value={resolveCost}
            onChange={(e) => setResolveCost(e.target.value)}
            onBlur={(e) => {
              if (e.target.value.trim() !== '') {
                setResolveCostErr(validators.positiveNumber(e.target.value, 'job cost'));
              } else {
                setResolveCostErr(null);
              }
            }}
            error={resolveCostErr}
          />
        </form>
      </Modal>
    </PublicLinkShell>
  );
};
