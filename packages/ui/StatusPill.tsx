// packages/ui/StatusPill.tsx
// Implements the exact Lolwapa status pill color maps:
// rent: due=gray, partial=amber, overdue=red, paid=green, waived=slate
// ticket: new=blue, triaged=indigo, assigned=amber, in_progress=amber, resolved=green, closed=slate, reopened=red

import React from 'react';
import {
  RENT_STATUS_COLOR_MAP,
  RENT_STATUS_LABELS,
  TICKET_STATUS_COLOR_MAP,
  TICKET_STATUS_LABELS,
  UNIT_STATUS_LABELS,
  URGENCY_LABELS,
  type RentInvoiceStatus,
  type TenantStatus,
  type TicketStatus,
  type TicketUrgency,
  type UnitStatus,
} from '../core/schemas/lolwapa';

type Tone = 'gray' | 'amber' | 'red' | 'green' | 'slate' | 'blue' | 'indigo';

const TONE_CLASSES: Record<Tone, string> = {
  gray: 'bg-gray-100 text-gray-800 border-gray-200',
  amber: 'bg-amber-50 text-amber-800 border-amber-200',
  red: 'bg-red-50 text-red-800 border-red-200',
  green: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  slate: 'bg-slate-100 text-slate-700 border-slate-200',
  blue: 'bg-blue-50 text-blue-800 border-blue-200',
  indigo: 'bg-indigo-50 text-indigo-800 border-indigo-200',
};

const BasePill: React.FC<{ tone: Tone; children: React.ReactNode; className?: string }> = ({
  tone,
  children,
  className = '',
}) => (
  <span
    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border whitespace-nowrap shrink-0 ${TONE_CLASSES[tone]} ${className}`}
  >
    {children}
  </span>
);

export const RentStatusPill: React.FC<{ status: RentInvoiceStatus }> = ({ status }) => (
  <BasePill tone={RENT_STATUS_COLOR_MAP[status]}>{RENT_STATUS_LABELS[status]}</BasePill>
);

export const TicketStatusPill: React.FC<{ status: TicketStatus }> = ({ status }) => (
  <BasePill tone={TICKET_STATUS_COLOR_MAP[status]}>{TICKET_STATUS_LABELS[status]}</BasePill>
);

export const UrgencyChip: React.FC<{ urgency: TicketUrgency; count?: number }> = ({
  urgency,
  count,
}) => {
  const toneMap: Record<TicketUrgency, Tone> = {
    emergency: 'red',
    high: 'amber',
    medium: 'indigo',
    low: 'slate',
  };
  return (
    <BasePill tone={toneMap[urgency]}>
      {URGENCY_LABELS[urgency]}
      {typeof count === 'number' ? ` · ${count}` : ''}
    </BasePill>
  );
};

export const UnitStatusPill: React.FC<{ status: UnitStatus }> = ({ status }) => {
  const toneMap: Record<UnitStatus, Tone> = {
    occupied: 'green',
    vacant: 'gray',
    maintenance: 'amber',
  };
  return <BasePill tone={toneMap[status]}>{UNIT_STATUS_LABELS[status]}</BasePill>;
};

export const TenantStatusPill: React.FC<{ status: TenantStatus }> = ({ status }) => {
  const toneMap: Record<TenantStatus, Tone> = {
    active: 'green',
    notice: 'amber',
    past: 'slate',
  };
  const labels: Record<TenantStatus, string> = {
    active: 'Active',
    notice: 'On notice',
    past: 'Past',
  };
  return <BasePill tone={toneMap[status]}>{labels[status]}</BasePill>;
};
