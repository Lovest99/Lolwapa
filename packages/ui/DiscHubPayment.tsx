// packages/ui/DiscHubPayment.tsx
// DiscHub Local Payment Gateway UI with REAL official brand logos (locally hosted in /src/assets/logos/)
// for DiscHub, EcoCash, InnBucks, O'mari, ZimSwitch, Paynow, Visa, Mastercard,
// and SADC regional wallets.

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

const LOGO_ASSETS = {
  dischub: '/src/assets/logos/dischub.png',
  orange_money: '/src/assets/logos/orange_money.svg',
  myzaka: '/src/assets/logos/mascom.png',
  smega: '/src/assets/logos/btc_small.png',
  ecocash: '/src/assets/logos/ecocash.png',
  innbucks: '/src/assets/logos/innbucks.png',
  omari: '/src/assets/logos/omari.png',
  zimswitch: '/src/assets/logos/zimswitch.svg',
  paynow: '/src/assets/logos/paynow.svg',
  fnb: '/src/assets/logos/fnb.svg',
  visa: '/src/assets/logos/visa.svg',
  mastercard: '/src/assets/logos/mastercard.svg',
} as const;

// Official DiscHub Gateway brand logo mark
export const DiscHubLogo: React.FC<{ compact?: boolean; light?: boolean }> = ({
  compact = false,
  light = false,
}) => (
  <span className="inline-flex items-center gap-2 select-none">
    <span
      className={`${
        compact ? 'h-6 w-6 rounded-lg p-1' : 'h-7 w-7 rounded-xl p-1'
      } inline-flex items-center justify-center shrink-0 gloss-chip border border-slate-200/90`}
    >
      <img
        src={LOGO_ASSETS.dischub}
        alt="DiscHub"
        className="h-full w-full object-contain"
      />
    </span>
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

// Real official brand logos for every local Southern African payment method
export const PaymentRailLogo: React.FC<{
  rail: PaymentMethod;
  size?: 'xs' | 'sm' | 'md';
}> = ({ rail, size = 'md' }) => {
  const boxDims =
    size === 'xs'
      ? 'h-6 min-w-[44px] px-1.5 rounded-md'
      : size === 'sm'
      ? 'h-8 min-w-[56px] px-2 rounded-lg'
      : 'h-10 min-w-[68px] px-2.5 rounded-xl';

  const imgHeight =
    size === 'xs' ? 'max-h-[14px]' : size === 'sm' ? 'max-h-[20px]' : 'max-h-[24px]';

  const baseBox = `${boxDims} inline-flex items-center justify-center shrink-0 overflow-hidden gloss-chip border border-slate-200/90`;

  switch (rail) {
    case 'orange_money':
      return (
        <span title="Orange Money" className={baseBox}>
          <img
            src={LOGO_ASSETS.orange_money}
            alt="Orange Money"
            className={`${imgHeight} w-auto max-w-[54px] object-contain`}
          />
        </span>
      );

    case 'myzaka':
      return (
        <span title="MyZaka by Mascom" className={`${baseBox} bg-[#FFF200] border-[#F0D900]`}>
          <img
            src={LOGO_ASSETS.myzaka}
            alt="Mascom MyZaka"
            className={`${size === 'xs' ? 'max-h-[18px]' : size === 'sm' ? 'max-h-[24px]' : 'max-h-[30px]'} w-auto object-contain`}
          />
        </span>
      );

    case 'smega':
      return (
        <span title="Smega by BTC" className={`${baseBox} gap-1`}>
          <img
            src={LOGO_ASSETS.smega}
            alt="BTC Smega"
            className={`${size === 'xs' ? 'h-4 w-4' : size === 'sm' ? 'h-5 w-5' : 'h-6 w-6'} object-contain shrink-0`}
          />
          <span
            className={`font-display font-bold tracking-tight text-[#007A33] leading-none ${
              size === 'xs' ? 'text-[9px]' : size === 'sm' ? 'text-[10.5px]' : 'text-xs'
            }`}
          >
            Smega
          </span>
        </span>
      );

    case 'ecocash':
      return (
        <span title="EcoCash" className={baseBox}>
          <img
            src={LOGO_ASSETS.ecocash}
            alt="EcoCash"
            className={`${imgHeight} w-auto max-w-[52px] object-contain`}
          />
        </span>
      );

    case 'innbucks':
      return (
        <span title="InnBucks" className={baseBox}>
          <img
            src={LOGO_ASSETS.innbucks}
            alt="InnBucks"
            className={`${imgHeight} w-auto max-w-[54px] object-contain`}
          />
        </span>
      );

    case 'omari':
      return (
        <span title="O'mari" className={baseBox}>
          <img
            src={LOGO_ASSETS.omari}
            alt="O'mari"
            className={`${imgHeight} w-auto max-w-[52px] object-contain`}
          />
        </span>
      );

    case 'zimswitch':
      return (
        <span title="ZimSwitch" className={baseBox}>
          <img
            src={LOGO_ASSETS.zimswitch}
            alt="ZimSwitch"
            className={`${size === 'xs' ? 'max-h-[17px]' : size === 'sm' ? 'max-h-[22px]' : 'max-h-[26px]'} w-auto object-contain`}
          />
        </span>
      );

    case 'paynow':
      return (
        <span title="Paynow" className={baseBox}>
          <img
            src={LOGO_ASSETS.paynow}
            alt="Paynow"
            className={`${size === 'xs' ? 'max-h-[11px]' : size === 'sm' ? 'max-h-[14px]' : 'max-h-[16px]'} w-auto object-contain`}
          />
        </span>
      );

    case 'fnb_pay2cell':
    case 'bank_transfer':
      return (
        <span title="FNB Pay2Cell / Instant EFT" className={`${baseBox} gap-1`}>
          <img
            src={LOGO_ASSETS.fnb}
            alt="FNB"
            className={`${size === 'xs' ? 'h-4 w-4' : size === 'sm' ? 'h-5 w-5' : 'h-6 w-6'} object-contain shrink-0`}
          />
          <span
            className={`font-display font-extrabold tracking-tight text-[#008C8F] leading-none ${
              size === 'xs' ? 'text-[9.5px]' : size === 'sm' ? 'text-[11px]' : 'text-xs'
            }`}
          >
            FNB
          </span>
        </span>
      );

    case 'visa_mastercard':
    case 'card':
      return (
        <span title="Visa & Mastercard" className={`${baseBox} gap-1.5`}>
          <img
            src={LOGO_ASSETS.visa}
            alt="Visa"
            className={`${size === 'xs' ? 'h-2.5' : size === 'sm' ? 'h-3' : 'h-3.5'} w-auto object-contain`}
          />
          <img
            src={LOGO_ASSETS.mastercard}
            alt="Mastercard"
            className={`${size === 'xs' ? 'h-3.5' : size === 'sm' ? 'h-4' : 'h-5'} w-auto object-contain`}
          />
        </span>
      );

    default:
      return (
        <span
          title="Local payment"
          className={`${boxDims} inline-flex items-center justify-center shrink-0 bg-slate-100 border border-slate-200 text-[10px] font-mono font-semibold text-slate-700`}
        >
          {rail === 'cash' ? 'CASH' : 'MOMO'}
        </span>
      );
  }
};

// Compact visual strip showing accepted real local payment logos under DiscHub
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
      setSelectedRail(enabledRails[0] ?? ALL_DISCHUB_RAILS[0]);
      setAmount(String(defaultAmount));
      setPayerPhone(tenantPhone);
      setErrors({});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, defaultAmount, tenantPhone]);

  const railMeta = DISCHUB_RAIL_META[selectedRail] ?? DISCHUB_RAIL_META[ALL_DISCHUB_RAILS[0]];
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
        {/* Compact Glossy Obsidian DiscHub Gateway Header */}
        <div className="gloss-obsidian gloss-sheen-ambient rounded-2xl p-3.5 text-white flex items-center justify-between gap-3">
          <div className="relative z-10">
            <DiscHubLogo light />
          </div>
          <div className="relative z-10 text-right">
            <p className="text-[11px] text-stone-300">Merchant ID</p>
            <p className="text-xs font-mono text-amber-200">{merchantId}</p>
          </div>
        </div>

        {/* Local Payment Method Selector Grid */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-slate-700">Select local payment method</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {rails.map((rail) => {
              const meta = DISCHUB_RAIL_META[rail];
              if (!meta) return null;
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
                          background: 'var(--brand-surface-gradient)',
                        }
                      : undefined
                  }
                  className={`flex items-center gap-3 p-2.5 rounded-xl border text-left transition-all duration-150 cursor-pointer min-h-[54px] ${
                    active
                      ? 'shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_4px_12px_-6px_rgba(15,23,42,0.18)]'
                      : 'bg-gradient-to-b from-white to-slate-50/70 border-slate-200 hover:border-slate-300 hover:shadow-xs'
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
                    className={`h-5 w-5 rounded-full flex items-center justify-center shrink-0 border transition-colors ${
                      active
                        ? 'text-white border-transparent shadow-xs'
                        : 'border-slate-300 bg-white'
                    }`}
                    style={active ? { background: 'var(--brand-gradient)' } : undefined}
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
