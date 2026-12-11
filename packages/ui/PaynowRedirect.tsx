// packages/ui/PaynowRedirect.tsx
// DiscHub Local Payment Gateway Redirect & 60s Status Poller for /t/[token] and /t/[token]/paid?ref=...
// Never uses spinners: uses smooth gradient progress bar and layout-matched skeleton lines.

import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, CheckCircle2, ExternalLink, ShieldCheck, XCircle } from 'lucide-react';
import {
  DISCHUB_RAIL_META,
  formatCurrency,
  formatDateTime,
  type CurrencyCode,
  type PaynowInitiateResponse,
  type PaynowStatusResponse,
} from '../core/schemas/lolwapa';
import { Button } from './Button';
import { DiscHubLogo, PaymentRailLogo } from './DiscHubPayment';
import { Modal } from './Overlay';

export interface PaynowRedirectModalProps {
  open: boolean;
  onClose: () => void;
  session: PaynowInitiateResponse | null;
  tenantToken: string;
  onCompleteRedirect: (ref: string, outcome: 'paid' | 'failed') => void;
}

export const PaynowRedirectModal: React.FC<PaynowRedirectModalProps> = ({
  open,
  onClose,
  session,
  onCompleteRedirect,
}) => {
  if (!session) return null;
  const railMeta = DISCHUB_RAIL_META[session.paymentRail] ?? DISCHUB_RAIL_META.paynow;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Authorize ${railMeta.name}`}
      subtitle={`DiscHub Reference ${session.reference}`}
      size="md"
    >
      <div className="space-y-4">
        <div className="rounded-2xl border border-slate-200/90 bg-gradient-to-br from-stone-50 via-white to-amber-50/45 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-200/70">
            <DiscHubLogo compact />
            <div className="flex items-center gap-2">
              <PaymentRailLogo rail={session.paymentRail} size="sm" />
              <span className="text-xs font-semibold text-slate-900">{railMeta.name}</span>
            </div>
          </div>

          <div className="flex items-center justify-between text-sm">
            <span className="text-slate-600">Amount to authorize</span>
            <span className="font-mono font-bold text-lg text-slate-950 tabular-nums">
              {formatCurrency(session.amount, session.currency)}
            </span>
          </div>

          {session.payerAccount && (
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Wallet prompt sent to</span>
              <span className="font-mono font-medium text-slate-800">{session.payerAccount}</span>
            </div>
          )}

          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>DiscHub checkout URL</span>
            <span className="font-mono truncate max-w-[200px] text-slate-700">
              {session.redirectUrl}
            </span>
          </div>
        </div>

        <div className="flex items-start gap-2.5 text-xs text-slate-600">
          <ShieldCheck className="h-4 w-4 text-emerald-700 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            {session.payerAccount
              ? `Approve the ${railMeta.name} PIN prompt on ${session.payerAccount}. DiscHub will return you automatically to confirm your official receipt.`
              : `Complete authorization via DiscHub ${railMeta.name}. You will be returned automatically to confirm and download your PDF receipt.`}
          </p>
        </div>

        <div className="space-y-2 pt-1">
          <Button
            fullWidth
            size="lg"
            onClick={() => onCompleteRedirect(session.reference, 'paid')}
          >
            Authorize & return to Lolwapa
            <ArrowRight className="h-4 w-4" />
          </Button>
          <Button
            fullWidth
            variant="secondary"
            size="md"
            onClick={() => onCompleteRedirect(session.reference, 'failed')}
          >
            Simulate cancelled / declined payment
            <ExternalLink className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </Modal>
  );
};

export interface PaynowStatusPollerProps {
  reference: string;
  currency: CurrencyCode;
  pollFn: (ref: string) => Promise<PaynowStatusResponse>;
  onReturnToPortal: () => void;
  onRetryPayment: () => void;
  onDownloadReceipt?: (status: PaynowStatusResponse) => void;
}

const MAX_POLL_SECONDS = 60;

export const PaynowStatusPoller: React.FC<PaynowStatusPollerProps> = ({
  reference,
  currency,
  pollFn,
  onReturnToPortal,
  onRetryPayment,
  onDownloadReceipt,
}) => {
  const [elapsed, setElapsed] = useState(0);
  const [result, setResult] = useState<PaynowStatusResponse | null>(null);
  const [pollError, setPollError] = useState<string | null>(null);
  const settledRef = useRef(false);

  useEffect(() => {
    settledRef.current = false;
    setElapsed(0);
    setResult(null);
    setPollError(null);

    const tickTimer = window.setInterval(() => {
      if (settledRef.current) return;
      setElapsed((prev) => {
        if (prev + 1 >= MAX_POLL_SECONDS) {
          settledRef.current = true;
          setPollError(
            'Payment confirmation timed out after 60 seconds. Check your mobile money or bank SMS, or upload proof of payment in your portal.'
          );
          return MAX_POLL_SECONDS;
        }
        return prev + 1;
      });
    }, 1000);

    const runPoll = async () => {
      if (settledRef.current) return;
      try {
        const res = await pollFn(reference);
        if (res.status === 'paid' || res.status === 'failed' || res.status === 'cancelled') {
          settledRef.current = true;
          setResult(res);
        }
      } catch (err) {
        setPollError(
          err instanceof Error
            ? err.message
            : 'Unable to reach DiscHub payment verification endpoint. Refresh this page to check again.'
        );
      }
    };

    runPoll();
    const pollTimer = window.setInterval(runPoll, 2000);

    return () => {
      window.clearInterval(tickTimer);
      window.clearInterval(pollTimer);
    };
  }, [reference, pollFn]);

  const progressPct = Math.min(100, Math.round((elapsed / MAX_POLL_SECONDS) * 100));

  if (result?.status === 'paid') {
    const rail = result.paymentRail ?? 'ecocash';
    const railMeta = DISCHUB_RAIL_META[rail] ?? DISCHUB_RAIL_META.paynow;

    return (
      <div className="surface-card overflow-hidden">
        <div className="px-6 py-4 surface-gradient-brand gloss-sheen-ambient text-white flex items-center justify-between gap-3">
          <div className="relative z-10 flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-white/15 border border-white/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] flex items-center justify-center shrink-0">
              <CheckCircle2 className="h-5 w-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-bold leading-tight">Payment confirmed</h1>
              <p className="text-xs text-amber-100 mt-0.5">
                Settled via DiscHub · {railMeta.name}
              </p>
            </div>
          </div>
          <div className="relative z-10">
            <PaymentRailLogo rail={rail} size="sm" />
          </div>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl bg-slate-50/90 border border-slate-200/80 p-4 text-sm">
            <div>
              <dt className="text-xs text-slate-500">Amount paid</dt>
              <dd className="font-mono font-bold text-slate-950 tabular-nums mt-0.5">
                {formatCurrency(result.amount, currency)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Receipt number</dt>
              <dd className="font-mono font-semibold text-slate-950 mt-0.5">
                {result.receiptNumber ?? 'Issued'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">DiscHub reference</dt>
              <dd className="font-mono text-slate-800 mt-0.5">{result.reference}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Confirmed at</dt>
              <dd className="text-slate-800 mt-0.5">
                {result.paidAt ? formatDateTime(result.paidAt) : 'Just now'}
              </dd>
            </div>
          </dl>

          <div className="flex flex-col sm:flex-row gap-2.5">
            {onDownloadReceipt && (
              <Button variant="secondary" fullWidth onClick={() => onDownloadReceipt(result)}>
                Download receipt PDF
              </Button>
            )}
            <Button fullWidth onClick={onReturnToPortal}>
              Back to tenant portal
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (result?.status === 'failed' || result?.status === 'cancelled' || pollError) {
    return (
      <div className="surface-card !border-red-200 p-6 space-y-5">
        <div className="flex items-start gap-3">
          <div className="h-11 w-11 rounded-xl bg-red-50 text-red-700 flex items-center justify-center shrink-0">
            <XCircle className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-950">Payment was not completed</h1>
            <p className="text-sm text-slate-600 mt-1 leading-relaxed">
              {result?.failureReason ?? pollError}
            </p>
          </div>
        </div>
        <p className="text-xs font-mono text-slate-500">DiscHub Reference: {reference}</p>
        <div className="flex flex-col sm:flex-row gap-2.5">
          <Button fullWidth onClick={onRetryPayment}>
            Try another local method
          </Button>
          <Button variant="secondary" fullWidth onClick={onReturnToPortal}>
            Return to portal
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="surface-card p-6 space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-950">Confirming DiscHub payment</h1>
          <p className="text-sm text-slate-600 mt-1">
            Verifying settlement for <span className="font-mono text-slate-900">{reference}</span>.
            Keep this tab open — confirmation typically completes in a few seconds.
          </p>
        </div>
        <DiscHubLogo compact />
      </div>

      {/* Smooth fluid gradient progress bar (no spinner) */}
      <div className="space-y-2">
        <div className="h-2.5 w-full rounded-full bg-slate-200/75 overflow-hidden">
          <div
            className="h-full rounded-full fluid-bar-fill transition-all duration-500"
            style={{
              width: `${Math.max(15, progressPct)}%`,
              backgroundImage: 'var(--brand-gradient)',
            }}
          />
        </div>
        <div className="flex items-center justify-between text-xs font-mono tabular-nums text-slate-500">
          <span>Polling DiscHub Gateway...</span>
          <span>{MAX_POLL_SECONDS - elapsed}s remaining</span>
        </div>
      </div>

      {/* Layout-matched skeleton preview of receipt details */}
      <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 border border-slate-200/80 p-4">
        <div className="space-y-1.5">
          <div className="h-3 w-20 rounded skeleton-pulse" />
          <div className="h-5 w-28 rounded skeleton-pulse" />
        </div>
        <div className="space-y-1.5">
          <div className="h-3 w-24 rounded skeleton-pulse" />
          <div className="h-5 w-32 rounded skeleton-pulse" />
        </div>
      </div>
    </div>
  );
};
