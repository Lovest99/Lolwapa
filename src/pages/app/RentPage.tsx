// src/pages/app/RentPage.tsx
import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Bell, CreditCard, Download, FilePlus2, Receipt } from 'lucide-react';
import { getCurrentMonthKey, lolwapaApi } from '../../../packages/core/api-client/lolwapa';
import {
  ALL_DISCHUB_RAILS,
  DISCHUB_RAIL_META,
  PAYMENT_METHOD_LABELS,
  formatCurrency,
  formatMonthLabel,
  formatShortDate,
  getDaysOverdue,
  validators,
  type DiscHubLocalRail,
  type PaymentMethod,
  type RentInvoice,
  type RentInvoiceStatus,
} from '../../../packages/core/schemas/lolwapa';
import {
  Button,
  DiscHubAcceptedStrip,
  DiscHubLogo,
  Drawer,
  EmptyState,
  Input,
  Modal,
  PaymentRailLogo,
  PhotoUpload,
  RentStatusPill,
  Skeleton,
  Tabs,
  Textarea,
  useToast,
  type UploadedPhoto,
} from '../../../packages/ui';
import { useLolwapaQuery, useOptimisticMutation } from '../../hooks/useLolwapaData';

const isDiscHubRail = (method: PaymentMethod): method is DiscHubLocalRail =>
  (ALL_DISCHUB_RAILS as readonly string[]).includes(method);

type RentTab = 'all' | 'due' | 'partial' | 'overdue' | 'paid';

export const RentPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const { pushToast } = useToast();
  const runOptimistic = useOptimisticMutation();

  const [month, setMonth] = useState(getCurrentMonthKey());
  const initialTab = (searchParams.get('tab') as RentTab) || 'all';
  const [tab, setTab] = useState<RentTab>(initialTab);
  const [generating, setGenerating] = useState(false);

  const { data, setData, loading, error, reload } = useLolwapaQuery(
    () => lolwapaApi.listRentData(month),
    [month]
  );

  const org = lolwapaApi.getSnapshot().settings.org;
  const currency = org.currency;

  const [payingInvoice, setPayingInvoice] = useState<RentInvoice | null>(null);
  const [payForm, setPayForm] = useState({
    amount: '',
    method: (org.enabledPaymentRails[0] ?? 'orange_money') as PaymentMethod,
    reference: '',
  });
  const [payProof, setPayProof] = useState<UploadedPhoto[]>([]);
  const [payErrors, setPayErrors] = useState<Record<string, string | null>>({});

  const [waivingInvoice, setWaivingInvoice] = useState<RentInvoice | null>(null);
  const [waiveReason, setWaiveReason] = useState('');
  const [waiveError, setWaiveError] = useState<string | null>(null);

  const invoices = data?.invoices ?? [];
  const tenants = data?.tenants ?? [];
  const units = data?.units ?? [];
  const properties = data?.properties ?? [];

  const filteredInvoices = useMemo(() => {
    if (tab === 'all') return invoices;
    return invoices.filter((i) => i.status === tab);
  }, [invoices, tab]);

  const ageingTotals = useMemo(() => {
    let b0_7 = 0;
    let b8_30 = 0;
    let b31 = 0;
    let totalCollected = 0;
    let totalBilled = 0;

    invoices.forEach((inv) => {
      totalCollected += inv.amountPaid;
      if (inv.status !== 'waived') totalBilled += inv.amountDue;
      if (inv.status === 'paid' || inv.status === 'waived') return;
      const balance = Math.max(0, inv.amountDue - inv.amountPaid);
      const days = getDaysOverdue(inv.dueDate);
      if (days <= 7) b0_7 += balance;
      else if (days <= 30) b8_30 += balance;
      else b31 += balance;
    });
    const pct = totalBilled > 0 ? Math.min(100, Math.round((totalCollected / totalBilled) * 100)) : 0;
    return { b0_7, b8_30, b31, totalCollected, totalBilled, pct };
  }, [invoices]);

  const handleGenerateInvoices = async () => {
    setGenerating(true);
    try {
      const res = await lolwapaApi.generateInvoicesForMonth(month);
      if (res.created === 0) {
        pushToast({
          variant: 'info',
          title: `Invoices already generated for ${formatMonthLabel(month)}`,
          description: `${res.skippedExisting} active leases already have an invoice for this month.`,
        });
      } else {
        pushToast({
          variant: 'success',
          title: `Created ${res.created} ${res.created === 1 ? 'invoice' : 'invoices'}`,
          description: `${res.skippedExisting} already existed and were left untouched.`,
        });
      }
    } catch (err) {
      pushToast({
        variant: 'error',
        title: 'Could not generate invoices',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setGenerating(false);
    }
  };

  const openRecordPayment = (inv: RentInvoice) => {
    setPayingInvoice(inv);
    setPayForm({
      amount: String(Math.max(0, inv.amountDue - inv.amountPaid)),
      method: (org.enabledPaymentRails[0] ?? 'orange_money') as PaymentMethod,
      reference: '',
    });
    setPayProof([]);
    setPayErrors({});
  };

  const validatePayField = (field: 'amount' | 'reference', val: string) => {
    const err =
      field === 'amount'
        ? validators.positiveNumber(val, 'payment amount')
        : validators.required(val, 'a payment reference');
    setPayErrors((p) => ({ ...p, [field]: err }));
    return err;
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingInvoice || !data) return;
    const e1 = validatePayField('amount', payForm.amount);
    const e2 = validatePayField('reference', payForm.reference);
    if (e1 || e2) return;

    const inv = payingInvoice;
    const amountNum = Number(payForm.amount);
    const method = payForm.method;
    const reference = payForm.reference.trim();
    const proofUrl = payProof[0]?.dataUrl;
    setPayingInvoice(null);

    await runOptimistic({
      applyOptimistic: () => {
        const prev = data;
        setData({
          ...data,
          invoices: data.invoices.map((item) => {
            if (item.id !== inv.id) return item;
            const nextPaid = item.amountPaid + amountNum;
            const nextStatus: RentInvoiceStatus =
              nextPaid >= item.amountDue ? 'paid' : 'partial';
            return { ...item, amountPaid: nextPaid, status: nextStatus };
          }),
        });
        return () => setData(prev);
      },
      mutation: () =>
        lolwapaApi.recordPayment(inv.id, {
          amount: amountNum,
          method,
          reference,
          proofUrl,
        }),
      successTitle: `Payment of ${formatCurrency(amountNum, currency)} recorded`,
      successDescription: `Receipt generated for reference ${reference}.`,
      errorTitle: 'Could not record payment',
    });
  };

  const handleSendReminder = async (inv: RentInvoice) => {
    if (!data) return;
    const tenant = tenants.find((t) => t.id === inv.tenantId);
    await runOptimistic({
      applyOptimistic: () => {
        const prev = data;
        setData({
          ...data,
          invoices: data.invoices.map((i) =>
            i.id === inv.id ? { ...i, lastReminderSentAt: new Date().toISOString() } : i
          ),
        });
        return () => setData(prev);
      },
      mutation: () => lolwapaApi.sendRentReminder(inv.id),
      successTitle: `Reminder sent to ${tenant?.fullName ?? 'tenant'}`,
      errorTitle: 'Could not send reminder',
    });
  };

  const handleWaive = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!waivingInvoice || !data) return;
    const err = validators.required(waiveReason, 'a reason for waiving this invoice');
    setWaiveError(err);
    if (err) return;

    const inv = waivingInvoice;
    const reason = waiveReason.trim();
    setWaivingInvoice(null);
    setWaiveReason('');
    setWaiveError(null);

    await runOptimistic({
      applyOptimistic: () => {
        const prev = data;
        setData({
          ...data,
          invoices: data.invoices.map((i) =>
            i.id === inv.id ? { ...i, status: 'waived', waivedReason: reason } : i
          ),
        });
        return () => setData(prev);
      },
      mutation: () => lolwapaApi.waiveInvoice(inv.id, reason),
      successTitle: 'Invoice waived',
      successDescription: `Marked as waived (${reason}).`,
      errorTitle: 'Could not waive invoice',
    });
  };

  const handleDownloadLatestReceipt = (inv: RentInvoice) => {
    const latest = inv.payments[0];
    if (!latest) return;
    const t = tenants.find((x) => x.id === inv.tenantId);
    const u = units.find((x) => x.id === inv.unitId);
    const p = properties.find((x) => x.id === inv.propertyId);
    lolwapaApi.downloadReceiptPdf({
      receiptNumber: latest.receiptNumber,
      month: inv.month,
      amount: latest.amount,
      paidAt: latest.paidAt,
      method: latest.method,
      reference: latest.reference,
      tenantName: t?.fullName ?? 'Tenant',
      unitLabel: u?.label ?? 'Unit',
      propertyName: p?.name ?? 'Property',
    });
    pushToast({ variant: 'info', title: `Downloaded ${latest.receiptNumber}.pdf` });
  };

  const handleExportCsv = () => {
    const header = ['Month', 'Tenant', 'Unit', 'Amount Due', 'Amount Paid', 'Status', 'Due Date'];
    const rows = filteredInvoices.map((inv) => {
      const t = tenants.find((x) => x.id === inv.tenantId);
      const u = units.find((x) => x.id === inv.unitId);
      return [
        inv.month,
        `"${t?.fullName ?? ''}"`,
        `"${u?.label ?? ''}"`,
        inv.amountDue,
        inv.amountPaid,
        inv.status,
        inv.dueDate,
      ].join(',');
    });
    const csv = [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lolwapa-rent-${month}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    pushToast({ variant: 'info', title: `Exported lolwapa-rent-${month}.csv` });
  };

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Skeleton className="h-7 w-44" />
          <Skeleton className="h-10 w-48" />
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <Skeleton key={n} className="h-24 w-full rounded-2xl" />
          ))}
        </div>
        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 space-y-3">
          {[1, 2, 3, 4, 5].map((n) => (
            <Skeleton key={n} className="h-12 w-full" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <EmptyState
        title="Could not load rent ledger"
        description={error}
        ctaLabel="Retry"
        onCta={reload}
      />
    );
  }

  const tabCounts = {
    all: invoices.length,
    due: invoices.filter((i) => i.status === 'due').length,
    partial: invoices.filter((i) => i.status === 'partial').length,
    overdue: invoices.filter((i) => i.status === 'overdue').length,
    paid: invoices.filter((i) => i.status === 'paid').length,
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-bold text-slate-950 tracking-tight leading-tight">
            Rent ledger
          </h1>
          <p className="text-sm text-slate-500 mt-1">{formatMonthLabel(month)}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="month"
            aria-label="Select billing month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="min-h-[44px] sm:min-h-[40px] rounded-lg border border-slate-200 bg-white px-3 text-base sm:text-sm font-mono text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
          />
          <Button
            variant="secondary"
            onClick={handleExportCsv}
            disabled={filteredInvoices.length === 0}
          >
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
          <Button loading={generating} onClick={handleGenerateInvoices}>
            <FilePlus2 className="h-4 w-4" />
            Generate invoices
          </Button>
        </div>
      </div>

      {/* Ageing Totals Header */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="surface-tint-brand border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] rounded-2xl p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-600">Collected</p>
            <span className="text-xs font-mono font-semibold tabular-nums text-emerald-700">
              {ageingTotals.pct}%
            </span>
          </div>
          <p className="text-lg sm:text-xl font-bold font-mono tabular-nums text-emerald-700">
            {formatCurrency(ageingTotals.totalCollected, currency)}
          </p>
          <div className="h-1.5 w-full rounded-full bg-slate-200/70 overflow-hidden">
            <div
              className="h-full rounded-full transition-[width] duration-300"
              style={{
                width: `${ageingTotals.pct}%`,
                background: 'var(--brand-gradient)',
              }}
            />
          </div>
        </div>
        <div className="bg-white border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] rounded-2xl p-4">
          <p className="text-xs text-slate-500">Unpaid 0–7 days</p>
          <p className="text-lg sm:text-xl font-bold font-mono tabular-nums text-slate-950 mt-1.5">
            {formatCurrency(ageingTotals.b0_7, currency)}
          </p>
        </div>
        <div className="bg-white border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] rounded-2xl p-4">
          <p className="text-xs text-slate-500">Overdue 8–30 days</p>
          <p className="text-lg sm:text-xl font-bold font-mono tabular-nums text-amber-700 mt-1.5">
            {formatCurrency(ageingTotals.b8_30, currency)}
          </p>
        </div>
        <div className="bg-white border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] rounded-2xl p-4">
          <p className="text-xs text-slate-500">Overdue 31+ days</p>
          <p className="text-lg sm:text-xl font-bold font-mono tabular-nums text-red-700 mt-1.5">
            {formatCurrency(ageingTotals.b31, currency)}
          </p>
        </div>
      </div>

      {/* Compact DiscHub Active Rails Strip */}
      <div className="bg-white border border-slate-200/80 rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 text-xs text-slate-600">
          <DiscHubLogo compact />
          <span className="hidden sm:inline text-slate-400">·</span>
          <span className="hidden sm:inline font-mono text-[11px] text-slate-500">
            {org.dischubMerchantId}
          </span>
        </div>
        <DiscHubAcceptedStrip rails={org.enabledPaymentRails} size="xs" />
      </div>

      {/* Status Tabs */}
      <Tabs<RentTab>
        value={tab}
        onChange={setTab}
        options={[
          { value: 'all', label: 'All', count: tabCounts.all },
          { value: 'due', label: 'Due', count: tabCounts.due },
          { value: 'partial', label: 'Partial', count: tabCounts.partial },
          { value: 'overdue', label: 'Overdue', count: tabCounts.overdue },
          { value: 'paid', label: 'Paid', count: tabCounts.paid },
        ]}
      />

      {invoices.length === 0 ? (
        <EmptyState
          icon={<CreditCard className="h-5 w-5" />}
          title={`No invoices for ${formatMonthLabel(month)}`}
          description="Generate invoices for all active leases in one idempotent click. Existing invoices are never duplicated."
          ctaLabel="Generate invoices for month"
          onCta={handleGenerateInvoices}
        />
      ) : filteredInvoices.length === 0 ? (
        <EmptyState
          title={`No ${tab} invoices in ${formatMonthLabel(month)}`}
          description="Switch to another status tab or view all invoices for this month."
          ctaLabel="Show all invoices"
          onCta={() => setTab('all')}
        />
      ) : (
        <>
          {/* Mobile Native Cards (< md / 375px) */}
          <div className="md:hidden space-y-3">
            {filteredInvoices.map((inv) => {
              const tenant = tenants.find((t) => t.id === inv.tenantId);
              const unit = units.find((u) => u.id === inv.unitId);
              const canCollect = inv.status !== 'paid' && inv.status !== 'waived';
              return (
                <div
                  key={inv.id}
                  className="bg-white border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] rounded-2xl p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-base font-semibold text-slate-950 truncate">
                        {tenant?.fullName ?? 'Tenant'}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {unit?.label ?? '—'} · Due {formatShortDate(inv.dueDate)}
                      </p>
                    </div>
                    <RentStatusPill status={inv.status} />
                  </div>

                  <div className="grid grid-cols-2 gap-3 py-2.5 border-y border-slate-100 text-sm">
                    <div>
                      <p className="text-xs text-slate-500">Amount due</p>
                      <p className="font-mono font-semibold tabular-nums text-slate-950 mt-0.5">
                        {formatCurrency(inv.amountDue, currency)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-slate-500">Amount paid</p>
                      <div className="inline-flex items-center justify-end gap-1.5 mt-0.5">
                        {inv.payments[0] && isDiscHubRail(inv.payments[0].method) && (
                          <PaymentRailLogo rail={inv.payments[0].method} size="xs" />
                        )}
                        <p className="font-mono font-medium tabular-nums text-emerald-700">
                          {formatCurrency(inv.amountPaid, currency)}
                        </p>
                      </div>
                    </div>
                  </div>

                  {canCollect ? (
                    <div className="grid grid-cols-2 gap-2">
                      <Button size="sm" fullWidth onClick={() => openRecordPayment(inv)}>
                        <Receipt className="h-3.5 w-3.5" />
                        Record payment
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        fullWidth
                        onClick={() => handleSendReminder(inv)}
                      >
                        <Bell className="h-3.5 w-3.5" />
                        Remind
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        fullWidth
                        className="col-span-2"
                        onClick={() => {
                          setWaivingInvoice(inv);
                          setWaiveReason('');
                          setWaiveError(null);
                        }}
                      >
                        Waive invoice
                      </Button>
                    </div>
                  ) : inv.payments.length > 0 ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      fullWidth
                      onClick={() => handleDownloadLatestReceipt(inv)}
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download receipt PDF
                    </Button>
                  ) : (
                    <p className="text-xs text-slate-500">{inv.waivedReason || 'Waived'}</p>
                  )}
                </div>
              );
            })}
          </div>

          {/* Desktop Table (md+) */}
          <div className="hidden md:block bg-white border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200/80 bg-slate-50/70 text-xs text-slate-500">
                    <th className="text-left font-medium px-4 py-3">Tenant</th>
                    <th className="text-left font-medium px-4 py-3">Unit</th>
                    <th className="text-right font-medium px-4 py-3">Amount due</th>
                    <th className="text-right font-medium px-4 py-3">Amount paid</th>
                    <th className="text-left font-medium px-4 py-3">Status</th>
                    <th className="text-left font-medium px-4 py-3">Due date</th>
                    <th className="text-right font-medium px-4 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredInvoices.map((inv) => {
                    const tenant = tenants.find((t) => t.id === inv.tenantId);
                    const unit = units.find((u) => u.id === inv.unitId);
                    const canCollect = inv.status !== 'paid' && inv.status !== 'waived';

                    return (
                      <tr key={inv.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-4 py-3.5">
                          <p className="font-medium text-slate-950">
                            {tenant?.fullName ?? 'Tenant'}
                          </p>
                          {inv.lastReminderSentAt && (
                            <p className="text-xs text-slate-400">
                              Reminded {formatShortDate(inv.lastReminderSentAt)}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-slate-700 whitespace-nowrap">
                          {unit?.label ?? '—'}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono tabular-nums font-medium text-slate-950 whitespace-nowrap">
                          {formatCurrency(inv.amountDue, currency)}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {inv.payments[0] && isDiscHubRail(inv.payments[0].method) && (
                              <PaymentRailLogo rail={inv.payments[0].method} size="xs" />
                            )}
                            <span>{formatCurrency(inv.amountPaid, currency)}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <RentStatusPill status={inv.status} />
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap">
                          {formatShortDate(inv.dueDate)}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center justify-end gap-1.5">
                            {canCollect ? (
                              <>
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  onClick={() => openRecordPayment(inv)}
                                >
                                  <Receipt className="h-3.5 w-3.5" />
                                  Record payment
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => handleSendReminder(inv)}
                                >
                                  <Bell className="h-3.5 w-3.5" />
                                  Send reminder
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => {
                                    setWaivingInvoice(inv);
                                    setWaiveReason('');
                                    setWaiveError(null);
                                  }}
                                >
                                  Waive
                                </Button>
                              </>
                            ) : inv.payments.length > 0 ? (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => handleDownloadLatestReceipt(inv)}
                              >
                                <Download className="h-3.5 w-3.5" />
                                Receipt PDF
                              </Button>
                            ) : (
                              <span className="text-xs text-slate-400 px-2">
                                {inv.waivedReason || 'Waived'}
                              </span>
                            )}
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

      {/* Record Payment Drawer */}
      <Drawer
        open={Boolean(payingInvoice)}
        onClose={() => setPayingInvoice(null)}
        title="Record rent payment"
        subtitle={
          payingInvoice
            ? `Balance remaining: ${formatCurrency(
                Math.max(0, payingInvoice.amountDue - payingInvoice.amountPaid),
                currency
              )}`
            : undefined
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setPayingInvoice(null)}>
              Cancel
            </Button>
            <Button type="submit" form="record-payment-form">
              Save payment
            </Button>
          </>
        }
      >
        <form id="record-payment-form" onSubmit={handleRecordPayment} className="space-y-4">
          <Input
            label="Amount received"
            type="number"
            step="0.01"
            required
            value={payForm.amount}
            onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
            onBlur={(e) => validatePayField('amount', e.target.value)}
            error={payErrors.amount}
          />
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="block text-sm font-medium text-slate-800">
                DiscHub / local payment method
              </label>
              <DiscHubLogo compact />
            </div>
            <div className="grid grid-cols-2 gap-2">
              {ALL_DISCHUB_RAILS.map((rail) => {
                const selected = payForm.method === rail;
                return (
                  <button
                    key={rail}
                    type="button"
                    onClick={() => setPayForm({ ...payForm, method: rail })}
                    className={`flex items-center gap-2 px-2.5 py-2 rounded-xl border text-left transition-all cursor-pointer ${
                      selected
                        ? 'border-teal-600 bg-teal-50/60 ring-1 ring-teal-600/20'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <PaymentRailLogo rail={rail} size="xs" />
                    <span className="min-w-0">
                      <span className="block text-xs font-semibold text-slate-900 truncate">
                        {DISCHUB_RAIL_META[rail].shortName}
                      </span>
                      <span className="block text-[10px] text-slate-500 truncate">
                        {DISCHUB_RAIL_META[rail].subtitle}
                      </span>
                    </span>
                  </button>
                );
              })}
              {(['bank_transfer', 'cash'] as PaymentMethod[]).map((fallback) => {
                const selected = payForm.method === fallback;
                return (
                  <button
                    key={fallback}
                    type="button"
                    onClick={() => setPayForm({ ...payForm, method: fallback })}
                    className={`flex items-center justify-center px-2.5 py-2.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                      selected
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {PAYMENT_METHOD_LABELS[fallback]}
                  </button>
                );
              })}
            </div>
          </div>
          <Input
            label="Transaction reference"
            required
            placeholder="e.g. DHB-883920 or Orange Money ref"
            value={payForm.reference}
            onChange={(e) => setPayForm({ ...payForm, reference: e.target.value })}
            onBlur={(e) => validatePayField('reference', e.target.value)}
            error={payErrors.reference}
          />
          <PhotoUpload
            label="Proof of payment (optional)"
            hint="Upload a receipt screenshot or bank slip. Compressed automatically under 1 MB."
            maxPhotos={1}
            photos={payProof}
            onChange={setPayProof}
          />
        </form>
      </Drawer>

      {/* Waive Invoice Modal */}
      <Modal
        open={Boolean(waivingInvoice)}
        onClose={() => setWaivingInvoice(null)}
        title="Waive rent invoice"
        subtitle="Waived invoices are excluded from arrears ageing and rent reminders."
        footer={
          <>
            <Button variant="secondary" onClick={() => setWaivingInvoice(null)}>
              Cancel
            </Button>
            <Button type="submit" form="waive-form" variant="danger">
              Confirm waive
            </Button>
          </>
        }
      >
        <form id="waive-form" onSubmit={handleWaive} className="space-y-4">
          <Textarea
            label="Reason for waiving"
            required
            placeholder="e.g. Approved 1-month rent credit for roof repair inconvenience"
            value={waiveReason}
            onChange={(e) => setWaiveReason(e.target.value)}
            onBlur={(e) =>
              setWaiveError(validators.required(e.target.value, 'a reason for waiving this invoice'))
            }
            error={waiveError}
          />
        </form>
      </Modal>
    </div>
  );
};
