// packages/core/api-client/lolwapa.ts
// Typed API client for Lolwapa Dashboard, Tenant Portal, and Vendor Portal.
// Includes a deterministic local state adapter with realistic latency, optimistic rollback
// support, Paynow payment polling, and real CSV / PDF blob generation.

import {
  type AgeingBucket,
  type CsvImportRow,
  type DashboardSummary,
  type Lease,
  type Organization,
  type OrgSettings,
  type OwnerStatement,
  type Payment,
  type PaymentMethod,
  type PaynowInitiateResponse,
  type PaynowStatusResponse,
  type Property,
  type ReminderRule,
  type RentInvoice,
  type RentInvoiceStatus,
  type SlaConfig,
  type TeamMember,
  type TeamRole,
  type Tenant,
  type TenantPortalPayload,
  type Ticket,
  type TicketCategory,
  type TicketStatus,
  type TicketUrgency,
  type Unit,
  type UnitStatus,
  type Vendor,
  type VendorPortalPayload,
  formatCurrency,
  formatMonthLabel,
  formatShortDate,
  getDaysOverdue,
  getSlaInfo,
} from '../schemas/lolwapa';

export interface LolwapaState {
  settings: OrgSettings;
  properties: Property[];
  units: Unit[];
  leases: Lease[];
  tenants: Tenant[];
  invoices: RentInvoice[];
  tickets: Ticket[];
  vendors: Vendor[];
  statements: OwnerStatement[];
}

export interface QaConfig {
  simulateError: boolean;
  emptyMode: boolean;
}

const STORAGE_KEY = 'lolwapa_store_v1';

const IMG_KGALE = '/src/assets/images/property_kgale_view_1796222383408.jpg';
const IMG_PHAKALANE = '/src/assets/images/property_phakalane_gardens_1796222384966.jpg';
const IMG_PLUMBING = '/src/assets/images/ticket_plumbing_leak_1796222385043.jpg';
const IMG_ELECTRICAL = '/src/assets/images/ticket_electrical_panel_1796222386009.jpg';
const IMG_CEILING = '/src/assets/images/ticket_ceiling_stain_1796222385781.jpg';

export function getCurrentMonthKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function daysAgoIso(days: number): string {
  const d = new Date(Date.now() - days * 86400000);
  return d.toISOString();
}

function daysAgoDate(days: number): string {
  return daysAgoIso(days).slice(0, 10);
}

function hoursFromNowIso(hours: number): string {
  return new Date(Date.now() + hours * 3600000).toISOString();
}

function getOffsetMonthKey(offsetMonths: number): string {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth() + offsetMonths, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function createInitialSeed(): LolwapaState {
  const currentMonth = getCurrentMonthKey();
  const prevMonth = getOffsetMonthKey(-1);
  const twoMonthsAgo = getOffsetMonthKey(-2);

  const settings: OrgSettings = {
    org: {
      id: 'org_lolwapa_01',
      name: 'Kalahari Estates',
      timezone: 'Africa/Gaborone',
      currency: 'BWP',
      brandColor: '#0F766E',
      logoUrl: '',
    },
    reminders: [
      {
        id: 'rem_1',
        timing: 'before_due',
        daysOffset: 3,
        channel: 'whatsapp',
        enabled: true,
        template: 'Hi {{tenant_name}}, your rent of {{amount}} for {{unit}} is due on {{due_date}}. Pay online: {{pay_link}}',
      },
      {
        id: 'rem_2',
        timing: 'on_due',
        daysOffset: 0,
        channel: 'whatsapp',
        enabled: true,
        template: 'Reminder: Rent of {{amount}} for {{unit}} is due today. Pay securely via Paynow: {{pay_link}}',
      },
      {
        id: 'rem_3',
        timing: 'after_due',
        daysOffset: 3,
        channel: 'sms',
        enabled: true,
        template: 'Your rent for {{unit}} is 3 days past due ({{amount}}). Please settle or upload proof: {{pay_link}}',
      },
      {
        id: 'rem_4',
        timing: 'weekly_overdue',
        daysOffset: 7,
        channel: 'email',
        enabled: true,
        template: 'Weekly overdue statement: Balance of {{amount}} remains unpaid for {{unit}}.',
      },
    ],
    slas: [
      { urgency: 'emergency', responseHours: 2, resolutionHours: 6 },
      { urgency: 'high', responseHours: 4, resolutionHours: 24 },
      { urgency: 'medium', responseHours: 12, resolutionHours: 72 },
      { urgency: 'low', responseHours: 24, resolutionHours: 168 },
    ],
    team: [
      {
        id: 'tm_1',
        name: 'Tshepo Mokoena',
        email: 'tshepo@kalahariestates.co.bw',
        role: 'owner',
        status: 'active',
        invitedAt: daysAgoIso(180),
      },
      {
        id: 'tm_2',
        name: 'Lesego Modise',
        email: 'lesego@kalahariestates.co.bw',
        role: 'manager',
        status: 'active',
        invitedAt: daysAgoIso(110),
      },
      {
        id: 'tm_3',
        name: 'Kabo Sechele',
        email: 'kabo@kalahariestates.co.bw',
        role: 'accountant',
        status: 'active',
        invitedAt: daysAgoIso(65),
      },
      {
        id: 'tm_4',
        name: 'Amantle Phiri',
        email: 'amantle@kalahariestates.co.bw',
        role: 'maintenance_coordinator',
        status: 'invited',
        invitedAt: daysAgoIso(2),
      },
    ],
  };

  const properties: Property[] = [
    {
      id: 'prop_kgale',
      name: 'Kgale View Courtyard',
      address: 'Plot 54218, Kgale View, Gaborone',
      ownerName: 'Mpho & Sons Holdings',
      ownerEmail: 'accounts@mphoholdings.co.bw',
      imageUrl: IMG_KGALE,
      createdAt: daysAgoIso(320),
    },
    {
      id: 'prop_phakalane',
      name: 'Phakalane Gardens',
      address: 'Plot 71904, Phase 2, Phakalane',
      ownerName: 'Naledi Property Trust',
      ownerEmail: 'trustees@naleditrust.co.bw',
      imageUrl: IMG_PHAKALANE,
      createdAt: daysAgoIso(240),
    },
    {
      id: 'prop_ext9',
      name: 'Extension 9 Terraces',
      address: '14 Independence Ave, Extension 9, Gaborone',
      ownerName: 'Bontle Kgosi',
      ownerEmail: 'bontle.kgosi@gmail.com',
      createdAt: daysAgoIso(145),
    },
  ];

  const units: Unit[] = [
    // Kgale View Courtyard (6 units: 5 occupied, 1 vacant)
    { id: 'u_kv_1a', propertyId: 'prop_kgale', label: 'Unit 1A', bedrooms: 2, monthlyRent: 7500, status: 'occupied', currentTenantId: 'ten_thabo' },
    { id: 'u_kv_1b', propertyId: 'prop_kgale', label: 'Unit 1B', bedrooms: 2, monthlyRent: 7500, status: 'occupied', currentTenantId: 'ten_neo' },
    { id: 'u_kv_2a', propertyId: 'prop_kgale', label: 'Unit 2A', bedrooms: 3, monthlyRent: 9200, status: 'occupied', currentTenantId: 'ten_lorato' },
    { id: 'u_kv_2b', propertyId: 'prop_kgale', label: 'Unit 2B', bedrooms: 1, monthlyRent: 5800, status: 'vacant' },
    { id: 'u_kv_3a', propertyId: 'prop_kgale', label: 'Unit 3A', bedrooms: 2, monthlyRent: 7800, status: 'occupied', currentTenantId: 'ten_dintle' },
    { id: 'u_kv_3b', propertyId: 'prop_kgale', label: 'Unit 3B', bedrooms: 2, monthlyRent: 7800, status: 'maintenance' },
    // Phakalane Gardens (4 townhouses: 3 occupied, 1 vacant)
    { id: 'u_pg_101', propertyId: 'prop_phakalane', label: 'Townhouse 101', bedrooms: 3, monthlyRent: 11500, status: 'occupied', currentTenantId: 'ten_tumelo' },
    { id: 'u_pg_102', propertyId: 'prop_phakalane', label: 'Townhouse 102', bedrooms: 3, monthlyRent: 11500, status: 'occupied', currentTenantId: 'ten_boitumelo' },
    { id: 'u_pg_103', propertyId: 'prop_phakalane', label: 'Townhouse 103', bedrooms: 4, monthlyRent: 14000, status: 'occupied', currentTenantId: 'ten_onkokame' },
    { id: 'u_pg_104', propertyId: 'prop_phakalane', label: 'Townhouse 104', bedrooms: 3, monthlyRent: 11500, status: 'vacant' },
    // Extension 9 Terraces (2 units: 2 occupied)
    { id: 'u_e9_g1', propertyId: 'prop_ext9', label: 'Garden Suite G1', bedrooms: 2, monthlyRent: 8400, status: 'occupied', currentTenantId: 'ten_refilwe' },
    { id: 'u_e9_g2', propertyId: 'prop_ext9', label: 'Garden Suite G2', bedrooms: 2, monthlyRent: 8400, status: 'occupied', currentTenantId: 'ten_pako' },
  ];

  const tenants: Tenant[] = [
    {
      id: 'ten_thabo',
      fullName: 'Thabo Molefe',
      phone: '+267 71 442 890',
      email: 'thabo.molefe@botsnet.bw',
      propertyId: 'prop_kgale',
      unitId: 'u_kv_1a',
      leaseStart: '2026-01-01',
      leaseEnd: '2026-12-31',
      monthlyRent: 7500,
      status: 'active',
      portalToken: 'tok_thabo_1a',
    },
    {
      id: 'ten_neo',
      fullName: 'Neo Kgathi',
      phone: '+267 72 881 304',
      email: 'neo.kgathi@gmail.com',
      propertyId: 'prop_kgale',
      unitId: 'u_kv_1b',
      leaseStart: '2026-03-01',
      leaseEnd: '2027-02-28',
      monthlyRent: 7500,
      status: 'active',
      portalToken: 'tok_neo_1b',
    },
    {
      id: 'ten_lorato',
      fullName: 'Lorato Ndlovu',
      phone: '+267 74 219 551',
      email: 'lorato.ndlovu@workmail.co.bw',
      propertyId: 'prop_kgale',
      unitId: 'u_kv_2a',
      leaseStart: '2025-11-01',
      leaseEnd: '2026-10-31',
      monthlyRent: 9200,
      status: 'notice',
      portalToken: 'tok_lorato_2a',
    },
    {
      id: 'ten_dintle',
      fullName: 'Dintle Moeng',
      phone: '+267 71 903 118',
      email: 'dintle.moeng@gmail.com',
      propertyId: 'prop_kgale',
      unitId: 'u_kv_3a',
      leaseStart: '2026-02-01',
      leaseEnd: '2027-01-31',
      monthlyRent: 7800,
      status: 'active',
      portalToken: 'tok_dintle_3a',
    },
    {
      id: 'ten_tumelo',
      fullName: 'Tumelo Sebego',
      phone: '+267 75 612 009',
      email: 'tumelo.sebego@debswana.bw',
      propertyId: 'prop_phakalane',
      unitId: 'u_pg_101',
      leaseStart: '2026-01-15',
      leaseEnd: '2027-01-14',
      monthlyRent: 11500,
      status: 'active',
      portalToken: 'tok_tumelo_101',
    },
    {
      id: 'ten_boitumelo',
      fullName: 'Boitumelo Ratlou',
      phone: '+267 71 334 776',
      email: 'boitumelo.r@gmail.com',
      propertyId: 'prop_phakalane',
      unitId: 'u_pg_102',
      leaseStart: '2026-04-01',
      leaseEnd: '2027-03-31',
      monthlyRent: 11500,
      status: 'active',
      portalToken: 'tok_boitumelo_102',
    },
    {
      id: 'ten_onkokame',
      fullName: 'Onkokame Masire',
      phone: '+267 76 502 441',
      email: 'onkokame@masirearch.co.bw',
      propertyId: 'prop_phakalane',
      unitId: 'u_pg_103',
      leaseStart: '2025-09-01',
      leaseEnd: '2027-08-31',
      monthlyRent: 14000,
      status: 'active',
      portalToken: 'tok_onkokame_103',
    },
    {
      id: 'ten_refilwe',
      fullName: 'Refilwe Gaobakwe',
      phone: '+267 72 410 982',
      email: 'refilwe.g@gmail.com',
      propertyId: 'prop_ext9',
      unitId: 'u_e9_g1',
      leaseStart: '2026-05-01',
      leaseEnd: '2027-04-30',
      monthlyRent: 8400,
      status: 'active',
      portalToken: 'tok_refilwe_g1',
    },
    {
      id: 'ten_pako',
      fullName: 'Pako Morapedi',
      phone: '+267 73 118 640',
      email: 'pako.morapedi@biust.ac.bw',
      propertyId: 'prop_ext9',
      unitId: 'u_e9_g2',
      leaseStart: '2026-01-01',
      leaseEnd: '2026-12-31',
      monthlyRent: 8400,
      status: 'active',
      portalToken: 'tok_pako_g2',
    },
  ];

  const leases: Lease[] = tenants.map((t, idx) => ({
    id: `lease_${idx + 1}`,
    unitId: t.unitId,
    propertyId: t.propertyId,
    tenantId: t.id,
    startDate: t.leaseStart,
    endDate: t.leaseEnd,
    monthlyRent: t.monthlyRent,
    depositAmount: t.monthlyRent,
    status: 'active',
  }));

  const invoices: RentInvoice[] = [
    // Current month invoices
    {
      id: 'inv_cur_1',
      month: currentMonth,
      propertyId: 'prop_kgale',
      unitId: 'u_kv_1a',
      tenantId: 'ten_thabo',
      amountDue: 7500,
      amountPaid: 3500,
      status: 'partial',
      dueDate: daysAgoDate(4),
      payments: [
        {
          id: 'pay_cur_1',
          invoiceId: 'inv_cur_1',
          tenantId: 'ten_thabo',
          amount: 3500,
          method: 'paynow',
          reference: 'PNW-884120',
          paidAt: daysAgoIso(3),
          receiptNumber: 'RCP-2026-1201',
        },
      ],
    },
    {
      id: 'inv_cur_2',
      month: currentMonth,
      propertyId: 'prop_kgale',
      unitId: 'u_kv_1b',
      tenantId: 'ten_neo',
      amountDue: 7500,
      amountPaid: 7500,
      status: 'paid',
      dueDate: daysAgoDate(1),
      payments: [
        {
          id: 'pay_cur_2',
          invoiceId: 'inv_cur_2',
          tenantId: 'ten_neo',
          amount: 7500,
          method: 'paynow',
          reference: 'PNW-884209',
          paidAt: daysAgoIso(2),
          receiptNumber: 'RCP-2026-1202',
        },
      ],
    },
    {
      id: 'inv_cur_3',
      month: currentMonth,
      propertyId: 'prop_kgale',
      unitId: 'u_kv_2a',
      tenantId: 'ten_lorato',
      amountDue: 9200,
      amountPaid: 0,
      status: 'overdue',
      dueDate: daysAgoDate(14),
      lastReminderSentAt: daysAgoIso(2),
      payments: [],
    },
    {
      id: 'inv_cur_4',
      month: currentMonth,
      propertyId: 'prop_kgale',
      unitId: 'u_kv_3a',
      tenantId: 'ten_dintle',
      amountDue: 7800,
      amountPaid: 0,
      status: 'due',
      dueDate: daysAgoDate(-3),
      payments: [],
    },
    {
      id: 'inv_cur_5',
      month: currentMonth,
      propertyId: 'prop_phakalane',
      unitId: 'u_pg_101',
      tenantId: 'ten_tumelo',
      amountDue: 11500,
      amountPaid: 11500,
      status: 'paid',
      dueDate: daysAgoDate(1),
      payments: [
        {
          id: 'pay_cur_5',
          invoiceId: 'inv_cur_5',
          tenantId: 'ten_tumelo',
          amount: 11500,
          method: 'bank_transfer',
          reference: 'FNB-992841',
          paidAt: daysAgoIso(1),
          receiptNumber: 'RCP-2026-1203',
        },
      ],
    },
    {
      id: 'inv_cur_6',
      month: currentMonth,
      propertyId: 'prop_phakalane',
      unitId: 'u_pg_102',
      tenantId: 'ten_boitumelo',
      amountDue: 11500,
      amountPaid: 0,
      status: 'overdue',
      dueDate: daysAgoDate(11),
      payments: [],
    },
    {
      id: 'inv_cur_7',
      month: currentMonth,
      propertyId: 'prop_phakalane',
      unitId: 'u_pg_103',
      tenantId: 'ten_onkokame',
      amountDue: 14000,
      amountPaid: 14000,
      status: 'paid',
      dueDate: daysAgoDate(1),
      payments: [
        {
          id: 'pay_cur_7',
          invoiceId: 'inv_cur_7',
          tenantId: 'ten_onkokame',
          amount: 14000,
          method: 'paynow',
          reference: 'PNW-884315',
          paidAt: daysAgoIso(4),
          receiptNumber: 'RCP-2026-1204',
        },
      ],
    },
    {
      id: 'inv_cur_8',
      month: currentMonth,
      propertyId: 'prop_ext9',
      unitId: 'u_e9_g1',
      tenantId: 'ten_refilwe',
      amountDue: 8400,
      amountPaid: 8400,
      status: 'paid',
      dueDate: daysAgoDate(1),
      payments: [
        {
          id: 'pay_cur_8',
          invoiceId: 'inv_cur_8',
          tenantId: 'ten_refilwe',
          amount: 8400,
          method: 'mobile_money',
          reference: 'ORG-554012',
          paidAt: daysAgoIso(5),
          receiptNumber: 'RCP-2026-1205',
        },
      ],
    },
    {
      id: 'inv_cur_9',
      month: currentMonth,
      propertyId: 'prop_ext9',
      unitId: 'u_e9_g2',
      tenantId: 'ten_pako',
      amountDue: 8400,
      amountPaid: 0,
      status: 'overdue',
      dueDate: daysAgoDate(36),
      payments: [],
    },
    // Previous month paid receipts for Thabo (so Tenant Portal has rich history & receipts!)
    {
      id: 'inv_prev_1',
      month: prevMonth,
      propertyId: 'prop_kgale',
      unitId: 'u_kv_1a',
      tenantId: 'ten_thabo',
      amountDue: 7500,
      amountPaid: 7500,
      status: 'paid',
      dueDate: daysAgoDate(32),
      payments: [
        {
          id: 'pay_prev_1',
          invoiceId: 'inv_prev_1',
          tenantId: 'ten_thabo',
          amount: 7500,
          method: 'paynow',
          reference: 'PNW-771204',
          paidAt: daysAgoIso(31),
          receiptNumber: 'RCP-2026-1104',
        },
      ],
    },
    {
      id: 'inv_prev_2',
      month: twoMonthsAgo,
      propertyId: 'prop_kgale',
      unitId: 'u_kv_1a',
      tenantId: 'ten_thabo',
      amountDue: 7500,
      amountPaid: 7500,
      status: 'paid',
      dueDate: daysAgoDate(62),
      payments: [
        {
          id: 'pay_prev_2',
          invoiceId: 'inv_prev_2',
          tenantId: 'ten_thabo',
          amount: 7500,
          method: 'bank_transfer',
          reference: 'ABSA-441098',
          paidAt: daysAgoIso(61),
          receiptNumber: 'RCP-2026-1009',
        },
      ],
    },
    {
      id: 'inv_prev_3',
      month: prevMonth,
      propertyId: 'prop_kgale',
      unitId: 'u_kv_1b',
      tenantId: 'ten_neo',
      amountDue: 7500,
      amountPaid: 7500,
      status: 'paid',
      dueDate: daysAgoDate(32),
      payments: [
        {
          id: 'pay_prev_3',
          invoiceId: 'inv_prev_3',
          tenantId: 'ten_neo',
          amount: 7500,
          method: 'paynow',
          reference: 'PNW-771550',
          paidAt: daysAgoIso(32),
          receiptNumber: 'RCP-2026-1108',
        },
      ],
    },
  ];

  const vendors: Vendor[] = [
    {
      id: 'ven_kagiso',
      name: 'Kagiso Rantao',
      company: 'Gaborone Rapid Plumbing',
      trade: 'plumbing',
      phone: '+267 71 605 221',
      email: 'dispatch@rapidplumbing.co.bw',
      portalToken: 'vtok_kagiso_plumb',
    },
    {
      id: 'ven_tebogo',
      name: 'Tebogo Motsumi',
      company: 'Sparkline Electrical BW',
      trade: 'electrical',
      phone: '+267 74 883 109',
      email: 'tebogo@sparkline.co.bw',
      portalToken: 'vtok_tebogo_elec',
    },
    {
      id: 'ven_kabelo',
      name: 'Kabelo Ditlhogo',
      company: 'Apex Roofing & Waterproofing',
      trade: 'roofing',
      phone: '+267 72 330 417',
      email: 'kabelo@apexroofing.co.bw',
      portalToken: 'vtok_kabelo_roof',
    },
    {
      id: 'ven_masego',
      name: 'Masego Chibana',
      company: 'CoolBreeze Aircon & HVAC',
      trade: 'hvac',
      phone: '+267 75 912 880',
      email: 'service@coolbreeze.co.bw',
      portalToken: 'vtok_masego_hvac',
    },
  ];

  const tickets: Ticket[] = [
    {
      id: 'tkt_1',
      code: 'LWP-1042',
      propertyId: 'prop_kgale',
      unitId: 'u_kv_1a',
      tenantId: 'ten_thabo',
      vendorId: 'ven_kagiso',
      category: 'plumbing',
      title: 'Kitchen sink P-trap leaking into cabinet',
      description: 'Water is dripping steadily from the white PVC joint under the double kitchen sink whenever the tap runs. The cabinet floor is damp and starting to swell.',
      urgency: 'high',
      status: 'in_progress',
      photos: [IMG_PLUMBING],
      slaDueAt: hoursFromNowIso(-5), // SLA Breached!
      createdAt: daysAgoIso(2),
      events: [
        {
          id: 'ev_1',
          ticketId: 'tkt_1',
          actorName: 'Thabo Molefe',
          actorRole: 'tenant',
          type: 'created',
          message: 'Logged maintenance issue via tenant portal with 1 photo attached.',
          createdAt: daysAgoIso(2),
        },
        {
          id: 'ev_2',
          ticketId: 'tkt_1',
          actorName: 'Lesego Modise',
          actorRole: 'manager',
          type: 'vendor_assigned',
          message: 'Assigned to Kagiso Rantao (Gaborone Rapid Plumbing).',
          createdAt: daysAgoIso(1.5),
        },
        {
          id: 'ev_3',
          ticketId: 'tkt_1',
          actorName: 'Kagiso Rantao',
          actorRole: 'vendor',
          type: 'vendor_accepted',
          message: 'Accepted job and marked in progress. Picking up 40mm trap seal.',
          createdAt: daysAgoIso(0.5),
        },
      ],
    },
    {
      id: 'tkt_2',
      code: 'LWP-1043',
      propertyId: 'prop_phakalane',
      unitId: 'u_pg_102',
      tenantId: 'ten_boitumelo',
      vendorId: 'ven_tebogo',
      category: 'electrical',
      title: 'Stove circuit breaker trips repeatedly',
      description: 'The 32A stove breaker on the main distribution board trips within 2 minutes of turning on the oven. Rest of the townhouse has power.',
      urgency: 'emergency',
      status: 'assigned',
      photos: [IMG_ELECTRICAL],
      slaDueAt: hoursFromNowIso(-2), // SLA Breached!
      createdAt: daysAgoIso(1),
      events: [
        {
          id: 'ev_4',
          ticketId: 'tkt_2',
          actorName: 'Boitumelo Ratlou',
          actorRole: 'tenant',
          type: 'created',
          message: 'Reported emergency breaker trip with photo of distribution board.',
          createdAt: daysAgoIso(1),
        },
        {
          id: 'ev_5',
          ticketId: 'tkt_2',
          actorName: 'Lesego Modise',
          actorRole: 'manager',
          type: 'vendor_assigned',
          message: 'Assigned to Tebogo Motsumi (Sparkline Electrical BW).',
          createdAt: daysAgoIso(0.7),
        },
      ],
    },
    {
      id: 'tkt_3',
      code: 'LWP-1044',
      propertyId: 'prop_kgale',
      unitId: 'u_kv_3b',
      vendorId: 'ven_kabelo',
      category: 'roofing',
      title: 'Damp plaster stain near living room cornice',
      description: 'Light brown moisture patch appeared along the north ceiling cornice after last week rainstorm. Needs roof flashing check before repainting.',
      urgency: 'medium',
      status: 'triaged',
      photos: [IMG_CEILING],
      slaDueAt: hoursFromNowIso(28),
      createdAt: daysAgoIso(1),
      events: [
        {
          id: 'ev_6',
          ticketId: 'tkt_3',
          actorName: 'Lesego Modise',
          actorRole: 'manager',
          type: 'created',
          message: 'Created inspection ticket during unit turnover walkthrough.',
          createdAt: daysAgoIso(1),
        },
      ],
    },
    {
      id: 'tkt_4',
      code: 'LWP-1045',
      propertyId: 'prop_kgale',
      unitId: 'u_kv_2a',
      tenantId: 'ten_lorato',
      vendorId: 'ven_kagiso',
      category: 'plumbing',
      title: 'Low hot water pressure in master bathroom',
      description: 'Geyser heats up normally, but hot water pressure in the main shower has dropped noticeably over the past 3 days.',
      urgency: 'medium',
      status: 'assigned',
      photos: [],
      slaDueAt: hoursFromNowIso(42),
      createdAt: daysAgoIso(0.5),
      events: [
        {
          id: 'ev_7',
          ticketId: 'tkt_4',
          actorName: 'Lorato Ndlovu',
          actorRole: 'tenant',
          type: 'created',
          message: 'Submitted via tenant portal.',
          createdAt: daysAgoIso(0.5),
        },
        {
          id: 'ev_8',
          ticketId: 'tkt_4',
          actorName: 'Lesego Modise',
          actorRole: 'manager',
          type: 'vendor_assigned',
          message: 'Assigned to Kagiso Rantao (Gaborone Rapid Plumbing).',
          createdAt: daysAgoIso(0.3),
        },
      ],
    },
    {
      id: 'tkt_5',
      code: 'LWP-1046',
      propertyId: 'prop_ext9',
      unitId: 'u_e9_g1',
      tenantId: 'ten_refilwe',
      category: 'security',
      title: 'Pedestrian gate intercom keypad unresponsive',
      description: 'Number 4 and 7 keys on the front gate keypad no longer register when guests try to buzz Garden Suite G1.',
      urgency: 'low',
      status: 'new',
      photos: [],
      slaDueAt: hoursFromNowIso(96),
      createdAt: daysAgoIso(0.2),
      events: [
        {
          id: 'ev_9',
          ticketId: 'tkt_5',
          actorName: 'Refilwe Gaobakwe',
          actorRole: 'tenant',
          type: 'created',
          message: 'Logged via tenant portal.',
          createdAt: daysAgoIso(0.2),
        },
      ],
    },
    {
      id: 'tkt_6',
      code: 'LWP-1039',
      propertyId: 'prop_kgale',
      unitId: 'u_kv_1a',
      tenantId: 'ten_thabo',
      vendorId: 'ven_masego',
      category: 'hvac',
      title: 'Bedroom split-unit AC filter service',
      description: 'Annual filter cleaning and refrigerant top-up ahead of summer heat.',
      urgency: 'low',
      status: 'resolved',
      photos: [],
      slaDueAt: daysAgoIso(6),
      createdAt: daysAgoIso(10),
      resolvedAt: daysAgoIso(7),
      costAmount: 950,
      events: [
        {
          id: 'ev_10',
          ticketId: 'tkt_6',
          actorName: 'Thabo Molefe',
          actorRole: 'tenant',
          type: 'created',
          message: 'Requested routine AC service.',
          createdAt: daysAgoIso(10),
        },
        {
          id: 'ev_11',
          ticketId: 'tkt_6',
          actorName: 'Masego Chibana',
          actorRole: 'vendor',
          type: 'status_changed',
          message: 'Cleaned coils, flushed drain line, tested cooling at 18°C. Logged cost P950.00.',
          createdAt: daysAgoIso(7),
        },
      ],
    },
    {
      id: 'tkt_7',
      code: 'LWP-1035',
      propertyId: 'prop_phakalane',
      unitId: 'u_pg_101',
      tenantId: 'ten_tumelo',
      vendorId: 'ven_kagiso',
      category: 'plumbing',
      title: 'Replaced garden tap washer and vacuum breaker',
      description: 'Exterior courtyard tap was weeping continuously.',
      urgency: 'low',
      status: 'closed',
      photos: [],
      slaDueAt: daysAgoIso(12),
      createdAt: daysAgoIso(16),
      resolvedAt: daysAgoIso(14),
      costAmount: 620,
      events: [
        {
          id: 'ev_12',
          ticketId: 'tkt_7',
          actorName: 'Kagiso Rantao',
          actorRole: 'vendor',
          type: 'status_changed',
          message: 'Fitted brass tap head and tested under pressure.',
          createdAt: daysAgoIso(14),
        },
      ],
    },
  ];

  const statements: OwnerStatement[] = [
    {
      id: 'stmt_1',
      month: currentMonth,
      propertyId: 'prop_kgale',
      propertyName: 'Kgale View Courtyard',
      ownerName: 'Mpho & Sons Holdings',
      collected: 11000,
      outstanding: 21000,
      maintenanceSpend: 950,
      managementFee: 1100,
      netPayable: 8950,
      generatedAt: daysAgoIso(1),
      unitCount: 6,
    },
    {
      id: 'stmt_2',
      month: currentMonth,
      propertyId: 'prop_phakalane',
      propertyName: 'Phakalane Gardens',
      ownerName: 'Naledi Property Trust',
      collected: 25500,
      outstanding: 11500,
      maintenanceSpend: 620,
      managementFee: 2550,
      netPayable: 22330,
      generatedAt: daysAgoIso(1),
      unitCount: 4,
    },
    {
      id: 'stmt_3',
      month: currentMonth,
      propertyId: 'prop_ext9',
      propertyName: 'Extension 9 Terraces',
      ownerName: 'Bontle Kgosi',
      collected: 8400,
      outstanding: 8400,
      maintenanceSpend: 0,
      managementFee: 840,
      netPayable: 7560,
      generatedAt: daysAgoIso(1),
      unitCount: 2,
    },
  ];

  return {
    settings,
    properties,
    units,
    leases,
    tenants,
    invoices,
    tickets,
    vendors,
    statements,
  };
}

// Simulated Paynow session tracker for realistic polling on /t/[token]/paid?ref=...
interface PaynowSession {
  ref: string;
  token: string;
  amount: number;
  createdAt: number;
  pollCount: number;
  desiredOutcome: 'paid' | 'failed';
  settled: boolean;
  receiptNumber?: string;
}

const paynowSessions = new Map<string, PaynowSession>();

let qaConfig: QaConfig = {
  simulateError: false,
  emptyMode: false,
};

const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((fn) => fn());
}

function loadState(): LolwapaState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw) as LolwapaState;
    }
  } catch {
    // fallback to seed
  }
  const seed = createInitialSeed();
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
  } catch {
    // ignore storage quota
  }
  return seed;
}

let state: LolwapaState = loadState();

function saveState(next: LolwapaState) {
  state = next;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  notify();
}

function getEffectiveState(): LolwapaState {
  if (qaConfig.emptyMode) {
    return {
      settings: state.settings,
      properties: [],
      units: [],
      leases: [],
      tenants: [],
      invoices: [],
      tickets: [],
      vendors: [],
      statements: [],
    };
  }
  return state;
}

async function simulateNetwork(ms = 240, allowFail = true): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
  if (allowFail && qaConfig.simulateError) {
    throw new Error('Server rejected request (simulated network error). Turn off Error Simulation in QA tools or try again.');
  }
}

function generateId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

// Build a valid minimal PDF binary for statement & receipt downloads
function buildSimplePdfBlob(title: string, lines: string[]): Blob {
  const escapePdf = (s: string) => s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  const textCommands = [
    'BT',
    '/F1 16 Tf',
    '50 770 Td',
    `(${escapePdf(title)}) Tj`,
    '/F1 10 Tf',
    '0 -26 Td',
    ...lines.flatMap((line) => [`(${escapePdf(line)}) Tj`, '0 -16 Td']),
    'ET',
  ].join('\n');

  const objects: string[] = [];
  objects.push('1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj');
  objects.push('2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj');
  objects.push(
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj'
  );
  objects.push(`4 0 obj << /Length ${textCommands.length} >> stream\n${textCommands}\nendstream endobj`);
  objects.push('5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj');

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj + '\n';
  }
  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;
  return new Blob([pdf], { type: 'application/pdf' });
}

export const lolwapaApi = {
  subscribe(fn: () => void): () => void {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },

  getSnapshot(): LolwapaState {
    return getEffectiveState();
  },

  getQaConfig(): QaConfig {
    return { ...qaConfig };
  },

  setQaConfig(partial: Partial<QaConfig>): void {
    qaConfig = { ...qaConfig, ...partial };
    notify();
  },

  resetDemoData(): void {
    qaConfig = { simulateError: false, emptyMode: false };
    saveState(createInitialSeed());
  },

  // --- DASHBOARD ---
  async getDashboardSummary(): Promise<DashboardSummary> {
    await simulateNetwork(220, false);
    const s = getEffectiveState();
    const curMonth = getCurrentMonthKey();

    const totalUnits = s.units.length;
    const occupiedUnits = s.units.filter((u) => u.status === 'occupied').length;
    const occupancyRate = totalUnits === 0 ? 0 : Math.round((occupiedUnits / totalUnits) * 100);

    const monthInvoices = s.invoices.filter((i) => i.month === curMonth && i.status !== 'waived');
    const dueThisMonth = monthInvoices.reduce((acc, i) => acc + i.amountDue, 0);
    const collectedThisMonth = monthInvoices.reduce((acc, i) => acc + i.amountPaid, 0);

    const openTickets = s.tickets.filter((t) => t.status !== 'resolved' && t.status !== 'closed');
    const openTicketsByUrgency: Record<TicketUrgency, number> = {
      emergency: 0,
      high: 0,
      medium: 0,
      low: 0,
    };
    openTickets.forEach((t) => {
      openTicketsByUrgency[t.urgency] += 1;
    });

    // Cash collected last 7 days
    const sevenDaysMs = 7 * 86400000;
    const now = Date.now();
    const allPayments = s.invoices.flatMap((i) => i.payments);
    const recentPayments = allPayments.filter((p) => now - new Date(p.paidAt).getTime() <= sevenDaysMs);
    const cashCollectedLast7d = recentPayments.reduce((acc, p) => acc + p.amount, 0);

    const cashCollected7dDaily: { day: string; amount: number }[] = [];
    for (let d = 6; d >= 0; d--) {
      const target = new Date(now - d * 86400000);
      const dayKey = target.toISOString().slice(0, 10);
      const dayLabel = target.toLocaleDateString('en-GB', { weekday: 'short' });
      const sum = recentPayments
        .filter((p) => p.paidAt.slice(0, 10) === dayKey)
        .reduce((acc, p) => acc + p.amount, 0);
      cashCollected7dDaily.push({ day: dayLabel, amount: sum });
    }

    // Ageing buckets for unpaid balances
    const unpaidInvoices = s.invoices.filter(
      (i) => i.status === 'overdue' || i.status === 'partial' || (i.status === 'due' && getDaysOverdue(i.dueDate) > 0)
    );
    const buckets: Record<'0_7' | '8_30' | '31_plus', AgeingBucket> = {
      '0_7': { key: '0_7', label: '0–7 days', count: 0, total: 0 },
      '8_30': { key: '8_30', label: '8–30 days', count: 0, total: 0 },
      '31_plus': { key: '31_plus', label: '31+ days', count: 0, total: 0 },
    };

    unpaidInvoices.forEach((inv) => {
      const balance = Math.max(0, inv.amountDue - inv.amountPaid);
      if (balance <= 0) return;
      const days = getDaysOverdue(inv.dueDate);
      if (days <= 7) {
        buckets['0_7'].count += 1;
        buckets['0_7'].total += balance;
      } else if (days <= 30) {
        buckets['8_30'].count += 1;
        buckets['8_30'].total += balance;
      } else {
        buckets['31_plus'].count += 1;
        buckets['31_plus'].total += balance;
      }
    });

    const slaBreachedTickets = openTickets.filter((t) => getSlaInfo(t.slaDueAt, t.status).breached);
    const overdueInvoicesOver7d = unpaidInvoices.filter((i) => getDaysOverdue(i.dueDate) > 7);

    return {
      occupancyRate,
      occupiedUnits,
      totalUnits,
      collectedThisMonth,
      dueThisMonth,
      openTicketsByUrgency,
      totalOpenTickets: openTickets.length,
      cashCollectedLast7d,
      cashCollected7dDaily,
      ageing: [buckets['0_7'], buckets['8_30'], buckets['31_plus']],
      slaBreachedTickets,
      overdueInvoicesOver7d,
      hasProperties: s.properties.length > 0,
    };
  },

  // --- PROPERTIES & UNITS ---
  async listProperties(): Promise<{ properties: Property[]; units: Unit[]; tickets: Ticket[] }> {
    await simulateNetwork(200, false);
    const s = getEffectiveState();
    return { properties: s.properties, units: s.units, tickets: s.tickets };
  },

  async getPropertyDetail(id: string): Promise<{
    property: Property | null;
    units: Unit[];
    tenants: Tenant[];
    tickets: Ticket[];
  }> {
    await simulateNetwork(180, false);
    const s = getEffectiveState();
    const property = s.properties.find((p) => p.id === id) ?? null;
    return {
      property,
      units: s.units.filter((u) => u.propertyId === id),
      tenants: s.tenants.filter((t) => t.propertyId === id),
      tickets: s.tickets.filter((t) => t.propertyId === id),
    };
  },

  async createProperty(input: {
    name: string;
    address: string;
    ownerName: string;
    ownerEmail: string;
    initialUnits: number;
    defaultRent: number;
  }): Promise<Property> {
    await simulateNetwork(260);
    if (qaConfig.emptyMode) {
      qaConfig = { ...qaConfig, emptyMode: false };
      saveState({
        ...state,
        properties: [],
        units: [],
        leases: [],
        tenants: [],
        invoices: [],
        tickets: [],
        vendors: state.vendors,
        statements: [],
      });
    }
    const prop: Property = {
      id: generateId('prop'),
      name: input.name.trim(),
      address: input.address.trim(),
      ownerName: input.ownerName.trim(),
      ownerEmail: input.ownerEmail.trim(),
      createdAt: new Date().toISOString(),
    };
    const newUnits: Unit[] = Array.from({ length: Math.max(1, input.initialUnits) }, (_, i) => ({
      id: generateId('unit'),
      propertyId: prop.id,
      label: `Unit ${i + 1}`,
      bedrooms: 2,
      monthlyRent: input.defaultRent,
      status: 'vacant',
    }));
    saveState({
      ...state,
      properties: [prop, ...state.properties],
      units: [...newUnits, ...state.units],
    });
    return prop;
  },

  async updateUnit(unitId: string, patch: { label: string; monthlyRent: number; status: UnitStatus; bedrooms: number }): Promise<Unit> {
    await simulateNetwork(220);
    let updated: Unit | null = null;
    const units = state.units.map((u) => {
      if (u.id === unitId) {
        updated = { ...u, ...patch };
        return updated;
      }
      return u;
    });
    if (!updated) throw new Error('Unit not found. Refresh the page and try again.');
    saveState({ ...state, units });
    return updated;
  },

  async createLease(input: {
    propertyId: string;
    unitId: string;
    tenantName: string;
    tenantPhone: string;
    tenantEmail: string;
    startDate: string;
    endDate: string;
    monthlyRent: number;
    depositAmount: number;
  }): Promise<{ lease: Lease; tenant: Tenant }> {
    await simulateNetwork(280);
    const tenant: Tenant = {
      id: generateId('ten'),
      fullName: input.tenantName.trim(),
      phone: input.tenantPhone.trim(),
      email: input.tenantEmail.trim(),
      propertyId: input.propertyId,
      unitId: input.unitId,
      leaseStart: input.startDate,
      leaseEnd: input.endDate,
      monthlyRent: input.monthlyRent,
      status: 'active',
      portalToken: `tok_${Math.random().toString(36).slice(2, 10)}`,
    };
    const lease: Lease = {
      id: generateId('lease'),
      unitId: input.unitId,
      propertyId: input.propertyId,
      tenantId: tenant.id,
      startDate: input.startDate,
      endDate: input.endDate,
      monthlyRent: input.monthlyRent,
      depositAmount: input.depositAmount,
      status: 'active',
    };
    const units = state.units.map((u) =>
      u.id === input.unitId
        ? { ...u, status: 'occupied' as UnitStatus, currentTenantId: tenant.id, monthlyRent: input.monthlyRent }
        : u
    );
    saveState({
      ...state,
      units,
      tenants: [tenant, ...state.tenants],
      leases: [lease, ...state.leases],
    });
    return { lease, tenant };
  },

  // --- TENANTS & CSV IMPORT ---
  async listTenants(): Promise<{
    tenants: Tenant[];
    properties: Property[];
    units: Unit[];
    leases: Lease[];
    invoices: RentInvoice[];
    tickets: Ticket[];
  }> {
    await simulateNetwork(200, false);
    const s = getEffectiveState();
    return {
      tenants: s.tenants,
      properties: s.properties,
      units: s.units,
      leases: s.leases,
      invoices: s.invoices,
      tickets: s.tickets,
    };
  },

  previewCsvImport(csvText: string): CsvImportRow[] {
    const s = getEffectiveState();
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) return [];
    const dataLines = lines.slice(1);

    return dataLines.map((line, index) => {
      const cols = line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
      const [
        fullName = '',
        phone = '',
        email = '',
        propertyName = '',
        unitLabel = '',
        leaseStart = '2026-12-01',
        leaseEnd = '2027-11-30',
        rentRaw = '7500',
      ] = cols;
      const monthlyRent = Number(rentRaw) || 0;

      const matchedProp = s.properties.find(
        (p) => p.name.toLowerCase() === propertyName.toLowerCase()
      );
      const duplicatePhone = s.tenants.find(
        (t) => t.phone.replace(/\D/g, '') === phone.replace(/\D/g, '') && phone.trim() !== ''
      );
      const matchedUnit = matchedProp
        ? s.units.find(
            (u) =>
              u.propertyId === matchedProp.id &&
              u.label.toLowerCase() === unitLabel.toLowerCase()
          )
        : undefined;

      let conflict: CsvImportRow['conflict'];
      if (!matchedProp) {
        conflict = {
          type: 'unknown_property',
          message: `Property "${propertyName || 'Blank'}" does not match an existing property.`,
        };
      } else if (duplicatePhone) {
        conflict = {
          type: 'duplicate_phone',
          message: `Phone ${phone} already belongs to ${duplicatePhone.fullName}.`,
          existingTenantName: duplicatePhone.fullName,
        };
      } else if (matchedUnit && matchedUnit.status === 'occupied') {
        const occ = s.tenants.find((t) => t.id === matchedUnit.currentTenantId);
        conflict = {
          type: 'unit_occupied',
          message: `${unitLabel} is currently occupied by ${occ?.fullName ?? 'another tenant'}.`,
          existingTenantName: occ?.fullName,
        };
      }

      return {
        rowNumber: index + 2,
        fullName,
        phone,
        email,
        propertyName,
        unitLabel,
        leaseStart,
        leaseEnd,
        monthlyRent,
        conflict,
        resolution: conflict ? 'skip' : 'import',
      };
    });
  },

  async commitCsvImport(rows: CsvImportRow[]): Promise<{ imported: number; overwritten: number; skipped: number }> {
    await simulateNetwork(320);
    let imported = 0;
    let overwritten = 0;
    let skipped = 0;

    let nextTenants = [...state.tenants];
    let nextUnits = [...state.units];
    let nextLeases = [...state.leases];

    for (const row of rows) {
      if (row.resolution === 'skip') {
        skipped += 1;
        continue;
      }
      const prop = state.properties.find(
        (p) => p.name.toLowerCase() === row.propertyName.toLowerCase()
      ) ?? state.properties[0];
      if (!prop) {
        skipped += 1;
        continue;
      }

      let unit = nextUnits.find(
        (u) => u.propertyId === prop.id && u.label.toLowerCase() === row.unitLabel.toLowerCase()
      );
      if (!unit) {
        unit = {
          id: generateId('unit'),
          propertyId: prop.id,
          label: row.unitLabel || `Unit ${nextUnits.length + 1}`,
          bedrooms: 2,
          monthlyRent: row.monthlyRent || 7500,
          status: 'occupied',
        };
        nextUnits = [unit, ...nextUnits];
      }

      if (row.resolution === 'overwrite' && row.conflict) {
        const existingIdx = nextTenants.findIndex(
          (t) =>
            t.phone.replace(/\D/g, '') === row.phone.replace(/\D/g, '') ||
            t.unitId === unit!.id
        );
        if (existingIdx >= 0) {
          const prev = nextTenants[existingIdx];
          nextTenants[existingIdx] = {
            ...prev,
            fullName: row.fullName || prev.fullName,
            phone: row.phone || prev.phone,
            email: row.email || prev.email,
            propertyId: prop.id,
            unitId: unit.id,
            leaseStart: row.leaseStart,
            leaseEnd: row.leaseEnd,
            monthlyRent: row.monthlyRent || prev.monthlyRent,
            status: 'active',
          };
          nextUnits = nextUnits.map((u) =>
            u.id === unit!.id ? { ...u, status: 'occupied', currentTenantId: prev.id } : u
          );
          overwritten += 1;
          continue;
        }
      }

      const newTenant: Tenant = {
        id: generateId('ten'),
        fullName: row.fullName,
        phone: row.phone,
        email: row.email,
        propertyId: prop.id,
        unitId: unit.id,
        leaseStart: row.leaseStart,
        leaseEnd: row.leaseEnd,
        monthlyRent: row.monthlyRent || 7500,
        status: 'active',
        portalToken: `tok_${Math.random().toString(36).slice(2, 10)}`,
      };
      nextTenants = [newTenant, ...nextTenants];
      nextUnits = nextUnits.map((u) =>
        u.id === unit!.id ? { ...u, status: 'occupied', currentTenantId: newTenant.id } : u
      );
      nextLeases = [
        {
          id: generateId('lease'),
          unitId: unit.id,
          propertyId: prop.id,
          tenantId: newTenant.id,
          startDate: row.leaseStart,
          endDate: row.leaseEnd,
          monthlyRent: newTenant.monthlyRent,
          depositAmount: newTenant.monthlyRent,
          status: 'active',
        },
        ...nextLeases,
      ];
      imported += 1;
    }

    saveState({
      ...state,
      tenants: nextTenants,
      units: nextUnits,
      leases: nextLeases,
    });
    return { imported, overwritten, skipped };
  },

  async sendBulkRentLinks(tenantIds: string[]): Promise<{ sentCount: number }> {
    await simulateNetwork(240);
    return { sentCount: tenantIds.length };
  },

  // --- RENT & INVOICES ---
  async listRentData(month: string): Promise<{
    invoices: RentInvoice[];
    tenants: Tenant[];
    units: Unit[];
    properties: Property[];
  }> {
    await simulateNetwork(200, false);
    const s = getEffectiveState();
    return {
      invoices: s.invoices.filter((i) => i.month === month),
      tenants: s.tenants,
      units: s.units,
      properties: s.properties,
    };
  },

  async generateInvoicesForMonth(month: string): Promise<{
    created: number;
    skippedExisting: number;
    createdInvoices: RentInvoice[];
  }> {
    await simulateNetwork(300);
    const activeTenants = state.tenants.filter((t) => t.status !== 'past');
    const existingForMonth = state.invoices.filter((i) => i.month === month);
    const existingTenantIds = new Set(existingForMonth.map((i) => i.tenantId));

    const createdInvoices: RentInvoice[] = [];
    for (const tenant of activeTenants) {
      if (existingTenantIds.has(tenant.id)) continue;
      const dueDate = `${month}-01`;
      const isPast = new Date(`${dueDate}T00:00:00`).getTime() < Date.now() - 86400000;
      createdInvoices.push({
        id: generateId('inv'),
        month,
        propertyId: tenant.propertyId,
        unitId: tenant.unitId,
        tenantId: tenant.id,
        amountDue: tenant.monthlyRent,
        amountPaid: 0,
        status: isPast ? 'overdue' : 'due',
        dueDate,
        payments: [],
      });
    }

    if (createdInvoices.length > 0) {
      saveState({
        ...state,
        invoices: [...createdInvoices, ...state.invoices],
      });
    }

    return {
      created: createdInvoices.length,
      skippedExisting: activeTenants.length - createdInvoices.length,
      createdInvoices,
    };
  },

  async recordPayment(
    invoiceId: string,
    input: { amount: number; method: PaymentMethod; reference: string; proofUrl?: string }
  ): Promise<RentInvoice> {
    await simulateNetwork(260);
    let updated: RentInvoice | null = null;
    const invoices = state.invoices.map((inv) => {
      if (inv.id !== invoiceId) return inv;
      const payment: Payment = {
        id: generateId('pay'),
        invoiceId: inv.id,
        tenantId: inv.tenantId,
        amount: input.amount,
        method: input.method,
        reference: input.reference.trim(),
        paidAt: new Date().toISOString(),
        proofUrl: input.proofUrl,
        receiptNumber: `RCP-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
      };
      const newPaid = inv.amountPaid + input.amount;
      let status: RentInvoiceStatus = inv.status;
      if (newPaid >= inv.amountDue) {
        status = 'paid';
      } else if (newPaid > 0) {
        status = 'partial';
      }
      updated = {
        ...inv,
        amountPaid: newPaid,
        status,
        payments: [payment, ...inv.payments],
      };
      return updated;
    });
    if (!updated) throw new Error('Invoice not found. Refresh the rent table and try again.');
    saveState({ ...state, invoices });
    return updated;
  },

  async sendRentReminder(invoiceId: string): Promise<RentInvoice> {
    await simulateNetwork(200);
    let updated: RentInvoice | null = null;
    const invoices = state.invoices.map((inv) => {
      if (inv.id !== invoiceId) return inv;
      updated = { ...inv, lastReminderSentAt: new Date().toISOString() };
      return updated;
    });
    if (!updated) throw new Error('Invoice could not be found.');
    saveState({ ...state, invoices });
    return updated;
  },

  async waiveInvoice(invoiceId: string, reason: string): Promise<RentInvoice> {
    await simulateNetwork(240);
    let updated: RentInvoice | null = null;
    const invoices = state.invoices.map((inv) => {
      if (inv.id !== invoiceId) return inv;
      updated = { ...inv, status: 'waived', waivedReason: reason.trim() || 'Waived by manager' };
      return updated;
    });
    if (!updated) throw new Error('Invoice could not be found.');
    saveState({ ...state, invoices });
    return updated;
  },

  // --- TICKETS ---
  async listTicketsData(): Promise<{
    tickets: Ticket[];
    properties: Property[];
    units: Unit[];
    tenants: Tenant[];
    vendors: Vendor[];
  }> {
    await simulateNetwork(200, false);
    const s = getEffectiveState();
    return {
      tickets: s.tickets,
      properties: s.properties,
      units: s.units,
      tenants: s.tenants,
      vendors: s.vendors,
    };
  },

  async createTicket(input: {
    propertyId: string;
    unitId: string;
    category: TicketCategory;
    title: string;
    description: string;
    urgency: TicketUrgency;
    vendorId?: string;
    photos?: string[];
  }): Promise<Ticket> {
    await simulateNetwork(250);
    const slaCfg = state.settings.slas.find((s) => s.urgency === input.urgency);
    const resHours = slaCfg?.resolutionHours ?? 48;
    const unit = state.units.find((u) => u.id === input.unitId);
    const ticketId = generateId('tkt');
    const codeNum = 1047 + state.tickets.length;
    const ticket: Ticket = {
      id: ticketId,
      code: `LWP-${codeNum}`,
      propertyId: input.propertyId,
      unitId: input.unitId,
      tenantId: unit?.currentTenantId,
      vendorId: input.vendorId || undefined,
      category: input.category,
      title: input.title.trim(),
      description: input.description.trim(),
      urgency: input.urgency,
      status: input.vendorId ? 'assigned' : 'new',
      photos: input.photos ?? [],
      slaDueAt: hoursFromNowIso(resHours),
      createdAt: new Date().toISOString(),
      events: [
        {
          id: generateId('ev'),
          ticketId,
          actorName: state.settings.team[0]?.name ?? 'Property Manager',
          actorRole: 'manager',
          type: 'created',
          message: 'Ticket opened from operations dashboard.',
          createdAt: new Date().toISOString(),
        },
      ],
    };
    saveState({ ...state, tickets: [ticket, ...state.tickets] });
    return ticket;
  },

  async updateTicketStatus(ticketId: string, status: TicketStatus): Promise<Ticket> {
    await simulateNetwork(220);
    let updated: Ticket | null = null;
    const tickets = state.tickets.map((t) => {
      if (t.id !== ticketId) return t;
      const event = {
        id: generateId('ev'),
        ticketId: t.id,
        actorName: state.settings.team[1]?.name ?? 'Manager',
        actorRole: 'manager' as const,
        type: 'status_changed' as const,
        message: `Status moved from ${t.status.replace('_', ' ')} to ${status.replace('_', ' ')}.`,
        createdAt: new Date().toISOString(),
      };
      updated = {
        ...t,
        status,
        resolvedAt: status === 'resolved' ? new Date().toISOString() : t.resolvedAt,
        events: [...t.events, event],
      };
      return updated;
    });
    if (!updated) throw new Error('Ticket not found.');
    saveState({ ...state, tickets });
    return updated;
  },

  async assignTicketVendor(ticketId: string, vendorId: string | undefined): Promise<Ticket> {
    await simulateNetwork(220);
    const vendor = state.vendors.find((v) => v.id === vendorId);
    let updated: Ticket | null = null;
    const tickets = state.tickets.map((t) => {
      if (t.id !== ticketId) return t;
      const nextStatus: TicketStatus =
        vendorId && (t.status === 'new' || t.status === 'triaged') ? 'assigned' : t.status;
      const event = {
        id: generateId('ev'),
        ticketId: t.id,
        actorName: state.settings.team[1]?.name ?? 'Manager',
        actorRole: 'manager' as const,
        type: 'vendor_assigned' as const,
        message: vendor
          ? `Assigned to ${vendor.name} (${vendor.company}).`
          : 'Unassigned vendor from ticket.',
        createdAt: new Date().toISOString(),
      };
      updated = {
        ...t,
        vendorId: vendorId || undefined,
        status: nextStatus,
        events: [...t.events, event],
      };
      return updated;
    });
    if (!updated) throw new Error('Ticket not found.');
    saveState({ ...state, tickets });
    return updated;
  },

  async addTicketNote(ticketId: string, note: string): Promise<Ticket> {
    await simulateNetwork(200);
    let updated: Ticket | null = null;
    const tickets = state.tickets.map((t) => {
      if (t.id !== ticketId) return t;
      const event = {
        id: generateId('ev'),
        ticketId: t.id,
        actorName: state.settings.team[1]?.name ?? 'Manager',
        actorRole: 'manager' as const,
        type: 'note' as const,
        message: note.trim(),
        createdAt: new Date().toISOString(),
      };
      updated = { ...t, events: [...t.events, event] };
      return updated;
    });
    if (!updated) throw new Error('Ticket not found.');
    saveState({ ...state, tickets });
    return updated;
  },

  // --- VENDORS ---
  async listVendors(): Promise<{ vendors: Vendor[]; tickets: Ticket[] }> {
    await simulateNetwork(180, false);
    const s = getEffectiveState();
    return { vendors: s.vendors, tickets: s.tickets };
  },

  async saveVendor(input: {
    id?: string;
    name: string;
    company: string;
    trade: TicketCategory;
    phone: string;
    email: string;
  }): Promise<Vendor> {
    await simulateNetwork(240);
    if (input.id) {
      let updated: Vendor | null = null;
      const vendors = state.vendors.map((v) => {
        if (v.id !== input.id) return v;
        updated = { ...v, ...input };
        return updated;
      });
      if (!updated) throw new Error('Vendor not found.');
      saveState({ ...state, vendors });
      return updated;
    }
    const vendor: Vendor = {
      id: generateId('ven'),
      name: input.name.trim(),
      company: input.company.trim(),
      trade: input.trade,
      phone: input.phone.trim(),
      email: input.email.trim(),
      portalToken: `vtok_${Math.random().toString(36).slice(2, 10)}`,
    };
    saveState({ ...state, vendors: [vendor, ...state.vendors] });
    return vendor;
  },

  async sendVendorLink(vendorId: string): Promise<{ portalUrl: string; vendorName: string }> {
    await simulateNetwork(200);
    const v = state.vendors.find((x) => x.id === vendorId);
    if (!v) throw new Error('Vendor not found.');
    return {
      portalUrl: `${window.location.origin}/v/${v.portalToken}`,
      vendorName: v.name,
    };
  },

  // --- STATEMENTS ---
  async listStatements(month: string): Promise<OwnerStatement[]> {
    await simulateNetwork(200, false);
    const s = getEffectiveState();
    return s.statements.filter((st) => st.month === month);
  },

  async generateStatements(month: string): Promise<OwnerStatement[]> {
    await simulateNetwork(320);
    const currency = state.settings.org.currency;
    void currency;
    const generated: OwnerStatement[] = state.properties.map((prop) => {
      const propUnits = state.units.filter((u) => u.propertyId === prop.id);
      const propInvoices = state.invoices.filter((i) => i.propertyId === prop.id && i.month === month);
      const collected = propInvoices.reduce((acc, i) => acc + i.amountPaid, 0);
      const outstanding = propInvoices
        .filter((i) => i.status !== 'waived')
        .reduce((acc, i) => acc + Math.max(0, i.amountDue - i.amountPaid), 0);
      const maintenanceSpend = state.tickets
        .filter((t) => t.propertyId === prop.id && t.costAmount)
        .reduce((acc, t) => acc + (t.costAmount ?? 0), 0);
      const managementFee = Math.round(collected * 0.1);
      const netPayable = Math.max(0, collected - maintenanceSpend - managementFee);
      return {
        id: generateId('stmt'),
        month,
        propertyId: prop.id,
        propertyName: prop.name,
        ownerName: prop.ownerName,
        collected,
        outstanding,
        maintenanceSpend,
        managementFee,
        netPayable,
        generatedAt: new Date().toISOString(),
        unitCount: propUnits.length,
      };
    });

    const otherMonths = state.statements.filter((st) => st.month !== month);
    saveState({ ...state, statements: [...generated, ...otherMonths] });
    return generated;
  },

  downloadStatementPdf(statement: OwnerStatement): void {
    const cur = state.settings.org.currency;
    const blob = buildSimplePdfBlob(
      `${state.settings.org.name} — Owner Statement (${formatMonthLabel(statement.month)})`,
      [
        `Property: ${statement.propertyName}`,
        `Owner: ${statement.ownerName}`,
        `Units Covered: ${statement.unitCount}`,
        `Generated: ${formatShortDate(statement.generatedAt)}`,
        '------------------------------------------------------------',
        `Gross Rent Collected:       ${formatCurrency(statement.collected, cur)}`,
        `Outstanding Arrears:        ${formatCurrency(statement.outstanding, cur)}`,
        `Maintenance Expenditure:   -${formatCurrency(statement.maintenanceSpend, cur)}`,
        `Management Fee (10%):      -${formatCurrency(statement.managementFee, cur)}`,
        '------------------------------------------------------------',
        `Net Payable to Owner:       ${formatCurrency(statement.netPayable, cur)}`,
      ]
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `statement-${statement.propertyName.toLowerCase().replace(/\s+/g, '-')}-${statement.month}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  },

  downloadReceiptPdf(receipt: {
    receiptNumber: string;
    month: string;
    amount: number;
    paidAt: string;
    method: PaymentMethod;
    reference: string;
    tenantName: string;
    unitLabel: string;
    propertyName: string;
  }): void {
    const cur = state.settings.org.currency;
    const blob = buildSimplePdfBlob(
      `${state.settings.org.name} — Official Rent Receipt`,
      [
        `Receipt Number: ${receipt.receiptNumber}`,
        `Date Paid: ${formatShortDate(receipt.paidAt)}`,
        `Tenant: ${receipt.tenantName}`,
        `Property / Unit: ${receipt.propertyName} — ${receipt.unitLabel}`,
        `Billing Period: ${formatMonthLabel(receipt.month)}`,
        '------------------------------------------------------------',
        `Amount Paid: ${formatCurrency(receipt.amount, cur)}`,
        `Payment Method: ${receipt.method.replace('_', ' ')}`,
        `Reference: ${receipt.reference}`,
        '------------------------------------------------------------',
        'Thank you for your payment. Retained for your records.',
      ]
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${receipt.receiptNumber}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  },

  // --- SETTINGS ---
  async getSettings(): Promise<OrgSettings> {
    await simulateNetwork(180, false);
    return state.settings;
  },

  async updateOrg(org: Organization): Promise<OrgSettings> {
    await simulateNetwork(240);
    const next = { ...state.settings, org };
    saveState({ ...state, settings: next });
    return next;
  },

  async updateReminders(reminders: ReminderRule[]): Promise<OrgSettings> {
    await simulateNetwork(240);
    const next = { ...state.settings, reminders };
    saveState({ ...state, settings: next });
    return next;
  },

  async updateSlas(slas: SlaConfig[]): Promise<OrgSettings> {
    await simulateNetwork(240);
    const next = { ...state.settings, slas };
    saveState({ ...state, settings: next });
    return next;
  },

  async inviteTeamMember(input: { name: string; email: string; role: TeamRole }): Promise<TeamMember> {
    await simulateNetwork(260);
    const member: TeamMember = {
      id: generateId('tm'),
      name: input.name.trim(),
      email: input.email.trim(),
      role: input.role,
      status: 'invited',
      invitedAt: new Date().toISOString(),
    };
    saveState({
      ...state,
      settings: {
        ...state.settings,
        team: [...state.settings.team, member],
      },
    });
    return member;
  },

  async updateTeamRole(memberId: string, role: TeamRole): Promise<OrgSettings> {
    await simulateNetwork(200);
    const next: OrgSettings = {
      ...state.settings,
      team: state.settings.team.map((m) => (m.id === memberId ? { ...m, role } : m)),
    };
    saveState({ ...state, settings: next });
    return next;
  },

  async removeTeamMember(memberId: string): Promise<OrgSettings> {
    await simulateNetwork(200);
    const next: OrgSettings = {
      ...state.settings,
      team: state.settings.team.filter((m) => m.id !== memberId),
    };
    saveState({ ...state, settings: next });
    return next;
  },

  // --- PUBLIC TENANT PORTAL (/t/[token]) ---
  async getPublicTenantPortal(token: string): Promise<TenantPortalPayload> {
    await simulateNetwork(220, false);
    const tenant = state.tenants.find((t) => t.portalToken === token);
    if (!tenant) {
      throw new Error('This tenant portal link is invalid or has expired. Ask your property manager for a fresh link.');
    }
    const property = state.properties.find((p) => p.id === tenant.propertyId)!;
    const unit = state.units.find((u) => u.id === tenant.unitId)!;
    const invoices = state.invoices
      .filter((i) => i.tenantId === tenant.id)
      .sort((a, b) => b.month.localeCompare(a.month));

    const amountDueNow = invoices
      .filter((i) => i.status !== 'paid' && i.status !== 'waived')
      .reduce((acc, i) => acc + Math.max(0, i.amountDue - i.amountPaid), 0);

    const nextMonth = getOffsetMonthKey(1);
    const nextDueDate = `${nextMonth}-01`;

    // Pre-signed receipt URLs with 15-minute expiry
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
    const receipts = invoices.flatMap((inv) =>
      inv.payments.map((p) => ({
        id: p.id,
        receiptNumber: p.receiptNumber,
        month: inv.month,
        amount: p.amount,
        paidAt: p.paidAt,
        method: p.method,
        reference: p.reference,
        presignedUrl: `/public/receipts/${p.receiptNumber}.pdf?sig=${Math.random().toString(36).slice(2, 10)}&exp=${Date.parse(expiresAt)}`,
        expiresAt,
      }))
    );

    const tickets = state.tickets
      .filter((t) => t.tenantId === tenant.id || t.unitId === unit.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    return {
      org: state.settings.org,
      tenant,
      property,
      unit,
      amountDueNow,
      nextDueDate,
      nextDueAmount: tenant.monthlyRent,
      invoices,
      receipts,
      tickets,
    };
  },

  async submitTenantPaymentProof(
    token: string,
    input: { amount: number; reference: string; proofUrl: string }
  ): Promise<RentInvoice> {
    await simulateNetwork(280);
    const tenant = state.tenants.find((t) => t.portalToken === token);
    if (!tenant) throw new Error('Invalid tenant portal token.');
    const openInv = state.invoices.find(
      (i) => i.tenantId === tenant.id && i.status !== 'paid' && i.status !== 'waived'
    );
    if (!openInv) {
      throw new Error('There is no open balance on your account right now.');
    }
    return this.recordPayment(openInv.id, {
      amount: input.amount,
      method: 'bank_transfer',
      reference: input.reference,
      proofUrl: input.proofUrl,
    });
  },

  async createPublicTenantTicket(
    token: string,
    input: { category: TicketCategory; description: string; urgency: TicketUrgency; photos: string[] }
  ): Promise<Ticket> {
    await simulateNetwork(280);
    const tenant = state.tenants.find((t) => t.portalToken === token);
    if (!tenant) throw new Error('Invalid tenant portal link.');
    const slaCfg = state.settings.slas.find((s) => s.urgency === input.urgency);
    const ticketId = generateId('tkt');
    const titleSnippet = input.description.trim().split(/[.!?\n]/)[0].slice(0, 62) || `${input.category} issue`;

    const ticket: Ticket = {
      id: ticketId,
      code: `LWP-${1047 + state.tickets.length}`,
      propertyId: tenant.propertyId,
      unitId: tenant.unitId,
      tenantId: tenant.id,
      category: input.category,
      title: titleSnippet,
      description: input.description.trim(),
      urgency: input.urgency,
      status: 'new',
      photos: input.photos,
      slaDueAt: hoursFromNowIso(slaCfg?.resolutionHours ?? 48),
      createdAt: new Date().toISOString(),
      events: [
        {
          id: generateId('ev'),
          ticketId,
          actorName: tenant.fullName,
          actorRole: 'tenant',
          type: 'created',
          message: `Logged maintenance issue via tenant portal${input.photos.length ? ` with ${input.photos.length} photo(s)` : ''}.`,
          createdAt: new Date().toISOString(),
        },
      ],
    };
    saveState({ ...state, tickets: [ticket, ...state.tickets] });
    return ticket;
  },

  // POST /public/rent/initiate
  async initiatePublicRentPayment(token: string, amount: number): Promise<PaynowInitiateResponse> {
    await simulateNetwork(320);
    const tenant = state.tenants.find((t) => t.portalToken === token);
    if (!tenant) throw new Error('Invalid tenant portal token.');
    const ref = `PNW-${Date.now().toString().slice(-6)}`;
    paynowSessions.set(ref, {
      ref,
      token,
      amount,
      createdAt: Date.now(),
      pollCount: 0,
      desiredOutcome: 'paid',
      settled: false,
    });
    return {
      reference: ref,
      pollUrl: `/public/rent/status?ref=${ref}`,
      redirectUrl: `https://www.paynow.co.zw/Interface/Redirect/?ref=${ref}`,
      amount,
      currency: state.settings.org.currency,
      expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
    };
  },

  setPaynowSimulationOutcome(ref: string, outcome: 'paid' | 'failed'): void {
    const sess = paynowSessions.get(ref);
    if (sess) {
      sess.desiredOutcome = outcome;
      paynowSessions.set(ref, sess);
    }
  },

  // GET /public/rent/status?ref=...
  async pollPublicRentStatus(ref: string, tokenFallback?: string): Promise<PaynowStatusResponse> {
    await simulateNetwork(280, false);
    let sess = paynowSessions.get(ref);
    if (!sess) {
      // Support direct visit to /t/[token]/paid?ref=PNW-DEMO-PAID or ?ref=PNW-DEMO-FAIL
      const desiredOutcome = ref.toLowerCase().includes('fail') ? 'failed' : 'paid';
      sess = {
        ref,
        token: tokenFallback ?? 'tok_thabo_1a',
        amount: 4000,
        createdAt: Date.now(),
        pollCount: 0,
        desiredOutcome,
        settled: false,
      };
      paynowSessions.set(ref, sess);
    }

    sess.pollCount += 1;

    // Settle after 2 polls (~4s) so the user can clearly see real polling progress
    if (sess.pollCount < 2) {
      return {
        reference: ref,
        status: 'pending',
        amount: sess.amount,
      };
    }

    if (sess.desiredOutcome === 'failed') {
      return {
        reference: ref,
        status: 'failed',
        amount: sess.amount,
        failureReason: 'Payment was declined or cancelled at Paynow. Try again or upload proof of bank transfer.',
      };
    }

    if (!sess.settled) {
      sess.settled = true;
      const tenant = state.tenants.find((t) => t.portalToken === sess!.token);
      if (tenant) {
        const openInv = state.invoices.find(
          (i) => i.tenantId === tenant.id && i.status !== 'paid' && i.status !== 'waived'
        );
        if (openInv) {
          const updated = await this.recordPayment(openInv.id, {
            amount: sess.amount,
            method: 'paynow',
            reference: ref,
          });
          sess.receiptNumber = updated.payments[0]?.receiptNumber;
        }
      }
      if (!sess.receiptNumber) {
        sess.receiptNumber = `RCP-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
      }
    }

    return {
      reference: ref,
      status: 'paid',
      amount: sess.amount,
      paidAt: new Date().toISOString(),
      receiptNumber: sess.receiptNumber,
    };
  },

  // --- PUBLIC VENDOR PORTAL (/v/[token]) ---
  async getPublicVendorPortal(token: string): Promise<VendorPortalPayload> {
    await simulateNetwork(220, false);
    const vendor = state.vendors.find((v) => v.portalToken === token);
    if (!vendor) {
      throw new Error('This vendor link is invalid or revoked. Ask the property manager to resend your dispatch link.');
    }
    const assignedTickets = state.tickets
      .filter((t) => t.vendorId === vendor.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((t) => {
        const prop = state.properties.find((p) => p.id === t.propertyId);
        const unit = state.units.find((u) => u.id === t.unitId);
        const tenant = state.tenants.find((x) => x.id === t.tenantId);
        return {
          ...t,
          propertyName: prop?.name ?? 'Unknown property',
          propertyAddress: prop?.address ?? '',
          unitLabel: unit?.label ?? 'Unit',
          tenantName: tenant?.fullName,
          tenantPhone: tenant?.phone,
        };
      });

    return {
      org: state.settings.org,
      vendor,
      tickets: assignedTickets,
    };
  },

  async vendorActOnTicket(
    token: string,
    ticketId: string,
    action: 'accept' | 'decline' | 'in_progress' | 'resolved',
    note?: string,
    costAmount?: number
  ): Promise<Ticket> {
    await simulateNetwork(260);
    const vendor = state.vendors.find((v) => v.portalToken === token);
    if (!vendor) throw new Error('Invalid vendor token.');

    let updated: Ticket | null = null;
    const tickets = state.tickets.map((t) => {
      if (t.id !== ticketId) return t;
      let nextStatus: TicketStatus = t.status;
      let nextVendorId = t.vendorId;
      let eventType: Ticket['events'][number]['type'] = 'status_changed';
      let msg = '';

      if (action === 'accept') {
        nextStatus = 'assigned';
        eventType = 'vendor_accepted';
        msg = `${vendor.name} accepted the work order.${note ? ` Note: ${note.trim()}` : ''}`;
      } else if (action === 'decline') {
        nextStatus = 'triaged';
        nextVendorId = undefined;
        eventType = 'vendor_declined';
        msg = `${vendor.name} declined the assignment.${note ? ` Reason: ${note.trim()}` : ''}`;
      } else if (action === 'in_progress') {
        nextStatus = 'in_progress';
        msg = `${vendor.name} started work on site.${note ? ` Note: ${note.trim()}` : ''}`;
      } else if (action === 'resolved') {
        nextStatus = 'resolved';
        msg = `${vendor.name} marked the issue resolved.${note ? ` Summary: ${note.trim()}` : ''}${
          costAmount ? ` Logged cost: ${formatCurrency(costAmount, state.settings.org.currency)}.` : ''
        }`;
      }

      const event = {
        id: generateId('ev'),
        ticketId: t.id,
        actorName: vendor.name,
        actorRole: 'vendor' as const,
        type: eventType,
        message: msg,
        createdAt: new Date().toISOString(),
      };

      updated = {
        ...t,
        status: nextStatus,
        vendorId: nextVendorId,
        resolvedAt: action === 'resolved' ? new Date().toISOString() : t.resolvedAt,
        costAmount: costAmount && costAmount > 0 ? costAmount : t.costAmount,
        events: [...t.events, event],
      };
      return updated;
    });

    if (!updated) throw new Error('Ticket not found or no longer in your scope.');
    saveState({ ...state, tickets });
    return updated;
  },
};
