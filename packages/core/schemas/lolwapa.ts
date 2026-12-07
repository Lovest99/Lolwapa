// packages/core/schemas/lolwapa.ts
// Canonical domain schemas, multi-tenant Super Admin types, DiscHub local payment rails,
// status maps, formatters, and inline validation helpers for Lolwapa.

export type CurrencyCode = 'BWP' | 'USD' | 'ZAR' | 'ZWG';

export type UnitStatus = 'occupied' | 'vacant' | 'maintenance';

export type RentInvoiceStatus = 'due' | 'partial' | 'overdue' | 'paid' | 'waived';

export type TicketStatus =
  | 'new'
  | 'triaged'
  | 'assigned'
  | 'in_progress'
  | 'resolved'
  | 'closed'
  | 'reopened';

export type TicketUrgency = 'low' | 'medium' | 'high' | 'emergency';

export type TicketCategory =
  | 'plumbing'
  | 'electrical'
  | 'roofing'
  | 'hvac'
  | 'security'
  | 'appliances'
  | 'general';

export type DiscHubLocalRail =
  | 'orange_money'
  | 'myzaka'
  | 'smega'
  | 'ecocash'
  | 'innbucks'
  | 'omari'
  | 'zimswitch'
  | 'paynow'
  | 'fnb_pay2cell'
  | 'visa_mastercard';

export type PaymentMethod =
  | DiscHubLocalRail
  | 'bank_transfer'
  | 'mobile_money'
  | 'cash'
  | 'card';

export type TeamRole = 'owner' | 'manager' | 'accountant' | 'maintenance_coordinator';

export type TenantStatus = 'active' | 'notice' | 'past';

export type SubscriptionPlan = 'starter' | 'growth' | 'enterprise';

export type OrgStatus = 'active' | 'trial' | 'suspended';

export interface Organization {
  id: string;
  name: string;
  slug: string;
  customDomain?: string;
  timezone: string;
  currency: CurrencyCode;
  brandColor: string;
  logoUrl?: string;
  plan: SubscriptionPlan;
  status: OrgStatus;
  unitQuota: number;
  adminEmail: string;
  dischubMerchantId: string;
  enabledPaymentRails: DiscHubLocalRail[];
  createdAt: string;
}

export interface TenantOrganizationSummary extends Organization {
  propertiesCount: number;
  unitsUsed: number;
  activeTenantsCount: number;
  monthlyGmv: number;
  openTicketsCount: number;
}

export interface PlatformAuditEvent {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  targetOrgName: string;
  category: 'provisioning' | 'billing' | 'gateway' | 'security';
}

export interface SuperAdminOverview {
  activeOrgId: string;
  totalOrgs: number;
  activeOrgs: number;
  totalUnits: number;
  totalProperties: number;
  monthlyPlatformGmv: number;
  platformFeeRate: number;
  organizations: TenantOrganizationSummary[];
  auditLog: PlatformAuditEvent[];
}

export interface Property {
  id: string;
  name: string;
  address: string;
  ownerName: string;
  ownerEmail: string;
  imageUrl?: string;
  createdAt: string;
}

export interface Unit {
  id: string;
  propertyId: string;
  label: string;
  bedrooms: number;
  monthlyRent: number;
  status: UnitStatus;
  currentTenantId?: string;
}

export interface Lease {
  id: string;
  unitId: string;
  propertyId: string;
  tenantId: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  monthlyRent: number;
  depositAmount: number;
  status: 'active' | 'ended' | 'upcoming';
}

export interface Tenant {
  id: string;
  fullName: string;
  phone: string;
  email: string;
  propertyId: string;
  unitId: string;
  leaseStart: string;
  leaseEnd: string;
  monthlyRent: number;
  status: TenantStatus;
  portalToken: string;
  autoRemindWhatsapp?: boolean;
}

export interface Payment {
  id: string;
  invoiceId: string;
  tenantId: string;
  amount: number;
  method: PaymentMethod;
  reference: string;
  paidAt: string;
  proofUrl?: string;
  receiptNumber: string;
  gateway?: 'dischub' | 'manual';
}

export interface RentInvoice {
  id: string;
  month: string; // YYYY-MM
  propertyId: string;
  unitId: string;
  tenantId: string;
  amountDue: number;
  amountPaid: number;
  status: RentInvoiceStatus;
  dueDate: string; // YYYY-MM-DD
  waivedReason?: string;
  lastReminderSentAt?: string;
  payments: Payment[];
}

export interface TicketEvent {
  id: string;
  ticketId: string;
  actorName: string;
  actorRole: 'manager' | 'tenant' | 'vendor' | 'system';
  type:
    | 'created'
    | 'status_changed'
    | 'vendor_assigned'
    | 'note'
    | 'vendor_accepted'
    | 'vendor_declined'
    | 'cost_logged';
  message: string;
  createdAt: string;
}

export interface Ticket {
  id: string;
  code: string;
  propertyId: string;
  unitId: string;
  tenantId?: string;
  vendorId?: string;
  category: TicketCategory;
  title: string;
  description: string;
  urgency: TicketUrgency;
  status: TicketStatus;
  photos: string[];
  slaDueAt: string;
  createdAt: string;
  resolvedAt?: string;
  costAmount?: number;
  events: TicketEvent[];
}

export interface Vendor {
  id: string;
  name: string;
  company: string;
  trade: TicketCategory;
  phone: string;
  email: string;
  portalToken: string;
}

export interface OwnerStatement {
  id: string;
  month: string; // YYYY-MM
  propertyId: string;
  propertyName: string;
  ownerName: string;
  collected: number;
  outstanding: number;
  maintenanceSpend: number;
  managementFee: number;
  netPayable: number;
  generatedAt: string;
  unitCount: number;
}

export interface ReminderRule {
  id: string;
  timing: 'before_due' | 'on_due' | 'after_due' | 'weekly_overdue';
  daysOffset: number;
  channel: 'whatsapp' | 'sms' | 'email';
  enabled: boolean;
  template: string;
}

export interface SlaConfig {
  urgency: TicketUrgency;
  responseHours: number;
  resolutionHours: number;
}

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: TeamRole;
  status: 'active' | 'invited';
  invitedAt: string;
}

export interface PropertyNotice {
  id: string;
  propertyId: string;
  title: string;
  body: string;
  category: 'water_power' | 'security' | 'community' | 'billing';
  publishedAt: string;
  authorName: string;
}

export interface TenantMessage {
  id: string;
  tenantId: string;
  senderName: string;
  senderRole: 'tenant' | 'manager';
  body: string;
  createdAt: string;
}

export interface OrgSettings {
  org: Organization;
  reminders: ReminderRule[];
  slas: SlaConfig[];
  team: TeamMember[];
}

export interface AgeingBucket {
  label: '0–7 days' | '8–30 days' | '31+ days';
  key: '0_7' | '8_30' | '31_plus';
  count: number;
  total: number;
}

export interface DashboardSummary {
  occupancyRate: number;
  occupiedUnits: number;
  totalUnits: number;
  collectedThisMonth: number;
  dueThisMonth: number;
  openTicketsByUrgency: Record<TicketUrgency, number>;
  totalOpenTickets: number;
  cashCollectedLast7d: number;
  cashCollected7dDaily: { day: string; amount: number }[];
  ageing: AgeingBucket[];
  slaBreachedTickets: Ticket[];
  overdueInvoicesOver7d: RentInvoice[];
  hasProperties: boolean;
}

export interface CsvImportRow {
  rowNumber: number;
  fullName: string;
  phone: string;
  email: string;
  propertyName: string;
  unitLabel: string;
  leaseStart: string;
  leaseEnd: string;
  monthlyRent: number;
  conflict?: {
    type: 'duplicate_phone' | 'unit_occupied' | 'unknown_property';
    message: string;
    existingTenantName?: string;
  };
  resolution: 'import' | 'overwrite' | 'skip';
}

export interface TenantPortalPayload {
  org: Organization;
  tenant: Tenant;
  property: Property;
  unit: Unit;
  lease?: Lease;
  managerContact: {
    name: string;
    email: string;
    phone: string;
    emergencyPhone: string;
  };
  amountDueNow: number;
  nextDueDate: string;
  nextDueAmount: number;
  invoices: RentInvoice[];
  receipts: {
    id: string;
    receiptNumber: string;
    month: string;
    amount: number;
    paidAt: string;
    method: PaymentMethod;
    reference: string;
    presignedUrl: string;
    expiresAt: string;
  }[];
  tickets: Ticket[];
  notices: PropertyNotice[];
  messages: TenantMessage[];
}

export interface VendorPortalPayload {
  org: Organization;
  vendor: Vendor;
  tickets: (Ticket & {
    propertyName: string;
    propertyAddress: string;
    unitLabel: string;
    tenantName?: string;
    tenantPhone?: string;
  })[];
}

export interface PaynowInitiateResponse {
  reference: string;
  pollUrl: string;
  redirectUrl: string;
  amount: number;
  currency: CurrencyCode;
  expiresAt: string;
  gateway: 'dischub';
  paymentRail: DiscHubLocalRail;
  payerAccount?: string;
}

export interface PaynowStatusResponse {
  reference: string;
  status: 'pending' | 'paid' | 'failed' | 'cancelled';
  amount: number;
  paidAt?: string;
  receiptNumber?: string;
  failureReason?: string;
  gateway?: 'dischub';
  paymentRail?: DiscHubLocalRail;
}

// Explicit color maps required by specification
export const RENT_STATUS_COLOR_MAP: Record<
  RentInvoiceStatus,
  'gray' | 'amber' | 'red' | 'green' | 'slate'
> = {
  due: 'gray',
  partial: 'amber',
  overdue: 'red',
  paid: 'green',
  waived: 'slate',
};

export const RENT_STATUS_LABELS: Record<RentInvoiceStatus, string> = {
  due: 'Due',
  partial: 'Partial',
  overdue: 'Overdue',
  paid: 'Paid',
  waived: 'Waived',
};

export const TICKET_STATUS_COLOR_MAP: Record<
  TicketStatus,
  'blue' | 'indigo' | 'amber' | 'green' | 'slate' | 'red'
> = {
  new: 'blue',
  triaged: 'indigo',
  assigned: 'amber',
  in_progress: 'amber',
  resolved: 'green',
  closed: 'slate',
  reopened: 'red',
};

export const TICKET_STATUS_LABELS: Record<TicketStatus, string> = {
  new: 'New',
  triaged: 'Triaged',
  assigned: 'Assigned',
  in_progress: 'In progress',
  resolved: 'Resolved',
  closed: 'Closed',
  reopened: 'Reopened',
};

export const KANBAN_COLUMNS: TicketStatus[] = [
  'new',
  'triaged',
  'assigned',
  'in_progress',
  'resolved',
  'closed',
];

export const URGENCY_LABELS: Record<TicketUrgency, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  emergency: 'Emergency',
};

export const CATEGORY_LABELS: Record<TicketCategory, string> = {
  plumbing: 'Plumbing',
  electrical: 'Electrical',
  roofing: 'Roofing',
  hvac: 'HVAC',
  security: 'Security',
  appliances: 'Appliances',
  general: 'General',
};

export const UNIT_STATUS_LABELS: Record<UnitStatus, string> = {
  occupied: 'Occupied',
  vacant: 'Vacant',
  maintenance: 'Maintenance',
};

export const ALL_DISCHUB_RAILS: DiscHubLocalRail[] = [
  'orange_money',
  'myzaka',
  'smega',
  'ecocash',
  'innbucks',
  'omari',
  'zimswitch',
  'paynow',
  'fnb_pay2cell',
  'visa_mastercard',
];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  orange_money: 'Orange Money',
  myzaka: 'MyZaka (Mascom)',
  smega: 'Smega (BTC)',
  ecocash: 'EcoCash',
  innbucks: 'InnBucks',
  omari: "O'mari",
  zimswitch: 'ZimSwitch',
  paynow: 'Paynow Instant',
  fnb_pay2cell: 'FNB Pay2Cell / EFT',
  visa_mastercard: 'Visa / Mastercard',
  bank_transfer: 'Bank transfer',
  mobile_money: 'Mobile money',
  cash: 'Cash',
  card: 'Card',
};

export const DISCHUB_RAIL_META: Record<
  DiscHubLocalRail,
  {
    name: string;
    shortName: string;
    subtitle: string;
    settlement: string;
    requiresPhone: boolean;
    phonePlaceholder: string;
    accentHex: string;
  }
> = {
  orange_money: {
    name: 'Orange Money',
    shortName: 'Orange Money',
    subtitle: 'Instant USSD push · Botswana',
    settlement: 'Instant',
    requiresPhone: true,
    phonePlaceholder: '+267 72 000 000',
    accentHex: '#FF7900',
  },
  myzaka: {
    name: 'MyZaka',
    shortName: 'MyZaka',
    subtitle: 'Mascom mobile wallet push',
    settlement: 'Instant',
    requiresPhone: true,
    phonePlaceholder: '+267 71 000 000',
    accentHex: '#FFD200',
  },
  smega: {
    name: 'Smega',
    shortName: 'Smega',
    subtitle: 'BTC mobile money wallet',
    settlement: 'Instant',
    requiresPhone: true,
    phonePlaceholder: '+267 73 000 000',
    accentHex: '#009A44',
  },
  ecocash: {
    name: 'EcoCash',
    shortName: 'EcoCash',
    subtitle: 'Mobile money prompt · USD/ZWG',
    settlement: 'Instant',
    requiresPhone: true,
    phonePlaceholder: '+263 77 000 0000',
    accentHex: '#0057A8',
  },
  innbucks: {
    name: 'InnBucks',
    shortName: 'InnBucks',
    subtitle: 'Instant USD wallet authorization',
    settlement: 'Instant',
    requiresPhone: true,
    phonePlaceholder: '+263 78 000 0000',
    accentHex: '#F97316',
  },
  omari: {
    name: "O'mari",
    shortName: "O'mari",
    subtitle: 'Old Mutual mobile wallet rail',
    settlement: 'Instant',
    requiresPhone: true,
    phonePlaceholder: '+263 71 000 0000',
    accentHex: '#009677',
  },
  zimswitch: {
    name: 'ZimSwitch',
    shortName: 'ZimSwitch',
    subtitle: 'ZIPIT & local bank debit rail',
    settlement: 'Instant',
    requiresPhone: false,
    phonePlaceholder: '',
    accentHex: '#0F172A',
  },
  paynow: {
    name: 'Paynow',
    shortName: 'Paynow',
    subtitle: 'Instant local checkout switch',
    settlement: 'Instant',
    requiresPhone: false,
    phonePlaceholder: '',
    accentHex: '#175FF8',
  },
  fnb_pay2cell: {
    name: 'FNB Pay2Cell / EFT',
    shortName: 'FNB EFT',
    subtitle: 'Direct instant bank rail',
    settlement: 'Same day',
    requiresPhone: false,
    phonePlaceholder: '',
    accentHex: '#00A9AC',
  },
  visa_mastercard: {
    name: 'Visa / Mastercard',
    shortName: 'Card',
    subtitle: '3D Secure debit & credit',
    settlement: 'Instant',
    requiresPhone: false,
    phonePlaceholder: '',
    accentHex: '#1434CB',
  },
};

export const PLAN_LABELS: Record<SubscriptionPlan, string> = {
  starter: 'Starter',
  growth: 'Growth',
  enterprise: 'Enterprise',
};

export function formatCurrency(amount: number, currency: CurrencyCode = 'BWP'): string {
  const symbolMap: Record<CurrencyCode, string> = {
    BWP: 'P',
    USD: '$',
    ZAR: 'R',
    ZWG: 'ZiG ',
  };
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(amount));
  const prefix = amount < 0 ? '-' : '';
  return `${prefix}${symbolMap[currency]}${formatted}`;
}

export function formatShortDate(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatDateTime(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatMonthLabel(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m) return ym;
  return new Date(y, m - 1, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
}

export function getSlaInfo(
  slaDueAt: string,
  status: TicketStatus
): {
  breached: boolean;
  label: string;
  hoursRemaining: number;
} {
  if (status === 'resolved' || status === 'closed') {
    return { breached: false, label: 'SLA met', hoursRemaining: 999 };
  }
  const now = Date.now();
  const due = new Date(slaDueAt).getTime();
  const diffMs = due - now;
  const hours = Math.round(diffMs / (1000 * 60 * 60));
  if (diffMs < 0) {
    const overH = Math.max(1, Math.abs(hours));
    if (overH >= 24) {
      return {
        breached: true,
        label: `Breached ${Math.floor(overH / 24)}d ${overH % 24}h ago`,
        hoursRemaining: hours,
      };
    }
    return { breached: true, label: `Breached ${overH}h ago`, hoursRemaining: hours };
  }
  if (hours >= 24) {
    return {
      breached: false,
      label: `${Math.floor(hours / 24)}d ${hours % 24}h left`,
      hoursRemaining: hours,
    };
  }
  return { breached: false, label: `${Math.max(1, hours)}h left`, hoursRemaining: hours };
}

export function getDaysOverdue(dueDate: string): number {
  const due = new Date(`${dueDate}T00:00:00`).getTime();
  const now = Date.now();
  const diff = Math.floor((now - due) / (1000 * 60 * 60 * 24));
  return Math.max(0, diff);
}

// Inline validation helpers — always explain what to do next
export const validators = {
  required(value: string, fieldLabel: string): string | null {
    if (!value || !value.trim()) {
      return `Enter ${fieldLabel.toLowerCase()} to continue.`;
    }
    return null;
  },
  email(value: string): string | null {
    if (!value || !value.trim()) return 'Enter an email address (e.g. name@example.com).';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())) {
      return 'Use a valid email format such as thabo@example.com.';
    }
    return null;
  },
  phone(value: string): string | null {
    if (!value || !value.trim()) {
      return 'Enter a phone number including country code (e.g. +267 71 234 567).';
    }
    const digits = value.replace(/\D/g, '');
    if (digits.length < 7) {
      return 'Enter at least 7 digits so rent links and mobile money prompts can be delivered.';
    }
    return null;
  },
  positiveNumber(value: string | number, fieldLabel: string): string | null {
    const num = typeof value === 'number' ? value : Number(value);
    if (Number.isNaN(num) || num <= 0) {
      return `Enter a ${fieldLabel.toLowerCase()} greater than 0.`;
    }
    return null;
  },
  hexColor(value: string): string | null {
    if (!/^#[0-9A-Fa-f]{6}$/.test(value.trim())) {
      return 'Enter a 6-digit hex color code such as #0F766E.';
    }
    return null;
  },
  slug(value: string): string | null {
    if (!value || !value.trim()) return 'Enter a workspace subdomain slug (e.g. okavango-living).';
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value.trim())) {
      return 'Use lowercase letters, numbers, and hyphens only (e.g. kalahari-estates).';
    }
    return null;
  },
  dateRange(start: string, end: string): string | null {
    if (!start) return 'Select a lease start date.';
    if (!end) return 'Select a lease end date.';
    if (new Date(end) <= new Date(start)) {
      return 'Choose an end date after the lease start date.';
    }
    return null;
  },
};
