// packages/ui/PaynowRedirect.tsx
// Shared PaynowRedirect + PaynowStatusPoller components for /t/[token] and /t/[token]/paid?ref=...
// Never uses spinners: uses smooth progress bar and layout-matched skeleton lines.

import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, CheckCircle2, ExternalLink, ShieldCheck, XCircle } from 'lucide-react';
import {
  formatCurrency,
  formatDateTime,
  type CurrencyCode,
  type PaynowInitiateResponse,
  type PaynowStatusResponse,
} from '../core/schemas/lolwapa';
import { Button } from './Button';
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

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Continue to Paynow"
      subtitle={`Reference ${session.reference}`}
      size="md"
    >
      <div className="space-y-5">
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="text-slate-600">Amount to pay</span>
            <span className="font-mono font-semibold text-base text-slate-900 tabular-nums">
              {formatCurrency(session.amount, session.currency)}
            </span>
          </div>
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Gateway</span>
            <span className="font-medium text-slate-700">Paynow Secure Checkout</span>
          </div>
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Redirect URL</span>
            <span className="font-mono truncate max-w-[220px]">{session.redirectUrl}</span>
          </div>
        </div>

        <div className="flex items-start gap-2.5 text-xs text-slate-600">
          <ShieldCheck className="h-4 w-4 text-emerald-700 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            After authorizing payment via EcoCash, Visa, Mastercard, or instant EFT on Paynow, you
            will be returned automatically to confirm your receipt.
          </p>
        </div>

        <div className="space-y-2.5 pt-2">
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
            'Payment confirmation timed out after 60 seconds. Check your bank or mobile money statement, or upload proof of payment in your portal.'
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
            : 'Unable to reach payment verification endpoint. Refresh this page to check again.'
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
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex items-start gap-3">
          <div className="h-11 w-11 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Payment confirmed</h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Your rent payment has been recorded and your receipt is ready.
            </p>
          </div>
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-lg bg-slate-50 border border-slate-200/80 p-4 text-sm">
          <div>
            <dt className="text-xs text-slate-500">Amount paid</dt>
            <dd className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
              {formatCurrency(result.amount, currency)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Receipt number</dt>
            <dd className="font-mono font-medium text-slate-900 mt-0.5">
              {result.receiptNumber ?? 'Issued'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Paynow reference</dt>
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
    );
  }

  if (result?.status === 'failed' || result?.status === 'cancelled' || pollError) {
    return (
      <div className="bg-white border border-red-200 rounded-xl p-6 space-y-5">
        <div className="flex items-start gap-3">
          <div className="h-11 w-11 rounded-full bg-red-50 text-red-700 flex items-center justify-center shrink-0">
            <XCircle className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Payment was not completed</h1>
            <p className="text-sm text-slate-600 mt-1 leading-relaxed">
              {result?.failureReason ?? pollError}
            </p>
          </div>
        </div>
        <p className="text-xs font-mono text-slate-500">Reference: {reference}</p>
        <div className="flex flex-col sm:flex-row gap-2.5">
          <Button fullWidth onClick={onRetryPayment}>
            Try paying again
          </Button>
          <Button variant="secondary" fullWidth onClick={onReturnToPortal}>
            Return to portal
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Confirming your Paynow payment</h1>
        <p className="text-sm text-slate-600 mt-1">
          Checking payment status for reference <span className="font-mono text-slate-800">{reference}</span>. Keep this tab open — this usually takes a few seconds.
        </p>
      </div>

      {/* Smooth progress bar (no spinner) */}
      <div className="space-y-2">
        <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{
              width: `${Math.max(12, progressPct)}%`,
              backgroundColor: 'var(--brand-color)',
            }}
          />
        </div>
        <div className="flex items-center justify-between text-xs font-mono tabular-nums text-slate-500">
          <span>Polling Paynow...</span>
          <span>{MAX_POLL_SECONDS - elapsed}s remaining</span>
        </div>
      </div>

      {/* Layout-matched skeleton preview of receipt details */}
      <div className="grid grid-cols-2 gap-3 rounded-lg bg-slate-50 border border-slate-200/80 p-4">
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
