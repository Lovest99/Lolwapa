// src/pages/public/TenantPortalPage.tsx
import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  FileText,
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
  type PaynowInitiateResponse,
  type RentInvoice,
  type TicketCategory,
  type TicketUrgency,
} from '../../../packages/core/schemas/lolwapa';
import {
  Button,
  EmptyState,
  Input,
  Modal,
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

type TenantTab = 'history' | 'receipts' | 'maintenance';

export const TenantPortalPage: React.FC = () => {
  const { token = '' } = useParams();
  const navigate = useNavigate();
  const { pushToast } = useToast();

  const { data, loading, error, reload } = useLolwapaQuery(
    () => lolwapaApi.getPublicTenantPortal(token),
    [token]
  );

  const [tab, setTab] = useState<TenantTab>('history');

  const [initiatingPay, setInitiatingPay] = useState(false);
  const [paynowSession, setPaynowSession] = useState<PaynowInitiateResponse | null>(null);

  const [proofOpen, setProofOpen] = useState(false);
  const [proofSaving, setProofSaving] = useState(false);
  const [proofForm, setProofForm] = useState({ amount: '', reference: '' });
  const [proofPhotos, setProofPhotos] = useState<UploadedPhoto[]>([]);
  const [proofErrors, setProofErrors] = useState<Record<string, string | null>>({});

  const [viewingInvoice, setViewingInvoice] = useState<RentInvoice | null>(null);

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

  if (loading && !data) {
    return (
      <PublicLinkShell title="Tenant portal">
        <div className="space-y-5">
          <div className="bg-white border border-slate-200/90 rounded-2xl p-6 space-y-4">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-10 w-44" />
            <Skeleton className="h-12 w-full rounded-lg" />
            <Skeleton className="h-11 w-full rounded-lg" />
          </div>
          <Skeleton className="h-11 w-full rounded-lg" />
          <div className="bg-white border border-slate-200/90 rounded-2xl p-5 space-y-3">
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
    amountDueNow,
    nextDueDate,
    nextDueAmount,
    invoices,
    receipts,
    tickets,
  } = data;
  const currency = org.currency;

  const handlePayNow = async () => {
    const payAmount = amountDueNow > 0 ? amountDueNow : nextDueAmount;
    setInitiatingPay(true);
    try {
      const session = await lolwapaApi.initiatePublicRentPayment(token, payAmount);
      setPaynowSession(session);
    } catch (err) {
      pushToast({
        variant: 'error',
        title: 'Could not start Paynow checkout',
        description:
          err instanceof Error
            ? err.message
            : 'Try again in a moment, or upload proof of bank transfer instead.',
      });
    } finally {
      setInitiatingPay(false);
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
        description: 'Your payment has been recorded and your receipt is now available.',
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
        title: `Issue ${created.code} logged`,
        description: 'Your property manager has been notified.',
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

  return (
    <PublicLinkShell
      org={org}
      title={`${property.name} · ${unit.label}`}
      subtitle={tenant.fullName}
    >
      <div className="space-y-6">
        {/* Tenant Balance Card */}
        <section className="bg-white border border-slate-200/90 shadow-[0_1px_3px_rgba(15,23,42,0.04)] rounded-2xl overflow-hidden">
          <div
            className="px-5 sm:px-6 py-4 border-b border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-1"
            style={{ backgroundColor: 'var(--brand-color-soft)' }}
          >
            <p className="text-sm font-semibold text-slate-900">
              {property.name} · {unit.label}
            </p>
            <p className="text-xs text-slate-600">Tenant: {tenant.fullName}</p>
          </div>

          <div className="p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-slate-500">
                  {amountDueNow > 0 ? 'Amount due now' : 'Current balance'}
                </p>
                <p className="text-3xl sm:text-4xl font-bold font-mono tabular-nums text-slate-950 mt-1">
                  {formatCurrency(amountDueNow, currency)}
                </p>
                {amountDueNow === 0 && (
                  <p className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 mt-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    You are all caught up on rent
                  </p>
                )}
              </div>

              <div className="sm:text-right text-sm text-slate-600 pt-3 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                <p className="text-xs text-slate-500">Next scheduled rent</p>
                <p className="font-mono tabular-nums font-semibold text-slate-900 mt-0.5">
                  {formatCurrency(nextDueAmount, currency)}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">Due {formatShortDate(nextDueDate)}</p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <Button size="lg" fullWidth loading={initiatingPay} onClick={handlePayNow}>
                {amountDueNow > 0
                  ? `Pay now · ${formatCurrency(amountDueNow, currency)}`
                  : `Pay next month · ${formatCurrency(nextDueAmount, currency)}`}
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
                Already paid? Upload proof
              </Button>
            </div>
          </div>
        </section>

        {/* Tabs: Rent history | Receipts | Maintenance */}
        <Tabs<TenantTab>
          variant="underline"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'history', label: 'Rent history', count: invoices.length },
            { value: 'receipts', label: 'Receipts', count: receipts.length },
            { value: 'maintenance', label: 'Maintenance', count: tickets.length },
          ]}
        />

        {/* Tab 1: Rent history */}
        {tab === 'history' && (
          <div className="space-y-3">
            {invoices.length === 0 ? (
              <EmptyState
                title="No rent history yet"
                description="Your monthly rent statements and payment statuses will appear here once billed."
                ctaLabel="Refresh"
                onCta={reload}
              />
            ) : (
              <div className="bg-white border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] rounded-2xl divide-y divide-slate-100 overflow-hidden">
                {invoices.map((inv) => {
                  const hasReceipt = inv.status === 'paid' || inv.payments.length > 0;
                  return (
                    <button
                      key={inv.id}
                      type="button"
                      disabled={!hasReceipt}
                      onClick={() => hasReceipt && setViewingInvoice(inv)}
                      className={`w-full text-left px-4 sm:px-5 py-4 flex items-center justify-between gap-3 min-h-[68px] transition-colors ${
                        hasReceipt ? 'hover:bg-slate-50 cursor-pointer' : 'cursor-default'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-base font-semibold text-slate-950">
                          {formatMonthLabel(inv.month)}
                        </p>
                        <p className="text-sm text-slate-500 mt-0.5 font-mono tabular-nums">
                          Due {formatShortDate(inv.dueDate)} · Paid{' '}
                          {formatCurrency(inv.amountPaid, currency)}
                        </p>
                      </div>
                      <div className="text-right space-y-1 shrink-0">
                        <p className="font-mono font-semibold tabular-nums text-slate-950">
                          {formatCurrency(inv.amountDue, currency)}
                        </p>
                        <div className="flex items-center justify-end gap-2">
                          <RentStatusPill status={inv.status} />
                          {hasReceipt && (
                            <span
                              className="text-xs font-medium underline"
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

        {/* Tab 2: Receipts (pre-signed URLs, 15-min expiry) */}
        {tab === 'receipts' && (
          <div className="space-y-3">
            {receipts.length === 0 ? (
              <EmptyState
                icon={<FileText className="h-5 w-5" />}
                title="No payment receipts yet"
                description="Once you pay via Paynow or upload proof of transfer, official PDF receipts are issued here."
                ctaLabel="Pay rent now"
                onCta={handlePayNow}
              />
            ) : (
              <>
                <p className="text-xs text-slate-500">
                  Receipt download links are pre-signed and remain valid for 15 minutes for your
                  privacy.
                </p>
                <div className="bg-white border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] rounded-2xl divide-y divide-slate-100 overflow-hidden">
                  {receipts.map((rec) => (
                    <div
                      key={rec.id}
                      className="px-4 sm:px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-base font-semibold text-slate-950 font-mono">
                          {rec.receiptNumber}
                        </p>
                        <p className="text-sm text-slate-600 mt-0.5">
                          {formatMonthLabel(rec.month)} ·{' '}
                          <span className="font-mono tabular-nums font-medium text-slate-950">
                            {formatCurrency(rec.amount, currency)}
                          </span>
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Paid {formatDateTime(rec.paidAt)} via{' '}
                          {PAYMENT_METHOD_LABELS[rec.method]} · Ref {rec.reference}
                        </p>
                        <p className="text-[11px] font-mono text-slate-400 mt-1">
                          Pre-signed link expires {formatDateTime(rec.expiresAt)}
                        </p>
                      </div>
                      <Button
                        variant="secondary"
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
                          });
                          pushToast({
                            variant: 'info',
                            title: `Downloaded ${rec.receiptNumber}.pdf`,
                          });
                        }}
                      >
                        <Download className="h-4 w-4" />
                        Download PDF
                      </Button>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {/* Tab 3: Maintenance */}
        {tab === 'maintenance' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-slate-950">Maintenance requests</h2>
              <Button onClick={() => setIssueOpen((v) => !v)}>
                <Wrench className="h-4 w-4" />
                {issueOpen ? 'Hide form' : 'Log an issue'}
              </Button>
            </div>

            {issueOpen && (
              <form
                onSubmit={handleSubmitIssue}
                className="bg-white border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] rounded-2xl p-5 space-y-4"
              >
                <h3 className="text-base font-semibold text-slate-950">
                  Report a maintenance issue
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                  rows={4}
                  placeholder="Describe the issue clearly and mention the best times for access..."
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
                <div className="flex flex-col sm:flex-row justify-end gap-2.5 pt-2">
                  <Button variant="secondary" onClick={() => setIssueOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" loading={submittingIssue}>
                    Submit issue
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
                  return (
                    <div
                      key={t.id}
                      className="bg-white border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] rounded-2xl overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => setExpandedTicketId(expanded ? null : t.id)}
                        className="w-full text-left px-4 sm:px-5 py-4 flex items-start justify-between gap-3 cursor-pointer"
                      >
                        <div className="min-w-0 space-y-1">
                          <p className="text-xs text-slate-500 font-mono">
                            {t.code} · {CATEGORY_LABELS[t.category]} · {formatShortDate(t.createdAt)}
                          </p>
                          <p className="text-base font-semibold text-slate-950">{t.title}</p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <TicketStatusPill status={t.status} />
                          {expanded ? (
                            <ChevronUp className="h-5 w-5 text-slate-400" />
                          ) : (
                            <ChevronDown className="h-5 w-5 text-slate-400" />
                          )}
                        </div>
                      </button>

                      {expanded && (
                        <div className="px-4 sm:px-5 pb-4 pt-1 border-t border-slate-100 space-y-4">
                          <div className="flex items-center gap-2 pt-2">
                            <UrgencyChip urgency={t.urgency} />
                          </div>
                          <p className="text-sm text-slate-700 leading-relaxed">{t.description}</p>
                          {t.photos.length > 0 && (
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                              {t.photos.map((src, i) => (
                                <img
                                  key={`${src}-${i}`}
                                  src={src}
                                  alt={`Issue attachment ${i + 1}`}
                                  referrerPolicy="no-referrer"
                                  className="aspect-[4/3] w-full object-cover rounded-xl border border-slate-200"
                                />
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
                                    <span className="font-medium text-slate-900">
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
      </div>

      {/* Paynow Redirect Modal */}
      <PaynowRedirectModal
        open={Boolean(paynowSession)}
        onClose={() => setPaynowSession(null)}
        session={paynowSession}
        tenantToken={token}
        onCompleteRedirect={handleCompletePaynowRedirect}
      />

      {/* Upload Proof of Payment Modal */}
      <Modal
        open={proofOpen}
        onClose={() => setProofOpen(false)}
        title="Upload proof of payment"
        subtitle="Paid by bank transfer or mobile money? Attach your slip so we can reconcile your account."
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
            label="Bank or transfer reference"
            required
            placeholder="e.g. FNB-441098"
            value={proofForm.reference}
            onChange={(e) => setProofForm({ ...proofForm, reference: e.target.value })}
            onBlur={(e) => validateProofField('reference', e.target.value)}
            error={proofErrors.reference}
          />
          <PhotoUpload
            label="Payment slip photo"
            hint="Upload a screenshot or clear photo of your receipt (compressed under 1 MB)."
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
                className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700">
                    <CheckCircle2 className="h-4 w-4" />
                    {p.receiptNumber}
                  </span>
                  <span className="font-mono font-bold tabular-nums text-slate-950">
                    {formatCurrency(p.amount, currency)}
                  </span>
                </div>
                <dl className="grid grid-cols-2 gap-2 text-xs text-slate-600">
                  <div>
                    <dt className="text-slate-400">Date paid</dt>
                    <dd className="text-slate-800 mt-0.5">{formatDateTime(p.paidAt)}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Method</dt>
                    <dd className="text-slate-800 mt-0.5">{PAYMENT_METHOD_LABELS[p.method]}</dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-slate-400">Reference</dt>
                    <dd className="font-mono text-slate-800 mt-0.5">{p.reference}</dd>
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
    </PublicLinkShell>
  );
};
