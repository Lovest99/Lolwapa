// src/pages/public/TenantPortalPage.tsx
// Complete Mobile-First & PC Tenant Portal (/t/[token]):
// - Gradient balance card with DiscHub multi-rail local payment checkout & real payment logos
// - Compact quick-action bar (Log repair, Lease PDF, Emergency call, WhatsApp alerts)
// - Zero-horizontal-scroll 5-tab suite: Rent | Receipts | Repairs | Lease | Notices
// - Digital lease term progress, downloadable Lease & House Rules PDFs, Lease Renewal request
// - Building announcements + Direct Property Manager messaging inbox
// - Repair step-progress tracker, photo lightbox, and client-side <1MB photo compression

import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Bell,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CreditCard,
  Download,
  FileText,
  Mail,
  MessageSquare,
  Phone,
  Send,
  ShieldAlert,
  Upload,
  Wrench,
} from 'lucide-react';
import { lolwapaApi } from '../../../packages/core/api-client/lolwapa';
import {
  CATEGORY_LABELS,
  PAYMENT_METHOD_LABELS,
  URGENCY_LABELS,
  formatCurrency,
  formatDateTime,
  formatMonthLabel,
  formatShortDate,
  validators,
  type DiscHubLocalRail,
  type PaynowInitiateResponse,
  type RentInvoice,
  type TicketCategory,
  type TicketStatus,
  type TicketUrgency,
} from '../../../packages/core/schemas/lolwapa';
import {
  Button,
  DiscHubAcceptedStrip,
  DiscHubCheckoutModal,
  EmptyState,
  Input,
  Modal,
  PaymentRailLogo,
  PaynowRedirectModal,
  PhotoUpload,
  RentStatusPill,
  Select,
  Skeleton,
  Tabs,
  Textarea,
  TicketStatusPill,
  UrgencyChip,
  useToast,
  type UploadedPhoto,
} from '../../../packages/ui';
import { PublicLinkShell } from '../../shells/PublicLinkShell';
import { useLolwapaQuery } from '../../hooks/useLolwapaData';

type TenantTab = 'history' | 'receipts' | 'maintenance' | 'lease' | 'notices';

const REPAIR_STEPS: { key: string; label: string }[] = [
  { key: 'logged', label: 'Logged' },
  { key: 'assigned', label: 'Assigned' },
  { key: 'in_progress', label: 'On site' },
  { key: 'resolved', label: 'Resolved' },
];

function getRepairStepIndex(status: TicketStatus): number {
  if (status === 'resolved' || status === 'closed') return 3;
  if (status === 'in_progress') return 2;
  if (status === 'assigned') return 1;
  return 0;
}

const NOTICE_CATEGORY_LABEL: Record<string, string> = {
  water_power: 'Utilities',
  security: 'Security',
  community: 'Community',
  billing: 'Billing',
};

export const TenantPortalPage: React.FC = () => {
  const { token = '' } = useParams();
  const navigate = useNavigate();
  const { pushToast } = useToast();

  const { data, loading, error, reload } = useLolwapaQuery(
    () => lolwapaApi.getPublicTenantPortal(token),
    [token]
  );

  const [tab, setTab] = useState<TenantTab>('history');

  // DiscHub local payment checkout + authorization modal
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [paynowSession, setPaynowSession] = useState<PaynowInitiateResponse | null>(null);

  // Proof of payment modal
  const [proofOpen, setProofOpen] = useState(false);
  const [proofSaving, setProofSaving] = useState(false);
  const [proofForm, setProofForm] = useState({ amount: '', reference: '' });
  const [proofPhotos, setProofPhotos] = useState<UploadedPhoto[]>([]);
  const [proofErrors, setProofErrors] = useState<Record<string, string | null>>({});

  // Receipt modal + Photo lightbox
  const [viewingInvoice, setViewingInvoice] = useState<RentInvoice | null>(null);
  const [lightboxPhoto, setLightboxPhoto] = useState<string | null>(null);

  // Maintenance form
  const [issueOpen, setIssueOpen] = useState(false);
  const [submittingIssue, setSubmittingIssue] = useState(false);
  const [issueForm, setIssueForm] = useState({
    category: 'plumbing' as TicketCategory,
    urgency: 'medium' as TicketUrgency,
    description: '',
  });
  const [issuePhotos, setIssuePhotos] = useState<UploadedPhoto[]>([]);
  const [issueError, setIssueError] = useState<string | null>(null);
  const [expandedTicketId, setExpandedTicketId] = useState<string | null>(null);

  // Lease renewal modal
  const [renewalOpen, setRenewalOpen] = useState(false);
  const [renewalTerm, setRenewalTerm] = useState('12');
  const [renewing, setRenewing] = useState(false);

  // Direct message composer
  const [messageText, setMessageText] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);

  // WhatsApp reminder toggle
  const [togglingAlerts, setTogglingAlerts] = useState(false);

  if (loading && !data) {
    return (
      <PublicLinkShell title="Tenant portal">
        <div className="space-y-4">
          <div className="surface-card p-5 space-y-4">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-10 w-44" />
            <Skeleton className="h-12 w-full rounded-xl" />
          </div>
          <Skeleton className="h-12 w-full rounded-2xl" />
          <div className="surface-card p-5 space-y-3">
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
          </div>
        </div>
      </PublicLinkShell>
    );
  }

  if (error || !data) {
    return (
      <PublicLinkShell title="Tenant portal">
        <EmptyState
          title="Portal link unavailable"
          description={
            error ??
            'This tenant link is invalid or expired. Contact your property manager for a new link.'
          }
          ctaLabel="Try again"
          onCta={reload}
        />
      </PublicLinkShell>
    );
  }

  const {
    org,
    tenant,
    property,
    unit,
    lease,
    managerContact,
    amountDueNow,
    nextDueDate,
    nextDueAmount,
    invoices,
    receipts,
    tickets,
    notices,
    messages,
  } = data;
  const currency = org.currency;

  // Lease progress math
  const leaseStartMs = new Date(`${tenant.leaseStart}T00:00:00`).getTime();
  const leaseEndMs = new Date(`${tenant.leaseEnd}T00:00:00`).getTime();
  const nowMs = Date.now();
  const leasePct =
    leaseEndMs > leaseStartMs
      ? Math.max(0, Math.min(100, Math.round(((nowMs - leaseStartMs) / (leaseEndMs - leaseStartMs)) * 100)))
      : 50;
  const daysRemaining = Math.max(0, Math.ceil((leaseEndMs - nowMs) / 86400000));

  const handleInitiateDiscHubPayment = async (input: {
    rail: DiscHubLocalRail;
    amount: number;
    payerAccount?: string;
  }) => {
    try {
      const session = await lolwapaApi.initiatePublicRentPayment(
        token,
        input.amount,
        input.rail,
        input.payerAccount
      );
      setCheckoutOpen(false);
      setPaynowSession(session);
    } catch (err) {
      pushToast({
        variant: 'error',
        title: 'Could not start DiscHub checkout',
        description:
          err instanceof Error
            ? err.message
            : 'Try again in a moment, or upload proof of bank transfer instead.',
      });
    }
  };

  const handleCompletePaynowRedirect = (ref: string, outcome: 'paid' | 'failed') => {
    lolwapaApi.setPaynowSimulationOutcome(ref, outcome);
    setPaynowSession(null);
    navigate(`/t/${token}/paid?ref=${encodeURIComponent(ref)}`);
  };

  const validateProofField = (field: 'amount' | 'reference', val: string) => {
    const err =
      field === 'amount'
        ? validators.positiveNumber(val, 'payment amount')
        : validators.required(val, 'a bank or mobile money reference');
    setProofErrors((p) => ({ ...p, [field]: err }));
    return err;
  };

  const handleUploadProof = async (e: React.FormEvent) => {
    e.preventDefault();
    const e1 = validateProofField('amount', proofForm.amount);
    const e2 = validateProofField('reference', proofForm.reference);
    if (e1 || e2) return;
    if (proofPhotos.length === 0) {
      setProofErrors((p) => ({
        ...p,
        photo: 'Attach a screenshot or photo of your transfer slip before submitting.',
      }));
      return;
    }

    setProofSaving(true);
    try {
      await lolwapaApi.submitTenantPaymentProof(token, {
        amount: Number(proofForm.amount),
        reference: proofForm.reference,
        proofUrl: proofPhotos[0].dataUrl,
      });
      pushToast({
        variant: 'success',
        title: 'Proof of payment uploaded',
        description: 'Your payment has been recorded and your official PDF receipt is ready.',
      });
      setProofOpen(false);
      setProofForm({ amount: '', reference: '' });
      setProofPhotos([]);
      setProofErrors({});
    } catch (err) {
      pushToast({
        variant: 'error',
        title: 'Could not upload proof',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setProofSaving(false);
    }
  };

  const handleSubmitIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    const err = validators.required(issueForm.description, 'a description of the issue');
    setIssueError(err);
    if (err) return;

    setSubmittingIssue(true);
    try {
      const created = await lolwapaApi.createPublicTenantTicket(token, {
        category: issueForm.category,
        urgency: issueForm.urgency,
        description: issueForm.description,
        photos: issuePhotos.map((p) => p.dataUrl),
      });
      pushToast({
        variant: 'success',
        title: `Repair ${created.code} logged`,
        description: 'Your property manager has been alerted immediately.',
      });
      setIssueOpen(false);
      setIssueForm({ category: 'plumbing', urgency: 'medium', description: '' });
      setIssuePhotos([]);
      setIssueError(null);
      setExpandedTicketId(created.id);
    } catch (err) {
      pushToast({
        variant: 'error',
        title: 'Could not submit issue',
        description: err instanceof Error ? err.message : 'Check your connection and try again.',
      });
    } finally {
      setSubmittingIssue(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageText.trim()) return;
    setSendingMsg(true);
    try {
      await lolwapaApi.sendTenantMessage(token, messageText);
      setMessageText('');
      pushToast({
        variant: 'success',
        title: 'Message sent to manager',
        description: `${managerContact.name} will reply directly in this thread.`,
      });
    } catch (err) {
      pushToast({
        variant: 'error',
        title: 'Could not send message',
        description: err instanceof Error ? err.message : 'Try again.',
      });
    } finally {
      setSendingMsg(false);
    }
  };

  const handleRequestRenewal = async (e: React.FormEvent) => {
    e.preventDefault();
    setRenewing(true);
    try {
      await lolwapaApi.requestLeaseRenewal(token, Number(renewalTerm));
      pushToast({
        variant: 'success',
        title: `${renewalTerm}-month renewal requested`,
        description: 'Sent to your property manager — you can track updates under Notices.',
      });
      setRenewalOpen(false);
      setTab('notices');
    } finally {
      setRenewing(false);
    }
  };

  const handleToggleWhatsapp = async () => {
    setTogglingAlerts(true);
    try {
      const nextVal = !tenant.autoRemindWhatsapp;
      await lolwapaApi.toggleTenantWhatsappReminders(token, nextVal);
      pushToast({
        variant: 'info',
        title: nextVal ? 'WhatsApp rent reminders enabled' : 'WhatsApp reminders paused',
        description: nextVal
          ? `We will send DiscHub links to ${tenant.phone} 3 days before due date.`
          : 'You can re-enable automated payment reminders anytime.',
      });
    } finally {
      setTogglingAlerts(false);
    }
  };

  return (
    <PublicLinkShell
      org={org}
      title={`${property.name} · ${unit.label}`}
      subtitle={tenant.fullName}
    >
      <div className="space-y-5">
        {/* Hero Gradient Tenant Balance Card */}
        <section className="surface-card rounded-3xl overflow-hidden shadow-[0_14px_34px_-18px_rgba(28,14,7,0.22)]">
          <div
            className="gloss-sheen-ambient relative overflow-hidden px-5 sm:px-6 py-4 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.22)]"
            style={{ backgroundImage: 'var(--brand-gradient)', backgroundColor: 'var(--brand-color)' }}
          >
            <div className="relative z-10 min-w-0">
              <p className="text-xs text-white/80 font-medium">{org.name} · Resident Portal</p>
              <h1 className="font-display font-bold text-lg sm:text-xl leading-tight mt-0.5 truncate">
                {property.name} · {unit.label}
              </h1>
            </div>
            <div className="relative z-10 text-left sm:text-right text-xs text-white/90 shrink-0">
              <p className="font-semibold">{tenant.fullName}</p>
              <p className="font-mono text-white/75">{daysRemaining} days left on lease</p>
            </div>
          </div>

          <div className="p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-slate-500">
                  {amountDueNow > 0 ? 'Amount due now' : 'Current balance'}
                </p>
                <p className="text-3xl sm:text-4xl font-bold font-mono tabular-nums text-gradient-brand mt-0.5">
                  {formatCurrency(amountDueNow, currency)}
                </p>
                {amountDueNow === 0 && (
                  <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 mt-1">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    You are all caught up on rent
                  </p>
                )}
              </div>

              <div className="sm:text-right text-sm text-slate-600 pt-3 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                <p className="text-xs text-slate-500">Next scheduled rent</p>
                <p className="font-mono tabular-nums font-bold text-slate-950 mt-0.5">
                  {formatCurrency(nextDueAmount, currency)}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">Due {formatShortDate(nextDueDate)}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <Button size="lg" fullWidth onClick={() => setCheckoutOpen(true)}>
                <CreditCard className="h-4 w-4" />
                {amountDueNow > 0
                  ? `Pay ${formatCurrency(amountDueNow, currency)} via DiscHub`
                  : `Pay ahead · ${formatCurrency(nextDueAmount, currency)}`}
              </Button>
              <Button
                variant="secondary"
                size="lg"
                fullWidth
                onClick={() => {
                  setProofForm({
                    amount: amountDueNow > 0 ? String(amountDueNow) : String(nextDueAmount),
                    reference: '',
                  });
                  setProofPhotos([]);
                  setProofErrors({});
                  setProofOpen(true);
                }}
              >
                <Upload className="h-4 w-4" />
                Already paid? Upload slip
              </Button>
            </div>

            <div className="pt-3 border-t border-slate-100">
              <DiscHubAcceptedStrip rails={org.enabledPaymentRails} size="xs" />
            </div>
          </div>
        </section>

        {/* Compact 4-Tile Resident Quick Utilities Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <button
            type="button"
            onClick={() => {
              setTab('maintenance');
              setIssueOpen(true);
            }}
            className="surface-interactive gloss-chip px-3 py-2.5 flex items-center gap-2.5 text-left cursor-pointer min-h-[48px]"
          >
            <Wrench className="h-4 w-4 shrink-0" style={{ color: 'var(--brand-color)' }} />
            <span className="text-xs font-semibold text-slate-900 truncate">Log repair</span>
          </button>

          <button
            type="button"
            onClick={() => {
              lolwapaApi.downloadLeaseAgreementPdf({
                orgName: org.name,
                tenantName: tenant.fullName,
                propertyName: property.name,
                propertyAddress: property.address,
                unitLabel: unit.label,
                startDate: tenant.leaseStart,
                endDate: tenant.leaseEnd,
                monthlyRent: tenant.monthlyRent,
                depositAmount: lease?.depositAmount ?? tenant.monthlyRent,
                currency,
              });
              pushToast({ variant: 'info', title: 'Downloaded Lease Summary PDF' });
            }}
            className="surface-interactive gloss-chip px-3 py-2.5 flex items-center gap-2.5 text-left cursor-pointer min-h-[48px]"
          >
            <FileText className="h-4 w-4 text-slate-600 shrink-0" />
            <span className="text-xs font-semibold text-slate-900 truncate">Lease PDF</span>
          </button>

          <a
            href={`tel:${managerContact.emergencyPhone}`}
            className="surface-interactive gloss-chip px-3 py-2.5 flex items-center gap-2.5 text-left min-h-[48px]"
          >
            <ShieldAlert className="h-4 w-4 text-red-600 shrink-0" />
            <span className="text-xs font-semibold text-slate-900 truncate">24/7 Emergency</span>
          </a>

          <button
            type="button"
            disabled={togglingAlerts}
            onClick={handleToggleWhatsapp}
            className="surface-interactive gloss-chip px-3 py-2.5 flex items-center gap-2.5 text-left cursor-pointer min-h-[48px]"
          >
            <Bell
              className={`h-4 w-4 shrink-0 ${
                tenant.autoRemindWhatsapp ? 'text-emerald-600' : 'text-slate-400'
              }`}
            />
            <span className="text-xs font-semibold text-slate-900 truncate">
              {tenant.autoRemindWhatsapp ? 'Alerts: On' : 'Alerts: Off'}
            </span>
          </button>
        </div>

        {/* Zero-Horizontal-Scroll 5-Tab Resident Suite */}
        <Tabs<TenantTab>
          variant="underline"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'history', label: 'Rent', count: invoices.length },
            { value: 'receipts', label: 'Receipts', count: receipts.length },
            { value: 'maintenance', label: 'Repairs', count: tickets.length },
            { value: 'lease', label: 'Lease' },
            { value: 'notices', label: 'Notices', count: notices.length },
          ]}
        />

        {/* TAB 1: Rent History */}
        {tab === 'history' && (
          <div className="space-y-3">
            {invoices.length === 0 ? (
              <EmptyState
                title="No rent history yet"
                description="Your monthly rent statements and DiscHub payment statuses will appear here once billed."
                ctaLabel="Refresh"
                onCta={reload}
              />
            ) : (
              <div className="surface-card divide-y divide-slate-100 overflow-hidden">
                {invoices.map((inv) => {
                  const hasReceipt = inv.status === 'paid' || inv.payments.length > 0;
                  const latestMethod = inv.payments[0]?.method;
                  return (
                    <button
                      key={inv.id}
                      type="button"
                      disabled={!hasReceipt}
                      onClick={() => hasReceipt && setViewingInvoice(inv)}
                      className={`w-full text-left px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 min-h-[64px] transition-colors ${
                        hasReceipt ? 'hover:bg-slate-50 cursor-pointer' : 'cursor-default'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-sm sm:text-base font-semibold text-slate-950">
                            {formatMonthLabel(inv.month)}
                          </p>
                          {latestMethod && <PaymentRailLogo rail={latestMethod} size="xs" />}
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                          Due {formatShortDate(inv.dueDate)} · Paid{' '}
                          {formatCurrency(inv.amountPaid, currency)}
                        </p>
                      </div>
                      <div className="text-right space-y-1 shrink-0">
                        <p className="font-mono font-bold tabular-nums text-sm text-slate-950">
                          {formatCurrency(inv.amountDue, currency)}
                        </p>
                        <div className="flex items-center justify-end gap-2">
                          <RentStatusPill status={inv.status} />
                          {hasReceipt && (
                            <span
                              className="text-xs font-semibold underline"
                              style={{ color: 'var(--brand-color)' }}
                            >
                              Receipt
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: Official Pre-Signed Receipts */}
        {tab === 'receipts' && (
          <div className="space-y-3">
            {receipts.length === 0 ? (
              <EmptyState
                icon={<FileText className="h-5 w-5" />}
                title="No payment receipts yet"
                description="Once you settle rent via DiscHub or upload proof of transfer, official PDF receipts are issued here."
                ctaLabel="Pay rent via DiscHub"
                onCta={() => setCheckoutOpen(true)}
              />
            ) : (
              <>
                <p className="text-xs text-slate-500">
                  Pre-signed receipt links remain active for 15 minutes for tenant privacy.
                </p>
                <div className="surface-card divide-y divide-slate-100 overflow-hidden">
                  {receipts.map((rec) => (
                    <div
                      key={rec.id}
                      className="px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="pt-0.5">
                          <PaymentRailLogo rail={rec.method} size="sm" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-950 font-mono">
                            {rec.receiptNumber}
                          </p>
                          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                            {formatMonthLabel(rec.month)} ·{' '}
                            <span className="font-mono tabular-nums font-semibold text-slate-950">
                              {formatCurrency(rec.amount, currency)}
                            </span>
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {formatDateTime(rec.paidAt)} · {PAYMENT_METHOD_LABELS[rec.method]} ·{' '}
                            <span className="font-mono">{rec.reference}</span>
                          </p>
                        </div>
                      </div>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          lolwapaApi.downloadReceiptPdf({
                            receiptNumber: rec.receiptNumber,
                            month: rec.month,
                            amount: rec.amount,
                            paidAt: rec.paidAt,
                            method: rec.method,
                            reference: rec.reference,
                            tenantName: tenant.fullName,
                            unitLabel: unit.label,
                            propertyName: property.name,
                            currency,
                            orgName: org.name,
                          });
                          pushToast({
                            variant: 'info',
                            title: `Downloaded ${rec.receiptNumber}.pdf`,
                          });
                        }}
                      >
                        <Download className="h-3.5 w-3.5" />
                        PDF
                      </Button>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {/* TAB 3: Maintenance & Repair Progress */}
        {tab === 'maintenance' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base sm:text-lg font-bold text-slate-950">Repair requests</h2>
              <Button size="sm" onClick={() => setIssueOpen((v) => !v)}>
                <Wrench className="h-3.5 w-3.5" />
                {issueOpen ? 'Hide form' : 'Log an issue'}
              </Button>
            </div>

            {issueOpen && (
              <form onSubmit={handleSubmitIssue} className="surface-card p-5 space-y-4">
                <h3 className="text-sm font-bold text-slate-950">Report a maintenance issue</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <Select
                    label="Category"
                    value={issueForm.category}
                    onChange={(e) =>
                      setIssueForm({ ...issueForm, category: e.target.value as TicketCategory })
                    }
                    options={Object.entries(CATEGORY_LABELS).map(([value, label]) => ({
                      value,
                      label,
                    }))}
                  />
                  <Select
                    label="Urgency"
                    value={issueForm.urgency}
                    onChange={(e) =>
                      setIssueForm({ ...issueForm, urgency: e.target.value as TicketUrgency })
                    }
                    options={Object.entries(URGENCY_LABELS).map(([value, label]) => ({
                      value,
                      label,
                    }))}
                  />
                </div>
                <Textarea
                  label="What needs attention?"
                  required
                  rows={3}
                  placeholder="Describe the issue clearly and mention best times for technician access..."
                  value={issueForm.description}
                  onChange={(e) => setIssueForm({ ...issueForm, description: e.target.value })}
                  onBlur={(e) =>
                    setIssueError(validators.required(e.target.value, 'a description of the issue'))
                  }
                  error={issueError}
                />
                <PhotoUpload
                  label="Photos (up to 4)"
                  hint="Compressed under 1 MB each on your device before uploading."
                  maxPhotos={4}
                  photos={issuePhotos}
                  onChange={setIssuePhotos}
                />
                <div className="flex flex-col sm:flex-row justify-end gap-2 pt-1">
                  <Button variant="secondary" size="sm" onClick={() => setIssueOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" size="sm" loading={submittingIssue}>
                    Submit repair request
                  </Button>
                </div>
              </form>
            )}

            {tickets.length === 0 ? (
              <EmptyState
                icon={<Wrench className="h-5 w-5" />}
                title="No maintenance issues logged"
                description="Need a repair in your unit? Log an issue with up to 4 photos and track every update here."
                ctaLabel="Log an issue"
                onCta={() => setIssueOpen(true)}
              />
            ) : (
              <div className="space-y-3">
                {tickets.map((t) => {
                  const expanded = expandedTicketId === t.id;
                  const stepIdx = getRepairStepIndex(t.status);
                  return (
                    <div key={t.id} className="surface-card overflow-hidden">
                      <button
                        type="button"
                        onClick={() => setExpandedTicketId(expanded ? null : t.id)}
                        className="w-full text-left px-4 sm:px-5 py-3.5 space-y-3 cursor-pointer"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 space-y-0.5">
                            <p className="text-xs text-slate-500 font-mono">
                              {t.code} · {CATEGORY_LABELS[t.category]} · {formatShortDate(t.createdAt)}
                            </p>
                            <p className="text-sm sm:text-base font-semibold text-slate-950">
                              {t.title}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <TicketStatusPill status={t.status} />
                            {expanded ? (
                              <ChevronUp className="h-4 w-4 text-slate-400" />
                            ) : (
                              <ChevronDown className="h-4 w-4 text-slate-400" />
                            )}
                          </div>
                        </div>

                        {/* 4-step visual repair progress tracker */}
                        <div className="grid grid-cols-4 gap-1.5">
                          {REPAIR_STEPS.map((st, idx) => {
                            const done = idx <= stepIdx;
                            return (
                              <div key={st.key} className="space-y-1">
                                <div
                                  className="h-1.5 rounded-full transition-colors"
                                  style={{
                                    backgroundColor: done ? 'var(--brand-color)' : '#E2E8F0',
                                  }}
                                />
                                <p
                                  className={`text-[10px] font-medium ${
                                    done ? 'text-slate-800' : 'text-slate-400'
                                  }`}
                                >
                                  {st.label}
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      </button>

                      {expanded && (
                        <div className="px-4 sm:px-5 pb-4 pt-2 border-t border-slate-100 space-y-3.5">
                          <div className="flex items-center gap-2">
                            <UrgencyChip urgency={t.urgency} />
                          </div>
                          <p className="text-sm text-slate-700 leading-relaxed">{t.description}</p>
                          {t.photos.length > 0 && (
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                              {t.photos.map((src, i) => (
                                <button
                                  key={`${src}-${i}`}
                                  type="button"
                                  onClick={() => setLightboxPhoto(src)}
                                  className="aspect-[4/3] w-full overflow-hidden rounded-xl border border-slate-200 cursor-pointer"
                                >
                                  <img
                                    src={src}
                                    alt={`Issue attachment ${i + 1}`}
                                    referrerPolicy="no-referrer"
                                    className="w-full h-full object-cover"
                                  />
                                </button>
                              ))}
                            </div>
                          )}
                          <div className="space-y-2">
                            <p className="text-xs font-semibold text-slate-700">Status history</p>
                            <ol className="space-y-2">
                              {t.events.map((ev) => (
                                <li
                                  key={ev.id}
                                  className="text-xs bg-slate-50 border border-slate-200/70 rounded-xl p-3"
                                >
                                  <div className="flex items-center justify-between gap-2 text-slate-500">
                                    <span className="font-semibold text-slate-900">
                                      {ev.actorName}
                                    </span>
                                    <span className="font-mono tabular-nums">
                                      {formatDateTime(ev.createdAt)}
                                    </span>
                                  </div>
                                  <p className="text-slate-700 mt-1">{ev.message}</p>
                                </li>
                              ))}
                            </ol>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: Lease, Documents & Contacts */}
        {tab === 'lease' && (
          <div className="space-y-4">
            <div className="surface-card p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-slate-950">Active residential lease</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {property.name} · {unit.label} ({unit.bedrooms} bedrooms)
                  </p>
                </div>
                <Button size="sm" variant="secondary" onClick={() => setRenewalOpen(true)}>
                  <CalendarClock className="h-3.5 w-3.5" />
                  Request renewal
                </Button>
              </div>

              <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-2xl bg-slate-50 border border-slate-200/70 p-3.5 text-xs">
                <div>
                  <dt className="text-slate-400">Lease start</dt>
                  <dd className="font-mono font-semibold text-slate-950 mt-0.5">
                    {formatShortDate(tenant.leaseStart)}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">Lease end</dt>
                  <dd className="font-mono font-semibold text-slate-950 mt-0.5">
                    {formatShortDate(tenant.leaseEnd)}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">Monthly rent</dt>
                  <dd className="font-mono font-semibold text-slate-950 tabular-nums mt-0.5">
                    {formatCurrency(tenant.monthlyRent, currency)}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">Deposit held</dt>
                  <dd className="font-mono font-semibold text-emerald-700 tabular-nums mt-0.5">
                    {formatCurrency(lease?.depositAmount ?? tenant.monthlyRent, currency)}
                  </dd>
                </div>
              </dl>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Term progress</span>
                  <span className="font-mono tabular-nums text-slate-700 font-medium">
                    {daysRemaining} days remaining ({leasePct}%)
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-stone-200/75 overflow-hidden">
                  <div
                    className="fluid-bar-fill h-full rounded-full"
                    style={{
                      width: `${leasePct}%`,
                      backgroundImage: 'var(--brand-gradient)',
                    }}
                  />
                </div>
              </div>

              {/* Downloadable Tenant Documents */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <Button
                  variant="secondary"
                  fullWidth
                  onClick={() => {
                    lolwapaApi.downloadLeaseAgreementPdf({
                      orgName: org.name,
                      tenantName: tenant.fullName,
                      propertyName: property.name,
                      propertyAddress: property.address,
                      unitLabel: unit.label,
                      startDate: tenant.leaseStart,
                      endDate: tenant.leaseEnd,
                      monthlyRent: tenant.monthlyRent,
                      depositAmount: lease?.depositAmount ?? tenant.monthlyRent,
                      currency,
                    });
                    pushToast({ variant: 'info', title: 'Downloaded Lease Agreement PDF' });
                  }}
                >
                  <Download className="h-4 w-4" />
                  Lease Agreement PDF
                </Button>
                <Button
                  variant="secondary"
                  fullWidth
                  onClick={() => {
                    lolwapaApi.downloadHouseRulesPdf({
                      orgName: org.name,
                      propertyName: property.name,
                    });
                    pushToast({ variant: 'info', title: 'Downloaded House Rules PDF' });
                  }}
                >
                  <BookOpen className="h-4 w-4" />
                  House Rules & Handbook PDF
                </Button>
              </div>
            </div>

            {/* Property Manager & 24/7 Emergency Contacts */}
            <div className="surface-card p-5 space-y-3.5">
              <div>
                <h3 className="text-sm font-bold text-slate-950">Property contacts & support</h3>
                <p className="text-xs text-slate-500 mt-0.5">{property.address}</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <a
                  href={`tel:${managerContact.phone}`}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-slate-100/70 p-3 flex items-center gap-2.5 transition-colors"
                >
                  <Phone className="h-4 w-4 shrink-0" style={{ color: 'var(--brand-color)' }} />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-950 truncate">
                      {managerContact.name}
                    </p>
                    <p className="text-[11px] font-mono text-slate-500">{managerContact.phone}</p>
                  </div>
                </a>
                <a
                  href={`mailto:${managerContact.email}`}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-slate-100/70 p-3 flex items-center gap-2.5 transition-colors"
                >
                  <Mail className="h-4 w-4 text-slate-600 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-950">Email office</p>
                    <p className="text-[11px] text-slate-500 truncate">{managerContact.email}</p>
                  </div>
                </a>
                <a
                  href={`tel:${managerContact.emergencyPhone}`}
                  className="rounded-xl border border-red-200 bg-red-50/60 hover:bg-red-50 p-3 flex items-center gap-2.5 transition-colors"
                >
                  <ShieldAlert className="h-4 w-4 text-red-600 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-red-900">24/7 Emergency</p>
                    <p className="text-[11px] font-mono text-red-700">
                      {managerContact.emergencyPhone}
                    </p>
                  </div>
                </a>
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: Building Notices & Direct Messaging */}
        {tab === 'notices' && (
          <div className="space-y-4">
            <div className="space-y-2.5">
              <h2 className="text-base font-bold text-slate-950">Building notices</h2>
              {notices.length === 0 ? (
                <div className="surface-card p-6 text-center text-sm text-slate-500">
                  No building announcements posted for {property.name} right now.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {notices.map((n) => (
                    <article key={n.id} className="surface-card p-4 space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                        <span className="font-semibold" style={{ color: 'var(--brand-color)' }}>
                          {NOTICE_CATEGORY_LABEL[n.category] ?? 'Notice'}
                        </span>
                        <span className="font-mono tabular-nums">
                          {formatShortDate(n.publishedAt)}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-slate-950">{n.title}</h3>
                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{n.body}</p>
                      <p className="text-[11px] text-slate-400 pt-1">Posted by {n.authorName}</p>
                    </article>
                  ))}
                </div>
              )}
            </div>

            {/* Direct Message Property Manager */}
            <div className="surface-card p-4 sm:p-5 space-y-4">
              <div className="flex items-center gap-2">
                <MessageSquare className="h-4 w-4" style={{ color: 'var(--brand-color)' }} />
                <h3 className="text-sm font-bold text-slate-950">
                  Message {managerContact.name}
                </h3>
              </div>

              <div className="space-y-2.5 max-h-64 overflow-y-auto">
                {messages.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Questions about rent, guest parking, or repairs? Send a direct note below.
                  </p>
                ) : (
                  messages.map((m) => {
                    const isTenant = m.senderRole === 'tenant';
                    return (
                      <div
                        key={m.id}
                        style={isTenant ? { background: 'var(--brand-gradient)' } : undefined}
                        className={`rounded-2xl p-3 text-xs sm:text-sm max-w-[90%] ${
                          isTenant
                            ? 'ml-auto text-white shadow-xs'
                            : 'bg-stone-100 text-slate-800'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3 text-[11px] opacity-80 mb-1">
                          <span className="font-semibold">{m.senderName}</span>
                          <span className="font-mono">{formatDateTime(m.createdAt)}</span>
                        </div>
                        <p className="leading-relaxed">{m.body}</p>
                      </div>
                    );
                  })
                )}
              </div>

              <form onSubmit={handleSendMessage} className="flex items-center gap-2">
                <div className="flex-1">
                  <Input
                    aria-label="Write a message to property manager"
                    placeholder="Type a message to your property manager..."
                    value={messageText}
                    onChange={(e) => setMessageText(e.target.value)}
                  />
                </div>
                <Button type="submit" loading={sendingMsg} disabled={!messageText.trim()}>
                  <Send className="h-4 w-4" />
                  <span className="hidden sm:inline">Send</span>
                </Button>
              </form>
            </div>
          </div>
        )}
      </div>

      {/* DiscHub Local Payment Method Checkout Modal */}
      <DiscHubCheckoutModal
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        defaultAmount={amountDueNow > 0 ? amountDueNow : nextDueAmount}
        currency={currency}
        tenantPhone={tenant.phone}
        enabledRails={org.enabledPaymentRails}
        orgName={org.name}
        merchantId={org.dischubMerchantId}
        onSubmitPayment={handleInitiateDiscHubPayment}
      />

      {/* DiscHub Authorization Redirect Modal */}
      <PaynowRedirectModal
        open={Boolean(paynowSession)}
        onClose={() => setPaynowSession(null)}
        session={paynowSession}
        tenantToken={token}
        onCompleteRedirect={handleCompletePaynowRedirect}
      />

      {/* Lease Renewal Request Modal */}
      <Modal
        open={renewalOpen}
        onClose={() => setRenewalOpen(false)}
        title="Request lease renewal"
        subtitle={`${property.name} · ${unit.label} (ends ${formatShortDate(tenant.leaseEnd)})`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setRenewalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="lease-renewal-form" loading={renewing}>
              Send renewal request
            </Button>
          </>
        }
      >
        <form id="lease-renewal-form" onSubmit={handleRequestRenewal} className="space-y-4">
          <Select
            label="Preferred renewal duration"
            value={renewalTerm}
            onChange={(e) => setRenewalTerm(e.target.value)}
            options={[
              { value: '6', label: '6 months extension' },
              { value: '12', label: '12 months standard lease' },
              { value: '24', label: '24 months locked rate' },
            ]}
          />
          <p className="text-xs text-slate-600 leading-relaxed">
            Your property manager ({managerContact.name}) will review your request and share the
            updated agreement directly in your portal.
          </p>
        </form>
      </Modal>

      {/* Upload Proof of Payment Modal */}
      <Modal
        open={proofOpen}
        onClose={() => setProofOpen(false)}
        title="Upload proof of payment"
        subtitle="Paid directly via bank EFT or mobile wallet? Attach your slip to reconcile immediately."
        footer={
          <>
            <Button variant="secondary" onClick={() => setProofOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="upload-proof-form" loading={proofSaving}>
              Submit proof
            </Button>
          </>
        }
      >
        <form id="upload-proof-form" onSubmit={handleUploadProof} className="space-y-4">
          <Input
            label="Amount paid"
            type="number"
            step="0.01"
            required
            value={proofForm.amount}
            onChange={(e) => setProofForm({ ...proofForm, amount: e.target.value })}
            onBlur={(e) => validateProofField('amount', e.target.value)}
            error={proofErrors.amount}
          />
          <Input
            label="Bank or mobile wallet reference"
            required
            placeholder="e.g. ECO-441098 or ZIPIT-99210"
            value={proofForm.reference}
            onChange={(e) => setProofForm({ ...proofForm, reference: e.target.value })}
            onBlur={(e) => validateProofField('reference', e.target.value)}
            error={proofErrors.reference}
          />
          <PhotoUpload
            label="Payment slip photo"
            hint="Upload a screenshot or photo of your receipt (compressed under 1 MB)."
            maxPhotos={1}
            photos={proofPhotos}
            onChange={(p) => {
              setProofPhotos(p);
              if (p.length > 0) setProofErrors((prev) => ({ ...prev, photo: null }));
            }}
          />
          {proofErrors.photo && (
            <p role="alert" className="text-xs text-red-700">
              {proofErrors.photo}
            </p>
          )}
        </form>
      </Modal>

      {/* Receipt View Modal */}
      <Modal
        open={Boolean(viewingInvoice)}
        onClose={() => setViewingInvoice(null)}
        title={viewingInvoice ? `Receipt · ${formatMonthLabel(viewingInvoice.month)}` : 'Receipt'}
        subtitle={`${property.name} · ${unit.label}`}
      >
        {viewingInvoice && (
          <div className="space-y-4">
            {viewingInvoice.payments.map((p) => (
              <div
                key={p.id}
                className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-sm font-bold text-emerald-700">
                    <PaymentRailLogo rail={p.method} size="xs" />
                    {p.receiptNumber}
                  </span>
                  <span className="font-mono font-bold tabular-nums text-slate-950">
                    {formatCurrency(p.amount, currency)}
                  </span>
                </div>
                <dl className="grid grid-cols-2 gap-2 text-xs text-slate-600">
                  <div>
                    <dt className="text-slate-400">Date paid</dt>
                    <dd className="text-slate-900 mt-0.5">{formatDateTime(p.paidAt)}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Method</dt>
                    <dd className="text-slate-900 mt-0.5">{PAYMENT_METHOD_LABELS[p.method]}</dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-slate-400">DiscHub Reference</dt>
                    <dd className="font-mono text-slate-900 mt-0.5">{p.reference}</dd>
                  </div>
                </dl>
                <Button
                  variant="secondary"
                  fullWidth
                  onClick={() => {
                    lolwapaApi.downloadReceiptPdf({
                      receiptNumber: p.receiptNumber,
                      month: viewingInvoice.month,
                      amount: p.amount,
                      paidAt: p.paidAt,
                      method: p.method,
                      reference: p.reference,
                      tenantName: tenant.fullName,
                      unitLabel: unit.label,
                      propertyName: property.name,
                      currency,
                      orgName: org.name,
                    });
                  }}
                >
                  <Download className="h-4 w-4" />
                  Download receipt PDF
                </Button>
              </div>
            ))}
          </div>
        )}
      </Modal>

      {/* Photo Lightbox */}
      <Modal
        open={Boolean(lightboxPhoto)}
        onClose={() => setLightboxPhoto(null)}
        title="Repair attachment"
        size="lg"
      >
        {lightboxPhoto && (
          <img
            src={lightboxPhoto}
            alt="Maintenance attachment preview"
            referrerPolicy="no-referrer"
            className="w-full rounded-xl border border-slate-200 max-h-[70vh] object-contain"
          />
        )}
      </Modal>
    </PublicLinkShell>
  );
};
