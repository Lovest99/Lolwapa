// packages/ui/DiscHubPayment.tsx
// DiscHub Local Payment Gateway UI with authentic vector brand logos for all local payment rails:
// Orange Money, MyZaka (Mascom), Smega (BTC), Paynow, EcoCash, FNB Pay2Cell/EFT, and Visa/Mastercard.

import React, { useEffect, useState } from 'react';
import { ArrowRight, Check, Lock, ShieldCheck, Smartphone } from 'lucide-react';
import {
  ALL_DISCHUB_RAILS,
  DISCHUB_RAIL_META,
  formatCurrency,
  validators,
  type CurrencyCode,
  type DiscHubLocalRail,
  type PaymentMethod,
} from '../core/schemas/lolwapa';
import { Button } from './Button';
import { Input } from './FormControls';
import { Modal } from './Overlay';

// Crisp DiscHub Gateway brand logo mark
export const DiscHubLogo: React.FC<{ compact?: boolean; light?: boolean }> = ({
  compact = false,
  light = false,
}) => (
  <span className="inline-flex items-center gap-2 select-none">
    <svg
      width={compact ? 22 : 26}
      height={compact ? 22 : 26}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <defs>
        <linearGradient id="dischubGrad" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0EA5E9" />
          <stop offset="55%" stopColor="#0F766E" />
          <stop offset="100%" stopColor="#064E3B" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="url(#dischubGrad)" />
      <circle cx="16" cy="16" r="8.5" stroke="white" strokeWidth="2.4" strokeOpacity="0.95" />
      <circle cx="16" cy="16" r="3.4" fill="#5EEAD4" />
      <path d="M21.8 10.2L25.2 6.8" stroke="#5EEAD4" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
    <span className="inline-flex flex-col leading-none">
      <span
        className={`font-display font-bold tracking-tight ${
          compact ? 'text-xs' : 'text-sm'
        } ${light ? 'text-white' : 'text-slate-950'}`}
      >
        DiscHub
      </span>
      {!compact && (
        <span
          className={`text-[10px] font-medium mt-0.5 ${
            light ? 'text-slate-300' : 'text-slate-500'
          }`}
        >
          Local Payments Gateway
        </span>
      )}
    </span>
  </span>
);

// Authentic vector brand marks for every local Southern African payment method
export const PaymentRailLogo: React.FC<{
  rail: PaymentMethod;
  size?: 'xs' | 'sm' | 'md';
}> = ({ rail, size = 'md' }) => {
  const dims =
    size === 'xs'
      ? 'h-5 w-8 rounded-[5px]'
      : size === 'sm'
      ? 'h-7 w-11 rounded-md'
      : 'h-9 w-14 rounded-lg';

  switch (rail) {
    case 'orange_money':
      return (
        <span
          title="Orange Money"
          className={`${dims} inline-flex items-center justify-center shrink-0 overflow-hidden bg-[#FF7900] shadow-[inset_0_0_0_1px_rgba(0,0,0,0.08)]`}
        >
          <svg viewBox="0 0 56 36" className="w-full h-full" aria-hidden="true">
            <rect width="56" height="36" fill="#FF7900" />
            <text
              x="7"
              y="18"
              fill="#FFFFFF"
              fontFamily="Plus Jakarta Sans, sans-serif"
              fontWeight="800"
              fontSize="10.5"
              letterSpacing="-0.3"
            >
              orange
            </text>
            <rect x="7" y="23" width="16" height="4" rx="1" fill="#FFFFFF" />
            <text
              x="25.5"
              y="27"
              fill="#111827"
              fontFamily="Plus Jakarta Sans, sans-serif"
              fontWeight="800"
              fontSize="7"
            >
              Money
            </text>
          </svg>
        </span>
      );

    case 'myzaka':
      return (
        <span
          title="MyZaka by Mascom"
          className={`${dims} inline-flex items-center justify-center shrink-0 overflow-hidden bg-[#002F6C] shadow-[inset_0_0_0_1px_rgba(0,0,0,0.08)]`}
        >
          <svg viewBox="0 0 56 36" className="w-full h-full" aria-hidden="true">
            <rect width="56" height="36" fill="#002F6C" />
            <path d="M0 0H21L13 36H0V0Z" fill="#FFD200" />
            <path
              d="M5 12H15L6 24H15"
              stroke="#002F6C"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
            <text
              x="20"
              y="18"
              fill="#FFFFFF"
              fontFamily="Plus Jakarta Sans, sans-serif"
              fontWeight="800"
              fontSize="8.5"
            >
              MyZaka
            </text>
            <text
              x="20.5"
              y="26.5"
              fill="#FFD200"
              fontFamily="Plus Jakarta Sans, sans-serif"
              fontWeight="700"
              fontSize="5.6"
              letterSpacing="0.4"
            >
              MASCOM
            </text>
          </svg>
        </span>
      );

    case 'smega':
      return (
        <span
          title="BTC Smega"
          className={`${dims} inline-flex items-center justify-center shrink-0 overflow-hidden bg-[#009A44] shadow-[inset_0_0_0_1px_rgba(0,0,0,0.08)]`}
        >
          <svg viewBox="0 0 56 36" className="w-full h-full" aria-hidden="true">
            <defs>
              <linearGradient id="smegaG" x1="0" y1="0" x2="56" y2="36" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#00A651" />
                <stop offset="100%" stopColor="#006A38" />
              </linearGradient>
            </defs>
            <rect width="56" height="36" fill="url(#smegaG)" />
            <circle cx="12" cy="18" r="6.5" fill="#FFFFFF" fillOpacity="0.18" />
            <circle cx="12" cy="18" r="3.4" fill="#FFD200" />
            <text
              x="21.5"
              y="18.5"
              fill="#FFFFFF"
              fontFamily="Plus Jakarta Sans, sans-serif"
              fontWeight="800"
              fontSize="9"
            >
              Smega
            </text>
            <text
              x="22"
              y="26.5"
              fill="#D1FAE5"
              fontFamily="Plus Jakarta Sans, sans-serif"
              fontWeight="700"
              fontSize="5.8"
            >
              BTC MOBILE
            </text>
          </svg>
        </span>
      );

    case 'paynow':
      return (
        <span
          title="Paynow"
          className={`${dims} inline-flex items-center justify-center shrink-0 overflow-hidden bg-[#004A8F] shadow-[inset_0_0_0_1px_rgba(0,0,0,0.08)]`}
        >
          <svg viewBox="0 0 56 36" className="w-full h-full" aria-hidden="true">
            <rect width="56" height="36" fill="#004A8F" />
            <path d="M6 12L14 18L6 24V12Z" fill="#F58220" />
            <text
              x="16.5"
              y="21"
              fill="#FFFFFF"
              fontFamily="Plus Jakarta Sans, sans-serif"
              fontWeight="800"
              fontSize="9.5"
              letterSpacing="-0.3"
            >
              paynow
            </text>
          </svg>
        </span>
      );

    case 'ecocash':
      return (
        <span
          title="EcoCash"
          className={`${dims} inline-flex items-center justify-center shrink-0 overflow-hidden bg-white border border-slate-200`}
        >
          <svg viewBox="0 0 56 36" className="w-full h-full" aria-hidden="true">
            <rect width="56" height="36" fill="#FFFFFF" />
            <rect x="0" y="29" width="56" height="7" fill="#0057A8" />
            <text
              x="5.5"
              y="21"
              fill="#0057A8"
              fontFamily="Plus Jakarta Sans, sans-serif"
              fontWeight="800"
              fontSize="10.5"
            >
              Eco
            </text>
            <text
              x="24.5"
              y="21"
              fill="#E31837"
              fontFamily="Plus Jakarta Sans, sans-serif"
              fontWeight="800"
              fontSize="10.5"
            >
              Cash
            </text>
          </svg>
        </span>
      );

    case 'fnb_pay2cell':
    case 'bank_transfer':
      return (
        <span
          title="FNB Pay2Cell / Instant EFT"
          className={`${dims} inline-flex items-center justify-center shrink-0 overflow-hidden bg-[#009999] shadow-[inset_0_0_0_1px_rgba(0,0,0,0.08)]`}
        >
          <svg viewBox="0 0 56 36" className="w-full h-full" aria-hidden="true">
            <rect width="56" height="36" fill="#009999" />
            <circle cx="15" cy="18" r="8" fill="#FA9D1E" />
            <path d="M15 23V16M11.5 16.5C13 14.5 17 14.5 18.5 16.5" stroke="#003D3D" strokeWidth="1.8" strokeLinecap="round" />
            <text
              x="26"
              y="19"
              fill="#FFFFFF"
              fontFamily="Plus Jakarta Sans, sans-serif"
              fontWeight="800"
              fontSize="10.5"
            >
              FNB
            </text>
            <text
              x="26"
              y="26.5"
              fill="#E0F7FA"
              fontFamily="Plus Jakarta Sans, sans-serif"
              fontWeight="700"
              fontSize="5.4"
            >
              PAY2CELL
            </text>
          </svg>
        </span>
      );

    case 'visa_mastercard':
    case 'card':
      return (
        <span
          title="Visa & Mastercard"
          className={`${dims} inline-flex items-center justify-center shrink-0 overflow-hidden bg-[#0F172A] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]`}
        >
          <svg viewBox="0 0 56 36" className="w-full h-full" aria-hidden="true">
            <rect width="56" height="36" fill="#0F172A" />
            <text
              x="5.5"
              y="21"
              fill="#FFFFFF"
              fontFamily="Plus Jakarta Sans, sans-serif"
              fontWeight="800"
              fontStyle="italic"
              fontSize="9.5"
            >
              VISA
            </text>
            <circle cx="38" cy="18" r="6.2" fill="#EB001B" />
            <circle cx="45.5" cy="18" r="6.2" fill="#F79E1B" fillOpacity="0.92" />
          </svg>
        </span>
      );

    default:
      return (
        <span
          title="Local payment"
          className={`${dims} inline-flex items-center justify-center shrink-0 bg-slate-100 border border-slate-200 text-[10px] font-mono font-semibold text-slate-700`}
        >
          {rail === 'cash' ? 'CASH' : 'MOMO'}
        </span>
      );
  }
};

// Compact visual strip showing accepted local payment logos under DiscHub
export const DiscHubAcceptedStrip: React.FC<{
  rails?: DiscHubLocalRail[];
  size?: 'xs' | 'sm';
  dark?: boolean;
}> = ({ rails = ALL_DISCHUB_RAILS, size = 'xs', dark = false }) => (
  <div className="flex flex-wrap items-center gap-1.5">
    <span
      className={`text-[11px] font-medium mr-1 ${dark ? 'text-slate-300' : 'text-slate-500'}`}
    >
      Powered by DiscHub
    </span>
    {rails.map((rail) => (
      <PaymentRailLogo key={rail} rail={rail} size={size} />
    ))}
  </div>
);

export interface DiscHubCheckoutModalProps {
  open: boolean;
  onClose: () => void;
  defaultAmount: number;
  currency: CurrencyCode;
  tenantPhone?: string;
  enabledRails: DiscHubLocalRail[];
  orgName: string;
  merchantId: string;
  onSubmitPayment: (input: {
    rail: DiscHubLocalRail;
    amount: number;
    payerAccount?: string;
  }) => Promise<void>;
}

export const DiscHubCheckoutModal: React.FC<DiscHubCheckoutModalProps> = ({
  open,
  onClose,
  defaultAmount,
  currency,
  tenantPhone = '',
  enabledRails,
  orgName,
  merchantId,
  onSubmitPayment,
}) => {
  const rails = enabledRails.length > 0 ? enabledRails : ALL_DISCHUB_RAILS;
  const [selectedRail, setSelectedRail] = useState<DiscHubLocalRail>(rails[0]);
  const [amount, setAmount] = useState(String(defaultAmount));
  const [payerPhone, setPayerPhone] = useState(tenantPhone);
  const [errors, setErrors] = useState<{ amount?: string | null; phone?: string | null }>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setSelectedRail(rails[0]);
      setAmount(String(defaultAmount));
      setPayerPhone(tenantPhone);
      setErrors({});
    }
  }, [open, defaultAmount, tenantPhone, rails]);

  const railMeta = DISCHUB_RAIL_META[selectedRail];
  const parsedAmount = Number(amount) || 0;

  const validateAmount = (v: string) => {
    const err = validators.positiveNumber(v, 'payment amount');
    setErrors((p) => ({ ...p, amount: err }));
    return err;
  };

  const validatePhone = (v: string) => {
    if (!railMeta.requiresPhone) {
      setErrors((p) => ({ ...p, phone: null }));
      return null;
    }
    const err = validators.phone(v);
    setErrors((p) => ({ ...p, phone: err }));
    return err;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const e1 = validateAmount(amount);
    const e2 = validatePhone(payerPhone);
    if (e1 || e2) return;

    setSubmitting(true);
    try {
      await onSubmitPayment({
        rail: selectedRail,
        amount: Number(amount),
        payerAccount: railMeta.requiresPhone ? payerPhone.trim() : undefined,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Pay rent via DiscHub"
      subtitle={`Instant local settlement to ${orgName}`}
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Compact DiscHub Gateway Header */}
        <div className="rounded-2xl p-3.5 bg-gradient-to-r from-slate-900 via-slate-800 to-teal-950 text-white flex items-center justify-between gap-3">
          <DiscHubLogo light />
          <div className="text-right">
            <p className="text-[11px] text-slate-300">Merchant ID</p>
            <p className="text-xs font-mono text-teal-200">{merchantId}</p>
          </div>
        </div>

        {/* Local Payment Method Selector Grid */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-slate-700">Select local payment method</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {rails.map((rail) => {
              const meta = DISCHUB_RAIL_META[rail];
              const active = selectedRail === rail;
              return (
                <button
                  key={rail}
                  type="button"
                  onClick={() => {
                    setSelectedRail(rail);
                    setErrors((p) => ({ ...p, phone: null }));
                  }}
                  style={
                    active
                      ? {
                          borderColor: 'var(--brand-color)',
                          backgroundColor: 'var(--brand-color-soft)',
                        }
                      : undefined
                  }
                  className={`flex items-center gap-3 p-2.5 rounded-xl border text-left transition-all cursor-pointer min-h-[56px] ${
                    active
                      ? 'shadow-xs'
                      : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/70'
                  }`}
                >
                  <PaymentRailLogo rail={rail} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-slate-950 truncate leading-tight">
                      {meta.name}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate mt-0.5">{meta.subtitle}</p>
                  </div>
                  <div
                    className={`h-5 w-5 rounded-full flex items-center justify-center shrink-0 border ${
                      active
                        ? 'text-white border-transparent'
                        : 'border-slate-300 bg-white'
                    }`}
                    style={active ? { backgroundColor: 'var(--brand-color)' } : undefined}
                  >
                    {active && <Check className="h-3 w-3" />}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Amount + Optional Mobile Money Prompt Phone */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <Input
            label={`Amount to pay (${currency})`}
            type="number"
            step="0.01"
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            onBlur={(e) => validateAmount(e.target.value)}
            error={errors.amount}
          />

          {railMeta.requiresPhone ? (
            <Input
              label={`${railMeta.shortName} mobile number`}
              type="tel"
              required
              placeholder={railMeta.phonePlaceholder}
              value={payerPhone}
              onChange={(e) => setPayerPhone(e.target.value)}
              onBlur={(e) => validatePhone(e.target.value)}
              error={errors.phone}
            />
          ) : (
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 px-3.5 py-2.5 flex items-center gap-2.5 self-end min-h-[44px]">
              <Smartphone className="h-4 w-4 text-slate-500 shrink-0" />
              <p className="text-xs text-slate-600 leading-snug">
                Redirects to DiscHub {railMeta.shortName} authorization screen.
              </p>
            </div>
          )}
        </div>

        {/* Settlement Summary */}
        <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-3 flex items-center justify-between gap-3 text-xs">
          <span className="inline-flex items-center gap-1.5 text-slate-600">
            <ShieldCheck className="h-4 w-4 text-emerald-700 shrink-0" />
            Zero tenant surcharge · {railMeta.settlement} reconciliation
          </span>
          <span className="font-mono font-bold text-sm text-slate-950 tabular-nums shrink-0">
            {formatCurrency(parsedAmount, currency)}
          </span>
        </div>

        <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-2 pt-1">
          <Button variant="secondary" fullWidth className="sm:w-auto" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" size="lg" fullWidth className="sm:w-auto" loading={submitting}>
            <Lock className="h-4 w-4" />
            Pay {formatCurrency(parsedAmount, currency)} with {railMeta.shortName}
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </form>
    </Modal>
  );
};
