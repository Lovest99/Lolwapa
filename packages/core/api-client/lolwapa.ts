// packages/core/api-client/lolwapa.ts
// Multi-tenant typed API client for Lolwapa (Zimbabwe):
// - Super Admin platform console (multi-org provisioning, isolation, quotas, DiscHub rail routing, audit logs)
// - Organization Dashboard (/app/*) scoped to active workspace
// - DiscHub Local Payment Gateway (EcoCash, InnBucks, O'mari, ZimSwitch, Paynow, Visa/Mastercard)
// - Tenant Portal (/t/[token]) & Vendor Portal (/v/[token]) resolving across all tenant organizations

import {
  ALL_DISCHUB_RAILS,
  type AgeingBucket,
  type CsvImportRow,
  type CurrencyCode,
  type DashboardSummary,
  type DiscHubLocalRail,
  type Lease,
  type OrgSettings,
  type OrgStatus,
  type Organization,
  type OwnerStatement,
  type Payment,
  type PaymentMethod,
  type PaynowInitiateResponse,
  type PaynowStatusResponse,
  type PlatformAuditEvent,
  type Property,
  type PropertyNotice,
  type ReminderRule,
  type RentInvoice,
  type RentInvoiceStatus,
  type SlaConfig,
  type SubscriptionPlan,
  type SuperAdminOverview,
  type TeamMember,
  type TeamRole,
  type Tenant,
  type TenantMessage,
  type TenantOrganizationSummary,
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
  notices: PropertyNotice[];
  messages: TenantMessage[];
}

export interface MultiTenantPlatformState {
  activeOrgId: string;
  platformFeeRate: number;
  workspaces: Record<string, LolwapaState>;
  auditLog: PlatformAuditEvent[];
}

export interface QaConfig {
  simulateError: boolean;
  emptyMode: boolean;
}

const STORAGE_KEY = 'lolwapa_multitenant_store_zw_v2';

const IMG_KGALE = '/src/assets/images/property_kgale_view_1796222383408.jpg';
const IMG_PHAKALANE = '/src/assets/images/property_phakalane_gardens_1796222384966.jpg';
const IMG_ESTATE = '/src/assets/images/bento_estate_aerial_1796354917360.jpg';
const IMG_LIFESTYLE = '/src/assets/images/bento_tenant_lifestyle_1796354915836.jpg';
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
  return new Date(Date.now() - days * 86400000).toISOString();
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

function defaultReminders(): ReminderRule[] {
  return [
    {
      id: 'rem_1',
      timing: 'before_due',
      daysOffset: 3,
      channel: 'whatsapp',
      enabled: true,
      template:
        'Hi {{tenant_name}}, your rent of {{amount}} for {{unit}} is due on {{due_date}}. Pay via DiscHub: {{pay_link}}',
    },
    {
      id: 'rem_2',
      timing: 'on_due',
      daysOffset: 0,
      channel: 'whatsapp',
      enabled: true,
      template:
        'Reminder: Rent of {{amount}} for {{unit}} is due today. Pay instantly with EcoCash, InnBucks, O\'mari, ZimSwitch or Paynow: {{pay_link}}',
    },
    {
      id: 'rem_3',
      timing: 'after_due',
      daysOffset: 3,
      channel: 'sms',
      enabled: true,
      template:
        'Your rent for {{unit}} is 3 days past due ({{amount}}). Settle via DiscHub or upload proof: {{pay_link}}',
    },
    {
      id: 'rem_4',
      timing: 'weekly_overdue',
      daysOffset: 7,
      channel: 'email',
      enabled: true,
      template: 'Weekly overdue statement: Balance of {{amount}} remains unpaid for {{unit}}.',
    },
  ];
}

function defaultSlas(): SlaConfig[] {
  return [
    { urgency: 'emergency', responseHours: 2, resolutionHours: 6 },
    { urgency: 'high', responseHours: 4, resolutionHours: 24 },
    { urgency: 'medium', responseHours: 12, resolutionHours: 72 },
    { urgency: 'low', responseHours: 24, resolutionHours: 168 },
  ];
}

function createZambeziCrestWorkspace(): LolwapaState {
  const currentMonth = getCurrentMonthKey();
  const prevMonth = getOffsetMonthKey(-1);
  const twoMonthsAgo = getOffsetMonthKey(-2);

  const settings: OrgSettings = {
    org: {
      id: 'org_zambezi',
      name: 'Zambezi Crest Properties',
      slug: 'zambezi-crest',
      customDomain: 'rent.zambezicrest.co.zw',
      timezone: 'Africa/Harare',
      currency: 'USD',
      brandColor: '#B8531E',
      logoUrl: '',
      plan: 'enterprise',
      status: 'active',
      unitQuota: 250,
      adminEmail: 'tatenda@zambezicrest.co.zw',
      dischubMerchantId: 'DH-ZW-40218',
      enabledPaymentRails: [
        'ecocash',
        'innbucks',
        'omari',
        'zimswitch',
        'paynow',
        'visa_mastercard',
      ],
      createdAt: daysAgoIso(320),
    },
    reminders: defaultReminders(),
    slas: defaultSlas(),
    team: [
      {
        id: 'tm_1',
        name: 'Tatenda Mutasa',
        email: 'tatenda@zambezicrest.co.zw',
        role: 'owner',
        status: 'active',
        invitedAt: daysAgoIso(180),
      },
      {
        id: 'tm_2',
        name: 'Chipo Chigumba',
        email: 'chipo@zambezicrest.co.zw',
        role: 'manager',
        status: 'active',
        invitedAt: daysAgoIso(110),
      },
      {
        id: 'tm_3',
        name: 'Simba Makoni',
        email: 'simba@zambezicrest.co.zw',
        role: 'accountant',
        status: 'active',
        invitedAt: daysAgoIso(65),
      },
      {
        id: 'tm_4',
        name: 'Rudo Mupfumira',
        email: 'rudo@zambezicrest.co.zw',
        role: 'maintenance_coordinator',
        status: 'invited',
        invitedAt: daysAgoIso(2),
      },
    ],
  };

  const properties: Property[] = [
    {
      id: 'prop_borrowdale',
      name: 'Borrowdale Brook Villas',
      address: '18 Brooke Drive, Borrowdale, Harare',
      ownerName: 'Chikomo & Sons Holdings',
      ownerEmail: 'accounts@chikomoholdings.co.zw',
      imageUrl: IMG_KGALE,
      createdAt: daysAgoIso(320),
    },
    {
      id: 'prop_avondale',
      name: 'Avondale Gardens',
      address: '42 King George Road, Avondale, Harare',
      ownerName: 'Rufaro Property Trust',
      ownerEmail: 'trustees@rufarotrust.co.zw',
      imageUrl: IMG_PHAKALANE,
      createdAt: daysAgoIso(240),
    },
    {
      id: 'prop_mtpleasant',
      name: 'Mount Pleasant Mews',
      address: '14 Pendennis Road, Mount Pleasant, Harare',
      ownerName: 'Tendai Nyoni',
      ownerEmail: 'tendai.nyoni@gmail.com',
      imageUrl: IMG_LIFESTYLE,
      createdAt: daysAgoIso(145),
    },
  ];

  const units: Unit[] = [
    { id: 'u_bb_1a', propertyId: 'prop_borrowdale', label: 'Villa 1A', bedrooms: 2, monthlyRent: 850, status: 'occupied', currentTenantId: 'ten_rumbi' },
    { id: 'u_bb_1b', propertyId: 'prop_borrowdale', label: 'Villa 1B', bedrooms: 2, monthlyRent: 850, status: 'occupied', currentTenantId: 'ten_farai' },
    { id: 'u_bb_2a', propertyId: 'prop_borrowdale', label: 'Villa 2A', bedrooms: 3, monthlyRent: 1150, status: 'occupied', currentTenantId: 'ten_nyasha' },
    { id: 'u_bb_2b', propertyId: 'prop_borrowdale', label: 'Villa 2B', bedrooms: 1, monthlyRent: 680, status: 'vacant' },
    { id: 'u_bb_3a', propertyId: 'prop_borrowdale', label: 'Villa 3A', bedrooms: 2, monthlyRent: 900, status: 'occupied', currentTenantId: 'ten_tafadzwa' },
    { id: 'u_bb_3b', propertyId: 'prop_borrowdale', label: 'Villa 3B', bedrooms: 2, monthlyRent: 900, status: 'maintenance' },
    { id: 'u_av_101', propertyId: 'prop_avondale', label: 'Townhouse 101', bedrooms: 3, monthlyRent: 1350, status: 'occupied', currentTenantId: 'ten_kudzai' },
    { id: 'u_av_102', propertyId: 'prop_avondale', label: 'Townhouse 102', bedrooms: 3, monthlyRent: 1350, status: 'occupied', currentTenantId: 'ten_rutendo' },
    { id: 'u_av_103', propertyId: 'prop_avondale', label: 'Townhouse 103', bedrooms: 4, monthlyRent: 1650, status: 'occupied', currentTenantId: 'ten_tinashe' },
    { id: 'u_av_104', propertyId: 'prop_avondale', label: 'Townhouse 104', bedrooms: 3, monthlyRent: 1350, status: 'vacant' },
    { id: 'u_mp_g1', propertyId: 'prop_mtpleasant', label: 'Garden Suite G1', bedrooms: 2, monthlyRent: 950, status: 'occupied', currentTenantId: 'ten_tariro' },
    { id: 'u_mp_g2', propertyId: 'prop_mtpleasant', label: 'Garden Suite G2', bedrooms: 2, monthlyRent: 950, status: 'occupied', currentTenantId: 'ten_munya' },
  ];

  const tenants: Tenant[] = [
    { id: 'ten_rumbi', fullName: 'Rumbidzai Chikwanda', phone: '+263 77 219 8821', email: 'rumbi@chikwanda.co.zw', propertyId: 'prop_borrowdale', unitId: 'u_bb_1a', leaseStart: '2026-06-01', leaseEnd: '2027-05-31', monthlyRent: 850, status: 'active', portalToken: 'tok_rumbi_1a', autoRemindWhatsapp: true },
    { id: 'ten_farai', fullName: 'Farai Moyo', phone: '+263 77 440 1209', email: 'farai.moyo@gmail.com', propertyId: 'prop_borrowdale', unitId: 'u_bb_1b', leaseStart: '2026-07-01', leaseEnd: '2027-06-30', monthlyRent: 850, status: 'active', portalToken: 'tok_farai_1b', autoRemindWhatsapp: true },
    { id: 'ten_nyasha', fullName: 'Nyasha Dube', phone: '+263 78 302 9912', email: 'nyasha.dube@harare.co.zw', propertyId: 'prop_borrowdale', unitId: 'u_bb_2a', leaseStart: '2026-11-01', leaseEnd: '2027-10-31', monthlyRent: 1150, status: 'notice', portalToken: 'tok_nyasha_2a' },
    { id: 'ten_tafadzwa', fullName: 'Tafadzwa Gumbo', phone: '+263 71 903 1180', email: 'tafadzwa.g@gmail.com', propertyId: 'prop_borrowdale', unitId: 'u_bb_3a', leaseStart: '2026-08-01', leaseEnd: '2027-07-31', monthlyRent: 900, status: 'active', portalToken: 'tok_tafadzwa_3a' },
    { id: 'ten_kudzai', fullName: 'Kudzai Ndlovu', phone: '+263 77 612 0094', email: 'kudzai.ndlovu@econet.co.zw', propertyId: 'prop_avondale', unitId: 'u_av_101', leaseStart: '2026-09-15', leaseEnd: '2027-09-14', monthlyRent: 1350, status: 'active', portalToken: 'tok_kudzai_101' },
    { id: 'ten_rutendo', fullName: 'Rutendo Mashingaidze', phone: '+263 71 334 7761', email: 'rutendo.m@gmail.com', propertyId: 'prop_avondale', unitId: 'u_av_102', leaseStart: '2026-10-01', leaseEnd: '2027-09-30', monthlyRent: 1350, status: 'active', portalToken: 'tok_rutendo_102' },
    { id: 'ten_tinashe', fullName: 'Tinashe Sibanda', phone: '+263 78 502 4412', email: 'tinashe@sibandaarch.co.zw', propertyId: 'prop_avondale', unitId: 'u_av_103', leaseStart: '2026-09-01', leaseEnd: '2028-08-31', monthlyRent: 1650, status: 'active', portalToken: 'tok_tinashe_103' },
    { id: 'ten_tariro', fullName: 'Tariro Chitando', phone: '+263 77 410 9823', email: 'tariro.c@gmail.com', propertyId: 'prop_mtpleasant', unitId: 'u_mp_g1', leaseStart: '2026-05-01', leaseEnd: '2027-04-30', monthlyRent: 950, status: 'active', portalToken: 'tok_tariro_g1' },
    { id: 'ten_munya', fullName: 'Munyaradzi Marufu', phone: '+263 73 118 6405', email: 'm.marufu@uz.ac.zw', propertyId: 'prop_mtpleasant', unitId: 'u_mp_g2', leaseStart: '2026-11-01', leaseEnd: '2027-10-31', monthlyRent: 950, status: 'active', portalToken: 'tok_munya_g2' },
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
    {
      id: 'inv_cur_1',
      month: currentMonth,
      propertyId: 'prop_borrowdale',
      unitId: 'u_bb_1a',
      tenantId: 'ten_rumbi',
      amountDue: 850,
      amountPaid: 400,
      status: 'partial',
      dueDate: daysAgoDate(4),
      payments: [
        {
          id: 'pay_cur_1',
          invoiceId: 'inv_cur_1',
          tenantId: 'ten_rumbi',
          amount: 400,
          method: 'ecocash',
          reference: 'DH-ECO-884120',
          paidAt: daysAgoIso(3),
          receiptNumber: 'RCP-2026-1201',
          gateway: 'dischub',
        },
      ],
    },
    {
      id: 'inv_cur_2',
      month: currentMonth,
      propertyId: 'prop_borrowdale',
      unitId: 'u_bb_1b',
      tenantId: 'ten_farai',
      amountDue: 850,
      amountPaid: 850,
      status: 'paid',
      dueDate: daysAgoDate(1),
      payments: [
        {
          id: 'pay_cur_2',
          invoiceId: 'inv_cur_2',
          tenantId: 'ten_farai',
          amount: 850,
          method: 'innbucks',
          reference: 'DH-INB-884209',
          paidAt: daysAgoIso(2),
          receiptNumber: 'RCP-2026-1202',
          gateway: 'dischub',
        },
      ],
    },
    {
      id: 'inv_cur_3',
      month: currentMonth,
      propertyId: 'prop_borrowdale',
      unitId: 'u_bb_2a',
      tenantId: 'ten_nyasha',
      amountDue: 1150,
      amountPaid: 0,
      status: 'overdue',
      dueDate: daysAgoDate(14),
      lastReminderSentAt: daysAgoIso(2),
      payments: [],
    },
    {
      id: 'inv_cur_4',
      month: currentMonth,
      propertyId: 'prop_borrowdale',
      unitId: 'u_bb_3a',
      tenantId: 'ten_tafadzwa',
      amountDue: 900,
      amountPaid: 0,
      status: 'due',
      dueDate: daysAgoDate(-3),
      payments: [],
    },
    {
      id: 'inv_cur_5',
      month: currentMonth,
      propertyId: 'prop_avondale',
      unitId: 'u_av_101',
      tenantId: 'ten_kudzai',
      amountDue: 1350,
      amountPaid: 1350,
      status: 'paid',
      dueDate: daysAgoDate(1),
      payments: [
        {
          id: 'pay_cur_5',
          invoiceId: 'inv_cur_5',
          tenantId: 'ten_kudzai',
          amount: 1350,
          method: 'omari',
          reference: 'DH-OMR-992841',
          paidAt: daysAgoIso(1),
          receiptNumber: 'RCP-2026-1203',
          gateway: 'dischub',
        },
      ],
    },
    {
      id: 'inv_cur_6',
      month: currentMonth,
      propertyId: 'prop_avondale',
      unitId: 'u_av_102',
      tenantId: 'ten_rutendo',
      amountDue: 1350,
      amountPaid: 0,
      status: 'overdue',
      dueDate: daysAgoDate(11),
      payments: [],
    },
    {
      id: 'inv_cur_7',
      month: currentMonth,
      propertyId: 'prop_avondale',
      unitId: 'u_av_103',
      tenantId: 'ten_tinashe',
      amountDue: 1650,
      amountPaid: 1650,
      status: 'paid',
      dueDate: daysAgoDate(1),
      payments: [
        {
          id: 'pay_cur_7',
          invoiceId: 'inv_cur_7',
          tenantId: 'ten_tinashe',
          amount: 1650,
          method: 'visa_mastercard',
          reference: 'DH-CRD-884315',
          paidAt: daysAgoIso(4),
          receiptNumber: 'RCP-2026-1204',
          gateway: 'dischub',
        },
      ],
    },
    {
      id: 'inv_cur_8',
      month: currentMonth,
      propertyId: 'prop_mtpleasant',
      unitId: 'u_mp_g1',
      tenantId: 'ten_tariro',
      amountDue: 950,
      amountPaid: 950,
      status: 'paid',
      dueDate: daysAgoDate(1),
      payments: [
        {
          id: 'pay_cur_8',
          invoiceId: 'inv_cur_8',
          tenantId: 'ten_tariro',
          amount: 950,
          method: 'zimswitch',
          reference: 'DH-ZIM-554012',
          paidAt: daysAgoIso(5),
          receiptNumber: 'RCP-2026-1205',
          gateway: 'dischub',
        },
      ],
    },
    {
      id: 'inv_cur_9',
      month: currentMonth,
      propertyId: 'prop_mtpleasant',
      unitId: 'u_mp_g2',
      tenantId: 'ten_munya',
      amountDue: 950,
      amountPaid: 0,
      status: 'overdue',
      dueDate: daysAgoDate(36),
      payments: [],
    },
    {
      id: 'inv_prev_1',
      month: prevMonth,
      propertyId: 'prop_borrowdale',
      unitId: 'u_bb_1a',
      tenantId: 'ten_rumbi',
      amountDue: 850,
      amountPaid: 850,
      status: 'paid',
      dueDate: daysAgoDate(32),
      payments: [
        {
          id: 'pay_prev_1',
          invoiceId: 'inv_prev_1',
          tenantId: 'ten_rumbi',
          amount: 850,
          method: 'innbucks',
          reference: 'DH-INB-771204',
          paidAt: daysAgoIso(31),
          receiptNumber: 'RCP-2026-1104',
          gateway: 'dischub',
        },
      ],
    },
    {
      id: 'inv_prev_2',
      month: twoMonthsAgo,
      propertyId: 'prop_borrowdale',
      unitId: 'u_bb_1a',
      tenantId: 'ten_rumbi',
      amountDue: 850,
      amountPaid: 850,
      status: 'paid',
      dueDate: daysAgoDate(62),
      payments: [
        {
          id: 'pay_prev_2',
          invoiceId: 'inv_prev_2',
          tenantId: 'ten_rumbi',
          amount: 850,
          method: 'paynow',
          reference: 'DH-PNW-441098',
          paidAt: daysAgoIso(61),
          receiptNumber: 'RCP-2026-1009',
          gateway: 'dischub',
        },
      ],
    },
  ];

  const vendors: Vendor[] = [
    { id: 'ven_tawanda', name: 'Tawanda Mpofu', company: 'Harare Rapid Plumbing', trade: 'plumbing', phone: '+263 77 605 2210', email: 'dispatch@harareplumbing.co.zw', portalToken: 'vtok_tawanda_plumb' },
    { id: 'ven_blessing', name: 'Blessing Chirwa', company: 'Sparkline Electrical ZW', trade: 'electrical', phone: '+263 78 883 1094', email: 'blessing@sparklinezw.co.zw', portalToken: 'vtok_blessing_elec' },
    { id: 'ven_garikai', name: 'Garikai Shumba', company: 'Apex Roofing & Waterproofing', trade: 'roofing', phone: '+263 77 330 4172', email: 'garikai@apexroofing.co.zw', portalToken: 'vtok_garikai_roof' },
    { id: 'ven_vimbai', name: 'Vimbai Kambarami', company: 'CoolBreeze Aircon & Solar', trade: 'hvac', phone: '+263 71 912 8803', email: 'service@coolbreezezw.co.zw', portalToken: 'vtok_vimbai_hvac' },
  ];

  const tickets: Ticket[] = [
    {
      id: 'tkt_1',
      code: 'LWP-1042',
      propertyId: 'prop_borrowdale',
      unitId: 'u_bb_1a',
      tenantId: 'ten_rumbi',
      vendorId: 'ven_tawanda',
      category: 'plumbing',
      title: 'Kitchen sink P-trap leaking into cabinet',
      description:
        'Water is dripping steadily from the white PVC joint under the double kitchen sink whenever the tap runs. The cabinet floor is damp and starting to swell.',
      urgency: 'high',
      status: 'in_progress',
      photos: [IMG_PLUMBING],
      slaDueAt: hoursFromNowIso(-5),
      createdAt: daysAgoIso(2),
      events: [
        { id: 'ev_1', ticketId: 'tkt_1', actorName: 'Rumbidzai Chikwanda', actorRole: 'tenant', type: 'created', message: 'Logged maintenance issue via tenant portal with 1 photo attached.', createdAt: daysAgoIso(2) },
        { id: 'ev_2', ticketId: 'tkt_1', actorName: 'Chipo Chigumba', actorRole: 'manager', type: 'vendor_assigned', message: 'Assigned to Tawanda Mpofu (Harare Rapid Plumbing).', createdAt: daysAgoIso(1.5) },
        { id: 'ev_3', ticketId: 'tkt_1', actorName: 'Tawanda Mpofu', actorRole: 'vendor', type: 'vendor_accepted', message: 'Accepted job and marked in progress. Picking up 40mm trap seal.', createdAt: daysAgoIso(0.5) },
      ],
    },
    {
      id: 'tkt_2',
      code: 'LWP-1043',
      propertyId: 'prop_avondale',
      unitId: 'u_av_102',
      tenantId: 'ten_rutendo',
      vendorId: 'ven_blessing',
      category: 'electrical',
      title: 'Stove circuit breaker trips on solar inverter',
      description:
        'The 32A stove breaker on the main distribution board trips within 2 minutes of turning on the oven. Rest of the townhouse has power.',
      urgency: 'emergency',
      status: 'assigned',
      photos: [IMG_ELECTRICAL],
      slaDueAt: hoursFromNowIso(-2),
      createdAt: daysAgoIso(1),
      events: [
        { id: 'ev_4', ticketId: 'tkt_2', actorName: 'Rutendo Mashingaidze', actorRole: 'tenant', type: 'created', message: 'Reported emergency breaker trip with photo of distribution board.', createdAt: daysAgoIso(1) },
        { id: 'ev_5', ticketId: 'tkt_2', actorName: 'Chipo Chigumba', actorRole: 'manager', type: 'vendor_assigned', message: 'Assigned to Blessing Chirwa (Sparkline Electrical ZW).', createdAt: daysAgoIso(0.7) },
      ],
    },
    {
      id: 'tkt_3',
      code: 'LWP-1044',
      propertyId: 'prop_borrowdale',
      unitId: 'u_bb_3b',
      vendorId: 'ven_garikai',
      category: 'roofing',
      title: 'Damp plaster stain near living room cornice',
      description:
        'Light brown moisture patch appeared along the north ceiling cornice after last week rainstorm. Needs roof flashing check before repainting.',
      urgency: 'medium',
      status: 'triaged',
      photos: [IMG_CEILING],
      slaDueAt: hoursFromNowIso(28),
      createdAt: daysAgoIso(1),
      events: [
        { id: 'ev_6', ticketId: 'tkt_3', actorName: 'Chipo Chigumba', actorRole: 'manager', type: 'created', message: 'Created inspection ticket during unit turnover walkthrough.', createdAt: daysAgoIso(1) },
      ],
    },
    {
      id: 'tkt_4',
      code: 'LWP-1045',
      propertyId: 'prop_borrowdale',
      unitId: 'u_bb_2a',
      tenantId: 'ten_nyasha',
      vendorId: 'ven_tawanda',
      category: 'plumbing',
      title: 'Low hot water pressure from solar geyser',
      description: 'Solar geyser heats up normally, but hot water pressure in the main shower has dropped noticeably over the past 3 days.',
      urgency: 'medium',
      status: 'assigned',
      photos: [],
      slaDueAt: hoursFromNowIso(42),
      createdAt: daysAgoIso(0.5),
      events: [
        { id: 'ev_7', ticketId: 'tkt_4', actorName: 'Nyasha Dube', actorRole: 'tenant', type: 'created', message: 'Submitted via tenant portal.', createdAt: daysAgoIso(0.5) },
        { id: 'ev_8', ticketId: 'tkt_4', actorName: 'Chipo Chigumba', actorRole: 'manager', type: 'vendor_assigned', message: 'Assigned to Tawanda Mpofu (Harare Rapid Plumbing).', createdAt: daysAgoIso(0.3) },
      ],
    },
    {
      id: 'tkt_5',
      code: 'LWP-1046',
      propertyId: 'prop_mtpleasant',
      unitId: 'u_mp_g1',
      tenantId: 'ten_tariro',
      category: 'security',
      title: 'Electric gate intercom keypad unresponsive',
      description: 'Number 4 and 7 keys on the front gate keypad no longer register when guests try to buzz Garden Suite G1.',
      urgency: 'low',
      status: 'new',
      photos: [],
      slaDueAt: hoursFromNowIso(96),
      createdAt: daysAgoIso(0.2),
      events: [
        { id: 'ev_9', ticketId: 'tkt_5', actorName: 'Tariro Chitando', actorRole: 'tenant', type: 'created', message: 'Logged via tenant portal.', createdAt: daysAgoIso(0.2) },
      ],
    },
    {
      id: 'tkt_6',
      code: 'LWP-1039',
      propertyId: 'prop_borrowdale',
      unitId: 'u_bb_1a',
      tenantId: 'ten_rumbi',
      vendorId: 'ven_vimbai',
      category: 'hvac',
      title: 'Bedroom split-unit AC filter service',
      description: 'Annual filter cleaning and refrigerant top-up ahead of summer heat.',
      urgency: 'low',
      status: 'resolved',
      photos: [],
      slaDueAt: daysAgoIso(6),
      createdAt: daysAgoIso(10),
      resolvedAt: daysAgoIso(7),
      costAmount: 110,
      events: [
        { id: 'ev_10', ticketId: 'tkt_6', actorName: 'Rumbidzai Chikwanda', actorRole: 'tenant', type: 'created', message: 'Requested routine AC service.', createdAt: daysAgoIso(10) },
        { id: 'ev_11', ticketId: 'tkt_6', actorName: 'Vimbai Kambarami', actorRole: 'vendor', type: 'status_changed', message: 'Cleaned coils, flushed drain line, tested cooling at 18°C. Logged cost $110.00.', createdAt: daysAgoIso(7) },
      ],
    },
    {
      id: 'tkt_7',
      code: 'LWP-1035',
      propertyId: 'prop_avondale',
      unitId: 'u_av_101',
      tenantId: 'ten_kudzai',
      vendorId: 'ven_tawanda',
      category: 'plumbing',
      title: 'Replaced garden tap washer and vacuum breaker',
      description: 'Exterior courtyard tap was weeping continuously.',
      urgency: 'low',
      status: 'closed',
      photos: [],
      slaDueAt: daysAgoIso(12),
      createdAt: daysAgoIso(16),
      resolvedAt: daysAgoIso(14),
      costAmount: 75,
      events: [
        { id: 'ev_12', ticketId: 'tkt_7', actorName: 'Tawanda Mpofu', actorRole: 'vendor', type: 'status_changed', message: 'Fitted brass tap head and tested under pressure.', createdAt: daysAgoIso(14) },
      ],
    },
  ];

  const statements: OwnerStatement[] = [
    { id: 'stmt_1', month: currentMonth, propertyId: 'prop_borrowdale', propertyName: 'Borrowdale Brook Villas', ownerName: 'Chikomo & Sons Holdings', collected: 1250, outstanding: 2500, maintenanceSpend: 110, managementFee: 125, netPayable: 1015, generatedAt: daysAgoIso(1), unitCount: 6 },
    { id: 'stmt_2', month: currentMonth, propertyId: 'prop_avondale', propertyName: 'Avondale Gardens', ownerName: 'Rufaro Property Trust', collected: 3000, outstanding: 1350, maintenanceSpend: 75, managementFee: 300, netPayable: 2625, generatedAt: daysAgoIso(1), unitCount: 4 },
    { id: 'stmt_3', month: currentMonth, propertyId: 'prop_mtpleasant', propertyName: 'Mount Pleasant Mews', ownerName: 'Tendai Nyoni', collected: 950, outstanding: 950, maintenanceSpend: 0, managementFee: 95, netPayable: 855, generatedAt: daysAgoIso(1), unitCount: 2 },
  ];

  const notices: PropertyNotice[] = [
    {
      id: 'not_1',
      propertyId: 'prop_borrowdale',
      title: 'Borehole & JoJo booster pump service — Saturday 09:00',
      body: 'Scheduled 45-minute flush of the courtyard borehole pressure pump this Saturday morning. Tank supply remains connected, though upper floor pressure may dip briefly.',
      category: 'water_power',
      publishedAt: daysAgoIso(1),
      authorName: 'Chipo Chigumba',
    },
    {
      id: 'not_2',
      propertyId: 'prop_borrowdale',
      title: 'Monthly pedestrian gate intercom pin rotated',
      body: 'Your updated visitor intercom pin for December is 4819#. Please do not share the main access code with delivery riders outside business hours.',
      category: 'security',
      publishedAt: daysAgoIso(4),
      authorName: 'Zambezi Security Desk',
    },
    {
      id: 'not_3',
      propertyId: 'prop_borrowdale',
      title: 'Zero-fee local payments now live via DiscHub',
      body: 'You can now settle rent directly from this portal using EcoCash, InnBucks, O\'mari, ZimSwitch, Paynow, or bank card with instant PDF receipt issuance.',
      category: 'billing',
      publishedAt: daysAgoIso(7),
      authorName: 'Tatenda Mutasa',
    },
  ];

  const messages: TenantMessage[] = [
    {
      id: 'msg_1',
      tenantId: 'ten_rumbi',
      senderName: 'Chipo Chigumba',
      senderRole: 'manager',
      body: 'Hi Rumbi, Tawanda from Harare Rapid Plumbing is scheduled to finish the kitchen P-trap seal replacement today at 14:30. Let us know if the gate needs to be buzzed.',
      createdAt: daysAgoIso(0.4),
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
    notices,
    messages,
  };
}

function createMsasaWorkspace(): LolwapaState {
  const currentMonth = getCurrentMonthKey();
  const org: Organization = {
    id: 'org_msasa',
    name: 'Msasa Urban Living',
    slug: 'msasa-living',
    customDomain: 'residents.msasaliving.co.zw',
    timezone: 'Africa/Harare',
    currency: 'USD',
    brandColor: '#1D4ED8',
    logoUrl: '',
    plan: 'growth',
    status: 'active',
    unitQuota: 80,
    adminEmail: 'kudzai@msasaliving.co.zw',
    dischubMerchantId: 'DH-ZW-91042',
    enabledPaymentRails: ['ecocash', 'innbucks', 'omari', 'zimswitch', 'paynow'],
    createdAt: daysAgoIso(190),
  };

  const propId = 'prop_msasa_cbd';
  const units: Unit[] = [
    { id: 'u_msa_1', propertyId: propId, label: 'Loft 401', bedrooms: 2, monthlyRent: 950, status: 'occupied', currentTenantId: 'ten_msa_1' },
    { id: 'u_msa_2', propertyId: propId, label: 'Loft 402', bedrooms: 2, monthlyRent: 950, status: 'occupied', currentTenantId: 'ten_msa_2' },
    { id: 'u_msa_3', propertyId: propId, label: 'Penthouse 501', bedrooms: 3, monthlyRent: 1650, status: 'occupied', currentTenantId: 'ten_msa_3' },
    { id: 'u_msa_4', propertyId: propId, label: 'Studio 204', bedrooms: 1, monthlyRent: 620, status: 'vacant' },
  ];
  const tenants: Tenant[] = [
    { id: 'ten_msa_1', fullName: 'Munashe Banda', phone: '+263 77 304 1190', email: 'munashe.banda@gmail.com', propertyId: propId, unitId: 'u_msa_1', leaseStart: '2026-02-01', leaseEnd: '2027-01-31', monthlyRent: 950, status: 'active', portalToken: 'tok_msa_401' },
    { id: 'ten_msa_2', fullName: 'Tapiwa Mapfumo', phone: '+263 78 802 4401', email: 'tapiwa@cbz.co.zw', propertyId: propId, unitId: 'u_msa_2', leaseStart: '2026-03-01', leaseEnd: '2027-02-28', monthlyRent: 950, status: 'active', portalToken: 'tok_msa_402' },
    { id: 'ten_msa_3', fullName: 'Fadzai Mukono', phone: '+263 71 510 2290', email: 'fadzai@mukonolaw.co.zw', propertyId: propId, unitId: 'u_msa_3', leaseStart: '2026-12-01', leaseEnd: '2027-11-30', monthlyRent: 1650, status: 'active', portalToken: 'tok_msa_501' },
  ];

  return {
    settings: {
      org,
      reminders: defaultReminders(),
      slas: defaultSlas(),
      team: [
        { id: 'tm_msa_1', name: 'Kudzai Chikwanha', email: org.adminEmail, role: 'owner', status: 'active', invitedAt: daysAgoIso(190) },
      ],
    },
    properties: [
      {
        id: propId,
        name: 'Samora Skyline Lofts',
        address: '45 Samora Machel Ave, CBD, Harare',
        ownerName: 'Msasa REIT Partners',
        ownerEmail: 'ops@msasareit.co.zw',
        imageUrl: IMG_ESTATE,
        createdAt: daysAgoIso(190),
      },
    ],
    units,
    leases: tenants.map((t, idx) => ({
      id: `lease_msa_${idx}`,
      unitId: t.unitId,
      propertyId: t.propertyId,
      tenantId: t.id,
      startDate: t.leaseStart,
      endDate: t.leaseEnd,
      monthlyRent: t.monthlyRent,
      depositAmount: t.monthlyRent,
      status: 'active',
    })),
    tenants,
    invoices: [
      {
        id: 'inv_msa_1',
        month: currentMonth,
        propertyId: propId,
        unitId: 'u_msa_1',
        tenantId: 'ten_msa_1',
        amountDue: 950,
        amountPaid: 950,
        status: 'paid',
        dueDate: daysAgoDate(2),
        payments: [
          { id: 'pay_msa_1', invoiceId: 'inv_msa_1', tenantId: 'ten_msa_1', amount: 950, method: 'ecocash', reference: 'DH-ECO-551920', paidAt: daysAgoIso(2), receiptNumber: 'RCP-MSA-01', gateway: 'dischub' },
        ],
      },
      {
        id: 'inv_msa_2',
        month: currentMonth,
        propertyId: propId,
        unitId: 'u_msa_2',
        tenantId: 'ten_msa_2',
        amountDue: 950,
        amountPaid: 950,
        status: 'paid',
        dueDate: daysAgoDate(2),
        payments: [
          { id: 'pay_msa_2', invoiceId: 'inv_msa_2', tenantId: 'ten_msa_2', amount: 950, method: 'zimswitch', reference: 'DH-ZIM-551999', paidAt: daysAgoIso(1), receiptNumber: 'RCP-MSA-02', gateway: 'dischub' },
        ],
      },
      {
        id: 'inv_msa_3',
        month: currentMonth,
        propertyId: propId,
        unitId: 'u_msa_3',
        tenantId: 'ten_msa_3',
        amountDue: 1650,
        amountPaid: 0,
        status: 'overdue',
        dueDate: daysAgoDate(9),
        payments: [],
      },
    ],
    tickets: [
      {
        id: 'tkt_msa_1',
        code: 'MSA-201',
        propertyId: propId,
        unitId: 'u_msa_3',
        tenantId: 'ten_msa_3',
        category: 'hvac',
        title: 'Living room ducted aircon thermostat reset',
        description: 'Wall thermostat displays E4 fault after ZESA power surge.',
        urgency: 'high',
        status: 'new',
        photos: [],
        slaDueAt: hoursFromNowIso(14),
        createdAt: daysAgoIso(0.5),
        events: [
          { id: 'ev_msa_1', ticketId: 'tkt_msa_1', actorName: 'Fadzai Mukono', actorRole: 'tenant', type: 'created', message: 'Reported via tenant portal.', createdAt: daysAgoIso(0.5) },
        ],
      },
    ],
    vendors: [
      { id: 'ven_msa_1', name: 'Blessing Chirwa', company: 'Sparkline Electrical ZW', trade: 'electrical', phone: '+263 78 883 1094', email: 'blessing@sparklinezw.co.zw', portalToken: 'vtok_msa_elec' },
    ],
    statements: [],
    notices: [],
    messages: [],
  };
}

function createMatoposWorkspace(): LolwapaState {
  const currentMonth = getCurrentMonthKey();
  const org: Organization = {
    id: 'org_matopos',
    name: 'Matopos Heritage Estates',
    slug: 'matopos-estates',
    customDomain: 'rent.matoposestates.co.zw',
    timezone: 'Africa/Harare',
    currency: 'ZWG',
    brandColor: '#7C3AED',
    logoUrl: '',
    plan: 'growth',
    status: 'active',
    unitQuota: 120,
    adminEmail: 'nomsa@matoposestates.co.zw',
    dischubMerchantId: 'DH-ZW-55310',
    enabledPaymentRails: ['ecocash', 'zimswitch', 'paynow', 'omari', 'innbucks'],
    createdAt: daysAgoIso(125),
  };

  const propId = 'prop_mat_suburbs';
  const units: Unit[] = [
    { id: 'u_mat_1', propertyId: propId, label: 'Townhouse 1', bedrooms: 4, monthlyRent: 28500, status: 'occupied', currentTenantId: 'ten_mat_1' },
    { id: 'u_mat_2', propertyId: propId, label: 'Townhouse 2', bedrooms: 3, monthlyRent: 22400, status: 'occupied', currentTenantId: 'ten_mat_2' },
    { id: 'u_mat_3', propertyId: propId, label: 'Townhouse 3', bedrooms: 3, monthlyRent: 22400, status: 'occupied', currentTenantId: 'ten_mat_3' },
  ];
  const tenants: Tenant[] = [
    { id: 'ten_mat_1', fullName: 'Thabani Ncube', phone: '+263 77 219 4421', email: 'thabani@ncube.co.zw', propertyId: propId, unitId: 'u_mat_1', leaseStart: '2026-07-01', leaseEnd: '2027-06-30', monthlyRent: 28500, status: 'active', portalToken: 'tok_mat_t1' },
    { id: 'ten_mat_2', fullName: 'Sithembiso Ndlovu', phone: '+263 77 440 7709', email: 'sithembiso@gmail.com', propertyId: propId, unitId: 'u_mat_2', leaseStart: '2026-04-01', leaseEnd: '2027-03-31', monthlyRent: 22400, status: 'active', portalToken: 'tok_mat_t2' },
    { id: 'ten_mat_3', fullName: 'Bongani Khumalo', phone: '+263 78 302 1112', email: 'bongani@bulawayo.co.zw', propertyId: propId, unitId: 'u_mat_3', leaseStart: '2026-05-01', leaseEnd: '2027-04-30', monthlyRent: 22400, status: 'active', portalToken: 'tok_mat_t3' },
  ];

  return {
    settings: {
      org,
      reminders: defaultReminders(),
      slas: defaultSlas(),
      team: [
        { id: 'tm_mat_1', name: 'Nomsa Sibanda', email: org.adminEmail, role: 'owner', status: 'active', invitedAt: daysAgoIso(125) },
      ],
    },
    properties: [
      {
        id: propId,
        name: 'Suburbs Courtyard',
        address: '12 Cecil Avenue, Suburbs, Bulawayo',
        ownerName: 'Matopos Holdings Pvt Ltd',
        ownerEmail: 'board@matoposholdings.co.zw',
        imageUrl: IMG_PHAKALANE,
        createdAt: daysAgoIso(125),
      },
    ],
    units,
    leases: tenants.map((t, idx) => ({
      id: `lease_mat_${idx}`,
      unitId: t.unitId,
      propertyId: t.propertyId,
      tenantId: t.id,
      startDate: t.leaseStart,
      endDate: t.leaseEnd,
      monthlyRent: t.monthlyRent,
      depositAmount: t.monthlyRent,
      status: 'active',
    })),
    tenants,
    invoices: [
      {
        id: 'inv_mat_1',
        month: currentMonth,
        propertyId: propId,
        unitId: 'u_mat_1',
        tenantId: 'ten_mat_1',
        amountDue: 28500,
        amountPaid: 28500,
        status: 'paid',
        dueDate: daysAgoDate(2),
        payments: [
          { id: 'pay_mat_1', invoiceId: 'inv_mat_1', tenantId: 'ten_mat_1', amount: 28500, method: 'ecocash', reference: 'DH-ECO-22104', paidAt: daysAgoIso(2), receiptNumber: 'RCP-MAT-01', gateway: 'dischub' },
        ],
      },
      {
        id: 'inv_mat_2',
        month: currentMonth,
        propertyId: propId,
        unitId: 'u_mat_2',
        tenantId: 'ten_mat_2',
        amountDue: 22400,
        amountPaid: 22400,
        status: 'paid',
        dueDate: daysAgoDate(2),
        payments: [
          { id: 'pay_mat_2', invoiceId: 'inv_mat_2', tenantId: 'ten_mat_2', amount: 22400, method: 'paynow', reference: 'DH-PNW-22109', paidAt: daysAgoIso(1), receiptNumber: 'RCP-MAT-02', gateway: 'dischub' },
        ],
      },
      {
        id: 'inv_mat_3',
        month: currentMonth,
        propertyId: propId,
        unitId: 'u_mat_3',
        tenantId: 'ten_mat_3',
        amountDue: 22400,
        amountPaid: 0,
        status: 'due',
        dueDate: daysAgoDate(-2),
        payments: [],
      },
    ],
    tickets: [],
    vendors: [],
    statements: [],
    notices: [],
    messages: [],
  };
}

function createVicFallsWorkspace(): LolwapaState {
  const org: Organization = {
    id: 'org_vicfalls',
    name: 'Victoria Falls Lodge Group',
    slug: 'vicfalls-lodges',
    customDomain: 'portal.vicfallslodges.co.zw',
    timezone: 'Africa/Harare',
    currency: 'USD',
    brandColor: '#B45309',
    logoUrl: '',
    plan: 'starter',
    status: 'trial',
    unitQuota: 40,
    adminEmail: 'dumisani@vicfallslodges.co.zw',
    dischubMerchantId: 'DH-ZW-11904',
    enabledPaymentRails: ['ecocash', 'innbucks', 'paynow', 'visa_mastercard'],
    createdAt: daysAgoIso(12),
  };

  return {
    settings: {
      org,
      reminders: defaultReminders(),
      slas: defaultSlas(),
      team: [
        { id: 'tm_vf_1', name: 'Dumisani Nkomo', email: org.adminEmail, role: 'owner', status: 'active', invitedAt: daysAgoIso(12) },
      ],
    },
    properties: [
      {
        id: 'prop_vf_1',
        name: 'Zambezi River Suites',
        address: '88 Courtney Selous Crescent, Victoria Falls',
        ownerName: 'Falls Horizon Capital',
        ownerEmail: 'assets@fallshorizon.co.zw',
        imageUrl: IMG_KGALE,
        createdAt: daysAgoIso(12),
      },
    ],
    units: [
      { id: 'u_vf_1', propertyId: 'prop_vf_1', label: 'Suite 101', bedrooms: 2, monthlyRent: 1200, status: 'vacant' },
      { id: 'u_vf_2', propertyId: 'prop_vf_1', label: 'Suite 102', bedrooms: 2, monthlyRent: 1200, status: 'vacant' },
    ],
    leases: [],
    tenants: [],
    invoices: [],
    tickets: [],
    vendors: [],
    statements: [],
    notices: [],
    messages: [],
  };
}

function createInitialPlatformSeed(): MultiTenantPlatformState {
  const zambezi = createZambeziCrestWorkspace();
  const msasa = createMsasaWorkspace();
  const matopos = createMatoposWorkspace();
  const vicfalls = createVicFallsWorkspace();

  return {
    activeOrgId: zambezi.settings.org.id,
    platformFeeRate: 1.5,
    workspaces: {
      [zambezi.settings.org.id]: zambezi,
      [msasa.settings.org.id]: msasa,
      [matopos.settings.org.id]: matopos,
      [vicfalls.settings.org.id]: vicfalls,
    },
    auditLog: [
      {
        id: 'aud_1',
        timestamp: daysAgoIso(0.2),
        actor: 'Super Admin',
        action: 'Enabled EcoCash, InnBucks, O\'mari & ZimSwitch local rails via DiscHub Gateway',
        targetOrgName: 'Zambezi Crest Properties',
        category: 'gateway',
      },
      {
        id: 'aud_2',
        timestamp: daysAgoIso(2),
        actor: 'Super Admin',
        action: 'Upgraded unit quota from 80 to 120 units (Growth plan · ZWG billing)',
        targetOrgName: 'Matopos Heritage Estates',
        category: 'billing',
      },
      {
        id: 'aud_3',
        timestamp: daysAgoIso(12),
        actor: 'Super Admin',
        action: 'Provisioned isolated tenant workspace vicfalls-lodges.lolwapa.app',
        targetOrgName: 'Victoria Falls Lodge Group',
        category: 'provisioning',
      },
    ],
  };
}

// Simulated DiscHub Payment session tracker
interface DiscHubSession {
  ref: string;
  orgId: string;
  token: string;
  amount: number;
  paymentRail: DiscHubLocalRail;
  payerAccount?: string;
  createdAt: number;
  pollCount: number;
  desiredOutcome: 'paid' | 'failed';
  settled: boolean;
  receiptNumber?: string;
}

const dischubSessions = new Map<string, DiscHubSession>();

let qaConfig: QaConfig = {
  simulateError: false,
  emptyMode: false,
};

const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((fn) => fn());
}

function loadPlatformState(): MultiTenantPlatformState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as MultiTenantPlatformState;
      if (parsed && parsed.workspaces && parsed.activeOrgId && parsed.workspaces[parsed.activeOrgId]) {
        return parsed;
      }
    }
  } catch {
    // fallback to seed
  }
  const seed = createInitialPlatformSeed();
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
  } catch {
    // ignore storage quota
  }
  return seed;
}

let platform: MultiTenantPlatformState = loadPlatformState();

function savePlatform(next: MultiTenantPlatformState) {
  platform = next;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  notify();
}

function getActiveWorkspace(): LolwapaState {
  return (
    platform.workspaces[platform.activeOrgId] ??
    Object.values(platform.workspaces)[0]
  );
}

function updateActiveWorkspace(updater: (ws: LolwapaState) => LolwapaState) {
  const id = platform.activeOrgId;
  const current = getActiveWorkspace();
  const nextWs = updater(current);
  savePlatform({
    ...platform,
    workspaces: {
      ...platform.workspaces,
      [id]: nextWs,
    },
  });
}

function updateWorkspaceById(orgId: string, updater: (ws: LolwapaState) => LolwapaState) {
  const current = platform.workspaces[orgId];
  if (!current) return;
  savePlatform({
    ...platform,
    workspaces: {
      ...platform.workspaces,
      [orgId]: updater(current),
    },
  });
}

function getEffectiveState(): LolwapaState {
  const ws = getActiveWorkspace();
  if (qaConfig.emptyMode) {
    return {
      settings: ws.settings,
      properties: [],
      units: [],
      leases: [],
      tenants: [],
      invoices: [],
      tickets: [],
      vendors: [],
      statements: [],
      notices: [],
      messages: [],
    };
  }
  return ws;
}

function findTenantWorkspace(token: string): { orgId: string; ws: LolwapaState; tenant: Tenant } | null {
  const normalizedToken = token === 'tok_thabo_1a' ? 'tok_rumbi_1a' : token;
  for (const [orgId, ws] of Object.entries(platform.workspaces)) {
    const tenant = ws.tenants.find((t) => t.portalToken === normalizedToken);
    if (tenant) return { orgId, ws, tenant };
  }
  return null;
}

function findVendorWorkspace(token: string): { orgId: string; ws: LolwapaState; vendor: Vendor } | null {
  const normalizedToken = token === 'vtok_kagiso_plumb' ? 'vtok_tawanda_plumb' : token;
  for (const [orgId, ws] of Object.entries(platform.workspaces)) {
    const vendor = ws.vendors.find((v) => v.portalToken === normalizedToken);
    if (vendor) return { orgId, ws, vendor };
  }
  return null;
}

async function simulateNetwork(ms = 200, allowFail = true): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
  if (allowFail && qaConfig.simulateError) {
    throw new Error(
      'Server rejected request (simulated network error). Turn off Error Simulation in QA tools or try again.'
    );
  }
}

function generateId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

// Build a valid minimal PDF binary for statements, receipts, lease agreements & house rules
function buildSimplePdfBlob(title: string, lines: string[]): Blob {
  const escapePdf = (s: string) =>
    s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  const textCommands = [
    'BT',
    '/F1 15 Tf',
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
  objects.push(
    `4 0 obj << /Length ${textCommands.length} >> stream\n${textCommands}\nendstream endobj`
  );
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

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export const lolwapaApi = {
  subscribe(fn: () => void): () => void {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },

  getSnapshot(): LolwapaState {
    return getEffectiveState();
  },

  getOrganizationsList(): Organization[] {
    return Object.values(platform.workspaces).map((ws) => ws.settings.org);
  },

  getActiveOrgId(): string {
    return platform.activeOrgId;
  },

  switchActiveOrganization(orgId: string): Organization {
    const ws = platform.workspaces[orgId];
    if (!ws) throw new Error('Organization workspace not found.');
    savePlatform({ ...platform, activeOrgId: orgId });
    return ws.settings.org;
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
    savePlatform(createInitialPlatformSeed());
  },

  // --- SUPER ADMIN MULTI-TENANT CONSOLE ---
  async getSuperAdminOverview(): Promise<SuperAdminOverview> {
    await simulateNetwork(180, false);
    const curMonth = getCurrentMonthKey();

    const organizations: TenantOrganizationSummary[] = Object.values(platform.workspaces).map(
      (ws) => {
        const monthInvs = ws.invoices.filter((i) => i.month === curMonth);
        const monthlyGmv = monthInvs.reduce((acc, i) => acc + i.amountPaid, 0);
        const openTicketsCount = ws.tickets.filter(
          (t) => t.status !== 'resolved' && t.status !== 'closed'
        ).length;

        return {
          ...ws.settings.org,
          propertiesCount: ws.properties.length,
          unitsUsed: ws.units.length,
          activeTenantsCount: ws.tenants.filter((t) => t.status !== 'past').length,
          monthlyGmv,
          openTicketsCount,
        };
      }
    );

    const toUsdMultiplier: Record<CurrencyCode, number> = {
      USD: 1,
      ZWG: 1 / 26,
      ZAR: 1 / 18.2,
      BWP: 1 / 13.5,
    };

    return {
      activeOrgId: platform.activeOrgId,
      totalOrgs: organizations.length,
      activeOrgs: organizations.filter((o) => o.status === 'active').length,
      totalUnits: organizations.reduce((acc, o) => acc + o.unitsUsed, 0),
      totalProperties: organizations.reduce((acc, o) => acc + o.propertiesCount, 0),
      monthlyPlatformGmv: organizations.reduce(
        (acc, o) => acc + Math.round(o.monthlyGmv * (toUsdMultiplier[o.currency] ?? 1)),
        0
      ),
      platformFeeRate: platform.platformFeeRate,
      organizations,
      auditLog: platform.auditLog,
    };
  },

  async createOrganization(input: {
    name: string;
    slug: string;
    customDomain?: string;
    currency: CurrencyCode;
    timezone: string;
    brandColor: string;
    plan: SubscriptionPlan;
    unitQuota: number;
    adminEmail: string;
    enabledPaymentRails: DiscHubLocalRail[];
  }): Promise<Organization> {
    await simulateNetwork(280);
    const slugClean = input.slug.trim().toLowerCase();
    const existing = Object.values(platform.workspaces).find(
      (ws) => ws.settings.org.slug === slugClean
    );
    if (existing) {
      throw new Error(`Subdomain "${slugClean}.lolwapa.app" is already taken. Choose another slug.`);
    }

    const orgId = generateId('org');
    const org: Organization = {
      id: orgId,
      name: input.name.trim(),
      slug: slugClean,
      customDomain: input.customDomain?.trim() || `${slugClean}.lolwapa.app`,
      timezone: input.timezone,
      currency: input.currency,
      brandColor: input.brandColor,
      plan: input.plan,
      status: 'active',
      unitQuota: input.unitQuota,
      adminEmail: input.adminEmail.trim(),
      dischubMerchantId: `DH-${input.currency.slice(0, 2)}-${Math.floor(10000 + Math.random() * 89999)}`,
      enabledPaymentRails:
        input.enabledPaymentRails.length > 0 ? input.enabledPaymentRails : [...ALL_DISCHUB_RAILS],
      createdAt: new Date().toISOString(),
    };

    const newWorkspace: LolwapaState = {
      settings: {
        org,
        reminders: defaultReminders(),
        slas: defaultSlas(),
        team: [
          {
            id: generateId('tm'),
            name: `${org.name} Admin`,
            email: org.adminEmail,
            role: 'owner',
            status: 'active',
            invitedAt: new Date().toISOString(),
          },
        ],
      },
      properties: [],
      units: [],
      leases: [],
      tenants: [],
      invoices: [],
      tickets: [],
      vendors: [],
      statements: [],
      notices: [],
      messages: [],
    };

    const auditEvent: PlatformAuditEvent = {
      id: generateId('aud'),
      timestamp: new Date().toISOString(),
      actor: 'Super Admin',
      action: `Provisioned multi-tenant workspace (${org.slug}.lolwapa.app) on ${org.plan} plan with ${org.enabledPaymentRails.length} DiscHub rails`,
      targetOrgName: org.name,
      category: 'provisioning',
    };

    savePlatform({
      ...platform,
      workspaces: {
        ...platform.workspaces,
        [orgId]: newWorkspace,
      },
      auditLog: [auditEvent, ...platform.auditLog],
    });

    return org;
  },

  async updateOrganizationAdmin(
    orgId: string,
    patch: Partial<{
      plan: SubscriptionPlan;
      status: OrgStatus;
      unitQuota: number;
      brandColor: string;
      customDomain: string;
      enabledPaymentRails: DiscHubLocalRail[];
    }>
  ): Promise<Organization> {
    await simulateNetwork(220);
    const ws = platform.workspaces[orgId];
    if (!ws) throw new Error('Organization workspace not found.');
    const updatedOrg: Organization = { ...ws.settings.org, ...patch };
    const summaryParts: string[] = [];
    if (patch.status) summaryParts.push(`status -> ${patch.status}`);
    if (patch.plan) summaryParts.push(`plan -> ${patch.plan}`);
    if (patch.unitQuota) summaryParts.push(`quota -> ${patch.unitQuota} units`);
    if (patch.enabledPaymentRails)
      summaryParts.push(`${patch.enabledPaymentRails.length} DiscHub rails active`);

    const auditEvent: PlatformAuditEvent = {
      id: generateId('aud'),
      timestamp: new Date().toISOString(),
      actor: 'Super Admin',
      action: `Updated organization configuration (${summaryParts.join(', ') || 'branding'})`,
      targetOrgName: updatedOrg.name,
      category: patch.enabledPaymentRails ? 'gateway' : patch.status ? 'security' : 'billing',
    };

    savePlatform({
      ...platform,
      workspaces: {
        ...platform.workspaces,
        [orgId]: {
          ...ws,
          settings: {
            ...ws.settings,
            org: updatedOrg,
          },
        },
      },
      auditLog: [auditEvent, ...platform.auditLog],
    });

    return updatedOrg;
  },

  async updatePlatformFeeRate(rate: number): Promise<number> {
    await simulateNetwork(180);
    const auditEvent: PlatformAuditEvent = {
      id: generateId('aud'),
      timestamp: new Date().toISOString(),
      actor: 'Super Admin',
      action: `Updated global DiscHub settlement fee rate to ${rate.toFixed(2)}%`,
      targetOrgName: 'All Organizations',
      category: 'gateway',
    };
    savePlatform({
      ...platform,
      platformFeeRate: rate,
      auditLog: [auditEvent, ...platform.auditLog],
    });
    return rate;
  },

  // --- DASHBOARD ---
  async getDashboardSummary(): Promise<DashboardSummary> {
    await simulateNetwork(180, false);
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

    const sevenDaysMs = 7 * 86400000;
    const now = Date.now();
    const allPayments = s.invoices.flatMap((i) => i.payments);
    const recentPayments = allPayments.filter(
      (p) => now - new Date(p.paidAt).getTime() <= sevenDaysMs
    );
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

    const unpaidInvoices = s.invoices.filter(
      (i) =>
        i.status === 'overdue' ||
        i.status === 'partial' ||
        (i.status === 'due' && getDaysOverdue(i.dueDate) > 0)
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
    await simulateNetwork(160, false);
    const s = getEffectiveState();
    return { properties: s.properties, units: s.units, tickets: s.tickets };
  },

  async getPropertyDetail(id: string): Promise<{
    property: Property | null;
    units: Unit[];
    tenants: Tenant[];
    tickets: Ticket[];
  }> {
    await simulateNetwork(160, false);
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
    await simulateNetwork(240);
    if (qaConfig.emptyMode) {
      qaConfig = { ...qaConfig, emptyMode: false };
      updateActiveWorkspace((ws) => ({
        ...ws,
        properties: [],
        units: [],
        leases: [],
        tenants: [],
        invoices: [],
        tickets: [],
        statements: [],
      }));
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
    updateActiveWorkspace((ws) => ({
      ...ws,
      properties: [prop, ...ws.properties],
      units: [...newUnits, ...ws.units],
    }));
    return prop;
  },

  async updateUnit(
    unitId: string,
    patch: { label: string; monthlyRent: number; status: UnitStatus; bedrooms: number }
  ): Promise<Unit> {
    await simulateNetwork(200);
    const ws = getActiveWorkspace();
    let updated: Unit | null = null;
    const units = ws.units.map((u) => {
      if (u.id === unitId) {
        updated = { ...u, ...patch };
        return updated;
      }
      return u;
    });
    if (!updated) throw new Error('Unit not found. Refresh the page and try again.');
    updateActiveWorkspace((cur) => ({ ...cur, units }));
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
    await simulateNetwork(240);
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
    updateActiveWorkspace((ws) => ({
      ...ws,
      units: ws.units.map((u) =>
        u.id === input.unitId
          ? {
              ...u,
              status: 'occupied' as UnitStatus,
              currentTenantId: tenant.id,
              monthlyRent: input.monthlyRent,
            }
          : u
      ),
      tenants: [tenant, ...ws.tenants],
      leases: [lease, ...ws.leases],
    }));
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
    await simulateNetwork(160, false);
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

  async commitCsvImport(
    rows: CsvImportRow[]
  ): Promise<{ imported: number; overwritten: number; skipped: number }> {
    await simulateNetwork(280);
    const ws = getActiveWorkspace();
    let imported = 0;
    let overwritten = 0;
    let skipped = 0;

    let nextTenants = [...ws.tenants];
    let nextUnits = [...ws.units];
    let nextLeases = [...ws.leases];

    for (const row of rows) {
      if (row.resolution === 'skip') {
        skipped += 1;
        continue;
      }
      const prop =
        ws.properties.find((p) => p.name.toLowerCase() === row.propertyName.toLowerCase()) ??
        ws.properties[0];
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

    updateActiveWorkspace((cur) => ({
      ...cur,
      tenants: nextTenants,
      units: nextUnits,
      leases: nextLeases,
    }));
    return { imported, overwritten, skipped };
  },

  async sendBulkRentLinks(tenantIds: string[]): Promise<{ sentCount: number }> {
    await simulateNetwork(220);
    return { sentCount: tenantIds.length };
  },

  // --- RENT & INVOICES ---
  async listRentData(month: string): Promise<{
    invoices: RentInvoice[];
    tenants: Tenant[];
    units: Unit[];
    properties: Property[];
  }> {
    await simulateNetwork(160, false);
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
    await simulateNetwork(260);
    const ws = getActiveWorkspace();
    const activeTenants = ws.tenants.filter((t) => t.status !== 'past');
    const existingForMonth = ws.invoices.filter((i) => i.month === month);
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
      updateActiveWorkspace((cur) => ({
        ...cur,
        invoices: [...createdInvoices, ...cur.invoices],
      }));
    }

    return {
      created: createdInvoices.length,
      skippedExisting: activeTenants.length - createdInvoices.length,
      createdInvoices,
    };
  },

  async recordPayment(
    invoiceId: string,
    input: { amount: number; method: PaymentMethod; reference: string; proofUrl?: string },
    targetOrgId?: string
  ): Promise<RentInvoice> {
    await simulateNetwork(220);
    const orgId = targetOrgId ?? platform.activeOrgId;
    const ws = platform.workspaces[orgId];
    if (!ws) throw new Error('Workspace not found.');

    let updated: RentInvoice | null = null;
    const invoices = ws.invoices.map((inv) => {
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
        gateway: ALL_DISCHUB_RAILS.includes(input.method as DiscHubLocalRail) ? 'dischub' : 'manual',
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
    updateWorkspaceById(orgId, (cur) => ({ ...cur, invoices }));
    return updated;
  },

  async sendRentReminder(invoiceId: string): Promise<RentInvoice> {
    await simulateNetwork(180);
    const ws = getActiveWorkspace();
    let updated: RentInvoice | null = null;
    const invoices = ws.invoices.map((inv) => {
      if (inv.id !== invoiceId) return inv;
      updated = { ...inv, lastReminderSentAt: new Date().toISOString() };
      return updated;
    });
    if (!updated) throw new Error('Invoice could not be found.');
    updateActiveWorkspace((cur) => ({ ...cur, invoices }));
    return updated;
  },

  async waiveInvoice(invoiceId: string, reason: string): Promise<RentInvoice> {
    await simulateNetwork(200);
    const ws = getActiveWorkspace();
    let updated: RentInvoice | null = null;
    const invoices = ws.invoices.map((inv) => {
      if (inv.id !== invoiceId) return inv;
      updated = { ...inv, status: 'waived', waivedReason: reason.trim() || 'Waived by manager' };
      return updated;
    });
    if (!updated) throw new Error('Invoice could not be found.');
    updateActiveWorkspace((cur) => ({ ...cur, invoices }));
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
    await simulateNetwork(160, false);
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
    await simulateNetwork(220);
    const ws = getActiveWorkspace();
    const slaCfg = ws.settings.slas.find((s) => s.urgency === input.urgency);
    const resHours = slaCfg?.resolutionHours ?? 48;
    const unit = ws.units.find((u) => u.id === input.unitId);
    const ticketId = generateId('tkt');
    const codeNum = 1047 + ws.tickets.length;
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
          actorName: ws.settings.team[0]?.name ?? 'Property Manager',
          actorRole: 'manager',
          type: 'created',
          message: 'Ticket opened from operations dashboard.',
          createdAt: new Date().toISOString(),
        },
      ],
    };
    updateActiveWorkspace((cur) => ({ ...cur, tickets: [ticket, ...cur.tickets] }));
    return ticket;
  },

  async updateTicketStatus(ticketId: string, status: TicketStatus): Promise<Ticket> {
    await simulateNetwork(180);
    const ws = getActiveWorkspace();
    let updated: Ticket | null = null;
    const tickets = ws.tickets.map((t) => {
      if (t.id !== ticketId) return t;
      const event = {
        id: generateId('ev'),
        ticketId: t.id,
        actorName: ws.settings.team[1]?.name ?? ws.settings.team[0]?.name ?? 'Manager',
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
    updateActiveWorkspace((cur) => ({ ...cur, tickets }));
    return updated;
  },

  async assignTicketVendor(ticketId: string, vendorId: string | undefined): Promise<Ticket> {
    await simulateNetwork(180);
    const ws = getActiveWorkspace();
    const vendor = ws.vendors.find((v) => v.id === vendorId);
    let updated: Ticket | null = null;
    const tickets = ws.tickets.map((t) => {
      if (t.id !== ticketId) return t;
      const nextStatus: TicketStatus =
        vendorId && (t.status === 'new' || t.status === 'triaged') ? 'assigned' : t.status;
      const event = {
        id: generateId('ev'),
        ticketId: t.id,
        actorName: ws.settings.team[1]?.name ?? ws.settings.team[0]?.name ?? 'Manager',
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
    updateActiveWorkspace((cur) => ({ ...cur, tickets }));
    return updated;
  },

  async addTicketNote(ticketId: string, note: string): Promise<Ticket> {
    await simulateNetwork(180);
    const ws = getActiveWorkspace();
    let updated: Ticket | null = null;
    const tickets = ws.tickets.map((t) => {
      if (t.id !== ticketId) return t;
      const event = {
        id: generateId('ev'),
        ticketId: t.id,
        actorName: ws.settings.team[1]?.name ?? ws.settings.team[0]?.name ?? 'Manager',
        actorRole: 'manager' as const,
        type: 'note' as const,
        message: note.trim(),
        createdAt: new Date().toISOString(),
      };
      updated = { ...t, events: [...t.events, event] };
      return updated;
    });
    if (!updated) throw new Error('Ticket not found.');
    updateActiveWorkspace((cur) => ({ ...cur, tickets }));
    return updated;
  },

  // --- VENDORS ---
  async listVendors(): Promise<{ vendors: Vendor[]; tickets: Ticket[] }> {
    await simulateNetwork(160, false);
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
    await simulateNetwork(200);
    const ws = getActiveWorkspace();
    if (input.id) {
      let updated: Vendor | null = null;
      const vendors = ws.vendors.map((v) => {
        if (v.id !== input.id) return v;
        updated = { ...v, ...input };
        return updated;
      });
      if (!updated) throw new Error('Vendor not found.');
      updateActiveWorkspace((cur) => ({ ...cur, vendors }));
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
    updateActiveWorkspace((cur) => ({ ...cur, vendors: [vendor, ...cur.vendors] }));
    return vendor;
  },

  async sendVendorLink(vendorId: string): Promise<{ portalUrl: string; vendorName: string }> {
    await simulateNetwork(180);
    const ws = getActiveWorkspace();
    const v = ws.vendors.find((x) => x.id === vendorId);
    if (!v) throw new Error('Vendor not found.');
    return {
      portalUrl: `${window.location.origin}/v/${v.portalToken}`,
      vendorName: v.name,
    };
  },

  // --- STATEMENTS ---
  async listStatements(month: string): Promise<OwnerStatement[]> {
    await simulateNetwork(160, false);
    const s = getEffectiveState();
    return s.statements.filter((st) => st.month === month);
  },

  async generateStatements(month: string): Promise<OwnerStatement[]> {
    await simulateNetwork(280);
    const ws = getActiveWorkspace();
    const generated: OwnerStatement[] = ws.properties.map((prop) => {
      const propUnits = ws.units.filter((u) => u.propertyId === prop.id);
      const propInvoices = ws.invoices.filter((i) => i.propertyId === prop.id && i.month === month);
      const collected = propInvoices.reduce((acc, i) => acc + i.amountPaid, 0);
      const outstanding = propInvoices
        .filter((i) => i.status !== 'waived')
        .reduce((acc, i) => acc + Math.max(0, i.amountDue - i.amountPaid), 0);
      const maintenanceSpend = ws.tickets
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

    const otherMonths = ws.statements.filter((st) => st.month !== month);
    updateActiveWorkspace((cur) => ({ ...cur, statements: [...generated, ...otherMonths] }));
    return generated;
  },

  downloadStatementPdf(statement: OwnerStatement): void {
    const ws = getActiveWorkspace();
    const cur = ws.settings.org.currency;
    const blob = buildSimplePdfBlob(
      `${ws.settings.org.name} — Owner Statement (${formatMonthLabel(statement.month)})`,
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
    triggerDownload(
      blob,
      `statement-${statement.propertyName.toLowerCase().replace(/\s+/g, '-')}-${statement.month}.pdf`
    );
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
    currency?: CurrencyCode;
    orgName?: string;
  }): void {
    const ws = getActiveWorkspace();
    const cur = receipt.currency ?? ws.settings.org.currency;
    const orgName = receipt.orgName ?? ws.settings.org.name;
    const blob = buildSimplePdfBlob(`${orgName} — Official Rent Receipt (DiscHub Verified)`, [
      `Receipt Number: ${receipt.receiptNumber}`,
      `Date Paid: ${formatShortDate(receipt.paidAt)}`,
      `Tenant: ${receipt.tenantName}`,
      `Property / Unit: ${receipt.propertyName} — ${receipt.unitLabel}`,
      `Billing Period: ${formatMonthLabel(receipt.month)}`,
      '------------------------------------------------------------',
      `Amount Paid: ${formatCurrency(receipt.amount, cur)}`,
      `Payment Method: ${receipt.method.replace(/_/g, ' ')}`,
      `DiscHub Reference: ${receipt.reference}`,
      '------------------------------------------------------------',
      'Thank you for your payment. Retained for your records.',
    ]);
    triggerDownload(blob, `${receipt.receiptNumber}.pdf`);
  },

  downloadLeaseAgreementPdf(input: {
    orgName: string;
    tenantName: string;
    propertyName: string;
    propertyAddress: string;
    unitLabel: string;
    startDate: string;
    endDate: string;
    monthlyRent: number;
    depositAmount: number;
    currency: CurrencyCode;
  }): void {
    const blob = buildSimplePdfBlob(`${input.orgName} — Residential Lease Summary`, [
      `Tenant: ${input.tenantName}`,
      `Premises: ${input.propertyName} — ${input.unitLabel}`,
      `Address: ${input.propertyAddress}`,
      '------------------------------------------------------------',
      `Lease Term: ${formatShortDate(input.startDate)} to ${formatShortDate(input.endDate)}`,
      `Monthly Rent: ${formatCurrency(input.monthlyRent, input.currency)} (Due 1st of month)`,
      `Security Deposit Held in Trust: ${formatCurrency(input.depositAmount, input.currency)}`,
      '------------------------------------------------------------',
      'Payment Gateway: DiscHub Local Payments (Orange Money, MyZaka, Smega, EFT, Card)',
      'Managed on Lolwapa Property Operations Platform.',
    ]);
    triggerDownload(
      blob,
      `lease-${input.unitLabel.toLowerCase().replace(/\s+/g, '-')}-${input.tenantName.toLowerCase().replace(/\s+/g, '-')}.pdf`
    );
  },

  downloadHouseRulesPdf(input: { orgName: string; propertyName: string }): void {
    const blob = buildSimplePdfBlob(`${input.propertyName} — Resident Handbook & House Rules`, [
      `Managed by: ${input.orgName}`,
      '------------------------------------------------------------',
      '1. Quiet Hours: 22:00 to 06:00 Monday through Sunday.',
      '2. Visitor Access: Register guests via the gate intercom; do not share master PIN.',
      '3. Maintenance: Log all non-emergency repairs via your Lolwapa Tenant Portal with photos.',
      '4. Emergency Repairs: Call the 24/7 duty desk immediately for electrical or burst pipe faults.',
      '5. Refuse Collection: Place sealed bins at the courtyard bay by 07:00 Tuesday & Friday.',
      '6. Rent Settlement: Pay zero-surcharge via DiscHub before the 5th to avoid arrears notices.',
    ]);
    triggerDownload(
      blob,
      `house-rules-${input.propertyName.toLowerCase().replace(/\s+/g, '-')}.pdf`
    );
  },

  // --- SETTINGS ---
  async getSettings(): Promise<OrgSettings> {
    await simulateNetwork(160, false);
    return getActiveWorkspace().settings;
  },

  async updateOrg(org: Organization): Promise<OrgSettings> {
    await simulateNetwork(200);
    const ws = getActiveWorkspace();
    const next = { ...ws.settings, org };
    updateActiveWorkspace((cur) => ({ ...cur, settings: next }));
    return next;
  },

  async updateReminders(reminders: ReminderRule[]): Promise<OrgSettings> {
    await simulateNetwork(200);
    const ws = getActiveWorkspace();
    const next = { ...ws.settings, reminders };
    updateActiveWorkspace((cur) => ({ ...cur, settings: next }));
    return next;
  },

  async updateSlas(slas: SlaConfig[]): Promise<OrgSettings> {
    await simulateNetwork(200);
    const ws = getActiveWorkspace();
    const next = { ...ws.settings, slas };
    updateActiveWorkspace((cur) => ({ ...cur, settings: next }));
    return next;
  },

  async inviteTeamMember(input: {
    name: string;
    email: string;
    role: TeamRole;
  }): Promise<TeamMember> {
    await simulateNetwork(220);
    const member: TeamMember = {
      id: generateId('tm'),
      name: input.name.trim(),
      email: input.email.trim(),
      role: input.role,
      status: 'invited',
      invitedAt: new Date().toISOString(),
    };
    updateActiveWorkspace((cur) => ({
      ...cur,
      settings: {
        ...cur.settings,
        team: [...cur.settings.team, member],
      },
    }));
    return member;
  },

  async updateTeamRole(memberId: string, role: TeamRole): Promise<OrgSettings> {
    await simulateNetwork(180);
    const ws = getActiveWorkspace();
    const next: OrgSettings = {
      ...ws.settings,
      team: ws.settings.team.map((m) => (m.id === memberId ? { ...m, role } : m)),
    };
    updateActiveWorkspace((cur) => ({ ...cur, settings: next }));
    return next;
  },

  async removeTeamMember(memberId: string): Promise<OrgSettings> {
    await simulateNetwork(180);
    const ws = getActiveWorkspace();
    const next: OrgSettings = {
      ...ws.settings,
      team: ws.settings.team.filter((m) => m.id !== memberId),
    };
    updateActiveWorkspace((cur) => ({ ...cur, settings: next }));
    return next;
  },

  // --- PUBLIC TENANT PORTAL (/t/[token]) ---
  async getPublicTenantPortal(token: string): Promise<TenantPortalPayload> {
    await simulateNetwork(180, false);
    const match = findTenantWorkspace(token);
    if (!match) {
      throw new Error(
        'This tenant portal link is invalid or has expired. Ask your property manager for a fresh link.'
      );
    }
    const { ws, tenant } = match;
    const property = ws.properties.find((p) => p.id === tenant.propertyId)!;
    const unit = ws.units.find((u) => u.id === tenant.unitId)!;
    const lease = ws.leases.find((l) => l.tenantId === tenant.id && l.status === 'active');
    const invoices = ws.invoices
      .filter((i) => i.tenantId === tenant.id)
      .sort((a, b) => b.month.localeCompare(a.month));

    const amountDueNow = invoices
      .filter((i) => i.status !== 'paid' && i.status !== 'waived')
      .reduce((acc, i) => acc + Math.max(0, i.amountDue - i.amountPaid), 0);

    const nextMonth = getOffsetMonthKey(1);
    const nextDueDate = `${nextMonth}-01`;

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

    const tickets = ws.tickets
      .filter((t) => t.tenantId === tenant.id || t.unitId === unit.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const notices = ws.notices
      .filter((n) => n.propertyId === property.id)
      .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));

    const messages = ws.messages
      .filter((m) => m.tenantId === tenant.id)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

    const manager = ws.settings.team[1] ?? ws.settings.team[0];

    return {
      org: ws.settings.org,
      tenant,
      property,
      unit,
      lease,
      managerContact: {
        name: manager?.name ?? ws.settings.org.name,
        email: manager?.email ?? ws.settings.org.adminEmail,
        phone: '+263 24 270 4402',
        emergencyPhone: '+263 77 999 4020',
      },
      amountDueNow,
      nextDueDate,
      nextDueAmount: tenant.monthlyRent,
      invoices,
      receipts,
      tickets,
      notices,
      messages,
    };
  },

  async toggleTenantWhatsappReminders(token: string, enabled: boolean): Promise<boolean> {
    await simulateNetwork(160);
    const match = findTenantWorkspace(token);
    if (!match) throw new Error('Invalid tenant link.');
    updateWorkspaceById(match.orgId, (ws) => ({
      ...ws,
      tenants: ws.tenants.map((t) =>
        t.id === match.tenant.id ? { ...t, autoRemindWhatsapp: enabled } : t
      ),
    }));
    return enabled;
  },

  async sendTenantMessage(token: string, body: string): Promise<TenantMessage> {
    await simulateNetwork(200);
    const match = findTenantWorkspace(token);
    if (!match) throw new Error('Invalid tenant link.');
    const msg: TenantMessage = {
      id: generateId('msg'),
      tenantId: match.tenant.id,
      senderName: match.tenant.fullName,
      senderRole: 'tenant',
      body: body.trim(),
      createdAt: new Date().toISOString(),
    };
    updateWorkspaceById(match.orgId, (ws) => ({
      ...ws,
      messages: [...ws.messages, msg],
    }));
    return msg;
  },

  async requestLeaseRenewal(token: string, termMonths: number): Promise<void> {
    await simulateNetwork(220);
    const match = findTenantWorkspace(token);
    if (!match) throw new Error('Invalid tenant link.');
    const msg: TenantMessage = {
      id: generateId('msg'),
      tenantId: match.tenant.id,
      senderName: match.tenant.fullName,
      senderRole: 'tenant',
      body: `Requested a ${termMonths}-month lease renewal for my unit. Please send updated renewal terms.`,
      createdAt: new Date().toISOString(),
    };
    updateWorkspaceById(match.orgId, (ws) => ({
      ...ws,
      messages: [...ws.messages, msg],
    }));
  },

  async submitTenantPaymentProof(
    token: string,
    input: { amount: number; reference: string; proofUrl: string }
  ): Promise<RentInvoice> {
    await simulateNetwork(240);
    const match = findTenantWorkspace(token);
    if (!match) throw new Error('Invalid tenant portal token.');
    const openInv = match.ws.invoices.find(
      (i) => i.tenantId === match.tenant.id && i.status !== 'paid' && i.status !== 'waived'
    );
    if (!openInv) {
      throw new Error('There is no open balance on your account right now.');
    }
    return this.recordPayment(
      openInv.id,
      {
        amount: input.amount,
        method: 'zimswitch',
        reference: input.reference,
        proofUrl: input.proofUrl,
      },
      match.orgId
    );
  },

  async createPublicTenantTicket(
    token: string,
    input: {
      category: TicketCategory;
      description: string;
      urgency: TicketUrgency;
      photos: string[];
    }
  ): Promise<Ticket> {
    await simulateNetwork(240);
    const match = findTenantWorkspace(token);
    if (!match) throw new Error('Invalid tenant portal link.');
    const { orgId, ws, tenant } = match;
    const slaCfg = ws.settings.slas.find((s) => s.urgency === input.urgency);
    const ticketId = generateId('tkt');
    const titleSnippet =
      input.description.trim().split(/[.!?\n]/)[0].slice(0, 62) || `${input.category} issue`;

    const ticket: Ticket = {
      id: ticketId,
      code: `LWP-${1047 + ws.tickets.length}`,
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
          message: `Logged maintenance issue via tenant portal${
            input.photos.length ? ` with ${input.photos.length} photo(s)` : ''
          }.`,
          createdAt: new Date().toISOString(),
        },
      ],
    };
    updateWorkspaceById(orgId, (cur) => ({ ...cur, tickets: [ticket, ...cur.tickets] }));
    return ticket;
  },

  // POST /public/rent/initiate — DiscHub Local Payment Gateway
  async initiatePublicRentPayment(
    token: string,
    amount: number,
    paymentRail: DiscHubLocalRail = 'ecocash',
    payerAccount?: string
  ): Promise<PaynowInitiateResponse> {
    await simulateNetwork(260);
    const match = findTenantWorkspace(token);
    if (!match) throw new Error('Invalid tenant portal token.');
    const railPrefix: Record<DiscHubLocalRail, string> = {
      orange_money: 'DH-OM',
      myzaka: 'DH-MZ',
      smega: 'DH-SMG',
      ecocash: 'DH-ECO',
      innbucks: 'DH-INB',
      omari: 'DH-OMR',
      zimswitch: 'DH-ZIM',
      paynow: 'DH-PNW',
      fnb_pay2cell: 'DH-FNB',
      visa_mastercard: 'DH-CRD',
    };
    const ref = `${railPrefix[paymentRail]}-${Date.now().toString().slice(-6)}`;
    dischubSessions.set(ref, {
      ref,
      orgId: match.orgId,
      token,
      amount,
      paymentRail,
      payerAccount,
      createdAt: Date.now(),
      pollCount: 0,
      desiredOutcome: 'paid',
      settled: false,
    });
    return {
      reference: ref,
      pollUrl: `/public/rent/status?ref=${ref}`,
      redirectUrl: `https://pay.dischub.co.zw/checkout/${paymentRail}?ref=${ref}`,
      amount,
      currency: match.ws.settings.org.currency,
      expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
      gateway: 'dischub',
      paymentRail,
      payerAccount,
    };
  },

  setPaynowSimulationOutcome(ref: string, outcome: 'paid' | 'failed'): void {
    const sess = dischubSessions.get(ref);
    if (sess) {
      sess.desiredOutcome = outcome;
      dischubSessions.set(ref, sess);
    }
  },

  // GET /public/rent/status?ref=...
  async pollPublicRentStatus(ref: string, tokenFallback?: string): Promise<PaynowStatusResponse> {
    await simulateNetwork(240, false);
    let sess = dischubSessions.get(ref);
    if (!sess) {
      const desiredOutcome = ref.toLowerCase().includes('fail') ? 'failed' : 'paid';
      const fallbackMatch = findTenantWorkspace(tokenFallback ?? 'tok_rumbi_1a');
      sess = {
        ref,
        orgId: fallbackMatch?.orgId ?? platform.activeOrgId,
        token: tokenFallback ?? 'tok_rumbi_1a',
        amount: 450,
        paymentRail: 'ecocash',
        createdAt: Date.now(),
        pollCount: 0,
        desiredOutcome,
        settled: false,
      };
      dischubSessions.set(ref, sess);
    }

    sess.pollCount += 1;

    if (sess.pollCount < 2) {
      return {
        reference: ref,
        status: 'pending',
        amount: sess.amount,
        gateway: 'dischub',
        paymentRail: sess.paymentRail,
      };
    }

    if (sess.desiredOutcome === 'failed') {
      return {
        reference: ref,
        status: 'failed',
        amount: sess.amount,
        gateway: 'dischub',
        paymentRail: sess.paymentRail,
        failureReason:
          'Payment was declined or cancelled at DiscHub Gateway. Try another local rail or upload proof of transfer.',
      };
    }

    if (!sess.settled) {
      sess.settled = true;
      const ws = platform.workspaces[sess.orgId];
      const tenant = ws?.tenants.find((t) => t.portalToken === sess!.token);
      if (ws && tenant) {
        const openInv = ws.invoices.find(
          (i) => i.tenantId === tenant.id && i.status !== 'paid' && i.status !== 'waived'
        );
        if (openInv) {
          const updated = await this.recordPayment(
            openInv.id,
            {
              amount: sess.amount,
              method: sess.paymentRail,
              reference: ref,
            },
            sess.orgId
          );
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
      gateway: 'dischub',
      paymentRail: sess.paymentRail,
    };
  },

  // --- PUBLIC VENDOR PORTAL (/v/[token]) ---
  async getPublicVendorPortal(token: string): Promise<VendorPortalPayload> {
    await simulateNetwork(180, false);
    const match = findVendorWorkspace(token);
    if (!match) {
      throw new Error(
        'This vendor link is invalid or revoked. Ask the property manager to resend your dispatch link.'
      );
    }
    const { ws, vendor } = match;
    const assignedTickets = ws.tickets
      .filter((t) => t.vendorId === vendor.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((t) => {
        const prop = ws.properties.find((p) => p.id === t.propertyId);
        const unit = ws.units.find((u) => u.id === t.unitId);
        const tenant = ws.tenants.find((x) => x.id === t.tenantId);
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
      org: ws.settings.org,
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
    await simulateNetwork(220);
    const match = findVendorWorkspace(token);
    if (!match) throw new Error('Invalid vendor token.');
    const { orgId, ws, vendor } = match;

    let updated: Ticket | null = null;
    const tickets = ws.tickets.map((t) => {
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
          costAmount
            ? ` Logged cost: ${formatCurrency(costAmount, ws.settings.org.currency)}.`
            : ''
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
    updateWorkspaceById(orgId, (cur) => ({ ...cur, tickets }));
    return updated;
  },
};
