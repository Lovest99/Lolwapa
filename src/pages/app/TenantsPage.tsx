// src/pages/app/TenantsPage.tsx
import React, { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ExternalLink, FileUp, Plus, Send, Upload, Users } from 'lucide-react';
import { lolwapaApi } from '../../../packages/core/api-client/lolwapa';
import {
  formatCurrency,
  formatShortDate,
  validators,
  type CsvImportRow,
  type Tenant,
  type TenantStatus,
} from '../../../packages/core/schemas/lolwapa';
import {
  Button,
  Checkbox,
  Drawer,
  EmptyState,
  Input,
  Modal,
  RentStatusPill,
  Select,
  Skeleton,
  TenantStatusPill,
  TicketStatusPill,
  useToast,
} from '../../../packages/ui';
import { useLolwapaQuery } from '../../hooks/useLolwapaData';

const SAMPLE_CSV = `full_name,phone,email,property_name,unit_label,lease_start,lease_end,monthly_rent
Gorata Modise,+267 71 890 442,gorata@example.com,Kgale View Courtyard,Unit 2B,2026-12-01,2027-11-30,5800
Thabo Molefe,+267 71 442 890,thabo.updated@botsnet.bw,Kgale View Courtyard,Unit 1A,2026-12-01,2027-11-30,7800
Bakang Tsheko,+267 74 510 223,bakang@example.com,Phakalane Gardens,Townhouse 104,2026-12-15,2027-12-14,11500
Kefilwe Oagile,+267 72 190 778,kefilwe@example.com,Unlisted Complex,Unit 9,2026-12-01,2027-11-30,6400`;

export const TenantsPage: React.FC = () => {
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const { data, loading, error, reload } = useLolwapaQuery(() => lolwapaApi.listTenants());
  const currency = lolwapaApi.getSnapshot().settings.org.currency;

  const [propertyFilter, setPropertyFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [sendingBulk, setSendingBulk] = useState(false);

  const [activeTenant, setActiveTenant] = useState<Tenant | null>(null);

  // Import CSV modal
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [csvOpen, setCsvOpen] = useState(false);
  const [csvRows, setCsvRows] = useState<CsvImportRow[]>([]);
  const [csvError, setCsvError] = useState<string | null>(null);
  const [importingCsv, setImportingCsv] = useState(false);

  // Add tenant modal
  const [addOpen, setAddOpen] = useState(false);
  const [addingTenant, setAddingTenant] = useState(false);
  const [addForm, setAddForm] = useState({
    propertyId: '',
    unitId: '',
    fullName: '',
    phone: '',
    email: '',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10),
    monthlyRent: '7500',
  });
  const [addErrors, setAddErrors] = useState<Record<string, string | null>>({});

  const properties = data?.properties ?? [];
  const units = data?.units ?? [];
  const tenants = data?.tenants ?? [];
  const leases = data?.leases ?? [];
  const invoices = data?.invoices ?? [];
  const tickets = data?.tickets ?? [];

  const filteredTenants = useMemo(() => {
    return tenants.filter((t) => {
      if (propertyFilter !== 'all' && t.propertyId !== propertyFilter) return false;
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const unit = units.find((u) => u.id === t.unitId);
        if (
          !t.fullName.toLowerCase().includes(q) &&
          !t.phone.toLowerCase().includes(q) &&
          !(unit?.label.toLowerCase().includes(q) ?? false)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [tenants, units, propertyFilter, statusFilter, search]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === filteredTenants.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredTenants.map((t) => t.id));
    }
  };

  const handleBulkSendLinks = async () => {
    if (selectedIds.length === 0) return;
    setSendingBulk(true);
    try {
      const res = await lolwapaApi.sendBulkRentLinks(selectedIds);
      pushToast({
        variant: 'success',
        title: `Sent ${res.sentCount} rent ${res.sentCount === 1 ? 'link' : 'links'}`,
        description: 'Each tenant received their unique portal URL via WhatsApp/SMS.',
      });
      setSelectedIds([]);
    } catch (err) {
      pushToast({
        variant: 'error',
        title: 'Could not send rent links',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setSendingBulk(false);
    }
  };

  const parseCsvText = (text: string) => {
    setCsvError(null);
    const parsed = lolwapaApi.previewCsvImport(text);
    if (parsed.length === 0) {
      setCsvError(
        'No tenant rows were found. Include a header row followed by comma-separated tenant rows.'
      );
      setCsvRows([]);
      return;
    }
    setCsvRows(parsed);
  };

  const handleCsvFile = (file: File | null) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.csv') && file.type !== 'text/csv') {
      setCsvError('Select a .csv file exported from Excel, Google Sheets, or your prior software.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => parseCsvText(String(reader.result ?? ''));
    reader.onerror = () => setCsvError('Could not read the CSV file. Try saving it as UTF-8 CSV.');
    reader.readAsText(file);
  };

  const handleCommitCsv = async () => {
    setImportingCsv(true);
    try {
      const summary = await lolwapaApi.commitCsvImport(csvRows);
      pushToast({
        variant: 'success',
        title: 'CSV import complete',
        description: `${summary.imported} imported, ${summary.overwritten} overwritten, ${summary.skipped} skipped.`,
      });
      setCsvOpen(false);
      setCsvRows([]);
    } catch (err) {
      pushToast({
        variant: 'error',
        title: 'CSV import failed',
        description: err instanceof Error ? err.message : 'Review conflict rows and try again.',
      });
    } finally {
      setImportingCsv(false);
    }
  };

  const availableUnitsForProp = units.filter(
    (u) => u.propertyId === (addForm.propertyId || properties[0]?.id)
  );

  const validateAddField = (field: keyof typeof addForm, val: string) => {
    let err: string | null = null;
    if (field === 'fullName') err = validators.required(val, 'tenant full name');
    if (field === 'phone') err = validators.phone(val);
    if (field === 'email') err = validators.email(val);
    if (field === 'monthlyRent') err = validators.positiveNumber(val, 'monthly rent');
    if (field === 'endDate') err = validators.dateRange(addForm.startDate, val);
    setAddErrors((p) => ({ ...p, [field]: err }));
    return err;
  };

  const handleAddTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    const fields: (keyof typeof addForm)[] = ['fullName', 'phone', 'email', 'monthlyRent', 'endDate'];
    if (fields.some((f) => validateAddField(f, addForm[f]))) return;

    const chosenPropId = addForm.propertyId || properties[0]?.id;
    const chosenUnitId = addForm.unitId || availableUnitsForProp[0]?.id;
    if (!chosenPropId || !chosenUnitId) {
      pushToast({
        variant: 'error',
        title: 'Property and unit required',
        description: 'Add a property first before creating a tenant lease.',
      });
      return;
    }

    setAddingTenant(true);
    try {
      await lolwapaApi.createLease({
        propertyId: chosenPropId,
        unitId: chosenUnitId,
        tenantName: addForm.fullName,
        tenantPhone: addForm.phone,
        tenantEmail: addForm.email,
        startDate: addForm.startDate,
        endDate: addForm.endDate,
        monthlyRent: Number(addForm.monthlyRent),
        depositAmount: Number(addForm.monthlyRent),
      });
      pushToast({
        variant: 'success',
        title: `${addForm.fullName} added`,
        description: 'Active lease and tenant portal token generated.',
      });
      setAddOpen(false);
      setAddForm({
        propertyId: '',
        unitId: '',
        fullName: '',
        phone: '',
        email: '',
        startDate: new Date().toISOString().slice(0, 10),
        endDate: new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10),
        monthlyRent: '7500',
      });
      setAddErrors({});
    } catch (err) {
      pushToast({
        variant: 'error',
        title: 'Could not add tenant',
        description: err instanceof Error ? err.message : 'Try again.',
      });
    } finally {
      setAddingTenant(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Skeleton className="h-7 w-36" />
          <div className="flex gap-2">
            <Skeleton className="h-10 w-28" />
            <Skeleton className="h-10 w-28" />
          </div>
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
        title="Could not load tenants"
        description={error}
        ctaLabel="Retry"
        onCta={reload}
      />
    );
  }

  const activeTenantLeases = activeTenant
    ? leases.filter((l) => l.tenantId === activeTenant.id)
    : [];
  const activeTenantInvoices = activeTenant
    ? invoices.filter((i) => i.tenantId === activeTenant.id)
    : [];
  const activeTenantTickets = activeTenant
    ? tickets.filter((t) => t.tenantId === activeTenant.id)
    : [];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-bold text-slate-950 tracking-tight leading-tight">
            Tenants
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {tenants.length} {tenants.length === 1 ? 'tenant' : 'tenants'} across{' '}
            {properties.length} {properties.length === 1 ? 'property' : 'properties'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" onClick={() => setCsvOpen(true)}>
            <FileUp className="h-4 w-4" />
            Import CSV
          </Button>
          <Button
            onClick={() => {
              if (properties.length === 0) {
                navigate('/app/properties?new=1');
                return;
              }
              setAddForm((prev) => ({
                ...prev,
                propertyId: properties[0].id,
                unitId: units.find((u) => u.propertyId === properties[0].id)?.id ?? '',
              }));
              setAddOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Add tenant
          </Button>
        </div>
      </div>

      {tenants.length === 0 ? (
        <EmptyState
          icon={<Users className="h-5 w-5" />}
          title="No tenants yet — import a CSV or add one"
          description="Bring in your current rent roll from a spreadsheet with automatic conflict checks, or add your first tenant manually."
          ctaLabel="Import CSV"
          onCta={() => setCsvOpen(true)}
        />
      ) : (
        <>
          {/* Filters & Bulk Action */}
          <div className="bg-white border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1">
              <Input
                placeholder="Search tenant, phone, or unit..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search tenants"
              />
              <Select
                aria-label="Filter by property"
                value={propertyFilter}
                onChange={(e) => setPropertyFilter(e.target.value)}
                options={[
                  { value: 'all', label: 'All properties' },
                  ...properties.map((p) => ({ value: p.id, label: p.name })),
                ]}
              />
              <Select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                options={[
                  { value: 'all', label: 'All statuses' },
                  { value: 'active', label: 'Active' },
                  { value: 'notice', label: 'On notice' },
                  { value: 'past', label: 'Past' },
                ]}
              />
            </div>

            {selectedIds.length > 0 && (
              <Button loading={sendingBulk} onClick={handleBulkSendLinks}>
                <Send className="h-4 w-4" />
                Send rent link ({selectedIds.length})
              </Button>
            )}
          </div>

          {filteredTenants.length === 0 ? (
            <EmptyState
              title="No tenants match your filters"
              description="Adjust your search term, property, or status filter to see tenants."
              ctaLabel="Clear filters"
              onCta={() => {
                setSearch('');
                setPropertyFilter('all');
                setStatusFilter('all');
              }}
            />
          ) : (
            <>
              {/* Mobile Native Card List (< md / 375px) */}
              <div className="md:hidden space-y-2.5">
                <div className="flex items-center justify-between px-1">
                  <Checkbox
                    label={`Select all (${filteredTenants.length})`}
                    checked={
                      filteredTenants.length > 0 &&
                      selectedIds.length === filteredTenants.length
                    }
                    onChange={toggleSelectAll}
                  />
                  {selectedIds.length > 0 && (
                    <span className="text-xs font-mono text-slate-600">
                      {selectedIds.length} selected
                    </span>
                  )}
                </div>

                {filteredTenants.map((tenant) => {
                  const prop = properties.find((p) => p.id === tenant.propertyId);
                  const unit = units.find((u) => u.id === tenant.unitId);
                  return (
                    <div
                      key={tenant.id}
                      onClick={() => setActiveTenant(tenant)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setActiveTenant(tenant);
                        }
                      }}
                      className="bg-white border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] rounded-2xl p-4 space-y-3 active:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <div onClick={(e) => e.stopPropagation()} className="-mt-1.5">
                            <Checkbox
                              aria-label={`Select ${tenant.fullName}`}
                              checked={selectedIds.includes(tenant.id)}
                              onChange={() => toggleSelect(tenant.id)}
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="text-base font-semibold text-slate-950 truncate">
                              {tenant.fullName}
                            </p>
                            <p className="text-xs text-slate-500 font-mono mt-0.5">{tenant.phone}</p>
                          </div>
                        </div>
                        <TenantStatusPill status={tenant.status as TenantStatus} />
                      </div>

                      <div className="flex items-center justify-between gap-2 text-sm pt-2 border-t border-slate-100">
                        <div className="min-w-0">
                          <p className="font-medium text-slate-800 truncate">
                            {unit?.label ?? '—'} · {prop?.name}
                          </p>
                          <p className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                            {formatShortDate(tenant.leaseStart)} – {formatShortDate(tenant.leaseEnd)}
                          </p>
                        </div>
                        <p className="font-mono font-semibold tabular-nums text-slate-950 shrink-0">
                          {formatCurrency(tenant.monthlyRent, currency)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop High-Density Table (md+) */}
              <div className="hidden md:block bg-white border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-200/80 bg-slate-50/70 text-xs text-slate-500">
                        <th className="w-10 px-4 py-3 text-left">
                          <Checkbox
                            aria-label="Select all tenants"
                            checked={
                              filteredTenants.length > 0 &&
                              selectedIds.length === filteredTenants.length
                            }
                            onChange={toggleSelectAll}
                          />
                        </th>
                        <th className="text-left font-medium px-4 py-3">Tenant</th>
                        <th className="text-left font-medium px-4 py-3">Phone</th>
                        <th className="text-left font-medium px-4 py-3">Unit</th>
                        <th className="text-left font-medium px-4 py-3">Lease term</th>
                        <th className="text-right font-medium px-4 py-3">Rent</th>
                        <th className="text-left font-medium px-4 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredTenants.map((tenant) => {
                        const prop = properties.find((p) => p.id === tenant.propertyId);
                        const unit = units.find((u) => u.id === tenant.unitId);
                        return (
                          <tr
                            key={tenant.id}
                            onClick={() => setActiveTenant(tenant)}
                            className="hover:bg-slate-50/90 transition-colors cursor-pointer"
                          >
                            <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                              <Checkbox
                                aria-label={`Select ${tenant.fullName}`}
                                checked={selectedIds.includes(tenant.id)}
                                onChange={() => toggleSelect(tenant.id)}
                              />
                            </td>
                            <td className="px-4 py-3">
                              <p className="font-medium text-slate-950">{tenant.fullName}</p>
                              <p className="text-xs text-slate-500">{tenant.email}</p>
                            </td>
                            <td className="px-4 py-3 font-mono text-xs text-slate-700 whitespace-nowrap">
                              {tenant.phone}
                            </td>
                            <td className="px-4 py-3">
                              <p className="font-medium text-slate-800 whitespace-nowrap">
                                {unit?.label ?? '—'}
                              </p>
                              <p className="text-xs text-slate-500 truncate max-w-[180px]">
                                {prop?.name}
                              </p>
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-600 font-mono tabular-nums whitespace-nowrap">
                              {formatShortDate(tenant.leaseStart)} –{' '}
                              {formatShortDate(tenant.leaseEnd)}
                            </td>
                            <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-slate-950 whitespace-nowrap">
                              {formatCurrency(tenant.monthlyRent, currency)}
                            </td>
                            <td className="px-4 py-3">
                              <TenantStatusPill status={tenant.status as TenantStatus} />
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
        </>
      )}

      {/* Tenant Detail Drawer: lease history, invoices, tickets */}
      <Drawer
        open={Boolean(activeTenant)}
        onClose={() => setActiveTenant(null)}
        title={activeTenant?.fullName ?? ''}
        subtitle={activeTenant ? `${activeTenant.phone} · ${activeTenant.email}` : undefined}
        size="lg"
        footer={
          activeTenant ? (
            <>
              <Button
                variant="secondary"
                onClick={() => navigate(`/t/${activeTenant.portalToken}`)}
              >
                Open tenant portal
                <ExternalLink className="h-3.5 w-3.5" />
              </Button>
              <Button
                onClick={async () => {
                  await lolwapaApi.sendBulkRentLinks([activeTenant.id]);
                  pushToast({
                    variant: 'success',
                    title: `Rent link sent to ${activeTenant.fullName}`,
                    description: `Portal link /t/${activeTenant.portalToken} dispatched.`,
                  });
                }}
              >
                <Send className="h-4 w-4" />
                Send rent link
              </Button>
            </>
          ) : undefined
        }
      >
        {activeTenant && (
          <div className="space-y-6">
            <section className="space-y-2.5">
              <h3 className="text-sm font-semibold text-slate-900">Lease history</h3>
              {activeTenantLeases.length === 0 ? (
                <p className="text-xs text-slate-500">No lease records on file.</p>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
                  {activeTenantLeases.map((l) => {
                    const u = units.find((x) => x.id === l.unitId);
                    return (
                      <div key={l.id} className="p-3.5 flex items-center justify-between gap-3 text-sm">
                        <div>
                          <p className="font-medium text-slate-900">{u?.label ?? 'Unit'}</p>
                          <p className="text-xs font-mono tabular-nums text-slate-500 mt-0.5">
                            {formatShortDate(l.startDate)} – {formatShortDate(l.endDate)}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-mono font-semibold tabular-nums text-slate-900">
                            {formatCurrency(l.monthlyRent, currency)}/mo
                          </p>
                          <p className="text-xs text-slate-500 capitalize">{l.status}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="space-y-2.5">
              <h3 className="text-sm font-semibold text-slate-900">Rent invoices</h3>
              {activeTenantInvoices.length === 0 ? (
                <p className="text-xs text-slate-500">No invoices generated yet.</p>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
                  {activeTenantInvoices.map((inv) => (
                    <div key={inv.id} className="p-3.5 flex items-center justify-between gap-3 text-sm">
                      <div>
                        <p className="font-medium text-slate-900 font-mono">{inv.month}</p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Due {formatShortDate(inv.dueDate)} · Paid{' '}
                          <span className="font-mono tabular-nums">
                            {formatCurrency(inv.amountPaid, currency)}
                          </span>
                        </p>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono font-semibold tabular-nums text-slate-900">
                          {formatCurrency(inv.amountDue, currency)}
                        </span>
                        <RentStatusPill status={inv.status} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="space-y-2.5">
              <h3 className="text-sm font-semibold text-slate-900">Maintenance tickets</h3>
              {activeTenantTickets.length === 0 ? (
                <p className="text-xs text-slate-500">No maintenance tickets logged by this tenant.</p>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
                  {activeTenantTickets.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setActiveTenant(null);
                        navigate(`/app/tickets?ticket=${t.id}`);
                      }}
                      className="w-full text-left p-3.5 hover:bg-slate-50 flex items-center justify-between gap-3 cursor-pointer min-h-[48px]"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">{t.title}</p>
                        <p className="text-xs text-slate-500 font-mono mt-0.5">
                          {t.code} · {formatShortDate(t.createdAt)}
                        </p>
                      </div>
                      <TicketStatusPill status={t.status} />
                    </button>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </Drawer>

      {/* Import CSV Modal */}
      <Modal
        open={csvOpen}
        onClose={() => {
          setCsvOpen(false);
          setCsvError(null);
        }}
        title="Import tenants from CSV"
        subtitle="Drag and drop a CSV file to preview records and resolve any unit or phone conflicts per row."
        size="xl"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCsvOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={csvRows.length === 0}
              loading={importingCsv}
              onClick={handleCommitCsv}
            >
              Import {csvRows.filter((r) => r.resolution !== 'skip').length} rows
            </Button>
          </>
        }
      >
        <div className="space-y-5">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => handleCsvFile(e.target.files?.[0] ?? null)}
          />

          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              handleCsvFile(e.dataTransfer.files?.[0] ?? null);
            }}
            className="border border-dashed border-slate-300 rounded-xl p-6 bg-slate-50/70 text-center space-y-3"
          >
            <div className="mx-auto h-10 w-10 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-500">
              <Upload className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-900">Drop your CSV file here</p>
              <p className="text-xs text-slate-500 mt-0.5">
                Columns: full_name, phone, email, property_name, unit_label, lease_start, lease_end, monthly_rent
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <Button variant="secondary" size="sm" onClick={() => fileInputRef.current?.click()}>
                Browse CSV file
              </Button>
              <Button variant="ghost" size="sm" onClick={() => parseCsvText(SAMPLE_CSV)}>
                Load sample CSV with conflicts
              </Button>
            </div>
          </div>

          {csvError && (
            <p role="alert" className="text-xs text-red-700">
              {csvError}
            </p>
          )}

          {csvRows.length > 0 && (
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs text-slate-600">
                <span>Previewing {csvRows.length} rows</span>
                <span className="font-mono tabular-nums text-amber-700 font-medium">
                  {csvRows.filter((r) => r.conflict).length} conflicts detected
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="text-left font-medium px-3 py-2.5">Row</th>
                      <th className="text-left font-medium px-3 py-2.5">Tenant</th>
                      <th className="text-left font-medium px-3 py-2.5">Property / Unit</th>
                      <th className="text-right font-medium px-3 py-2.5">Rent</th>
                      <th className="text-left font-medium px-3 py-2.5">Validation</th>
                      <th className="text-left font-medium px-3 py-2.5">Resolution</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {csvRows.map((row, idx) => (
                      <tr key={row.rowNumber} className={row.conflict ? 'bg-amber-50/40' : ''}>
                        <td className="px-3 py-2.5 font-mono text-slate-500">#{row.rowNumber}</td>
                        <td className="px-3 py-2.5">
                          <p className="font-medium text-slate-900">{row.fullName}</p>
                          <p className="font-mono text-slate-500">{row.phone}</p>
                        </td>
                        <td className="px-3 py-2.5">
                          <p className="text-slate-800">{row.propertyName}</p>
                          <p className="text-slate-500">{row.unitLabel}</p>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-900">
                          {formatCurrency(row.monthlyRent, currency)}
                        </td>
                        <td className="px-3 py-2.5 max-w-[220px]">
                          {row.conflict ? (
                            <span className="text-amber-800 font-medium leading-snug block">
                              {row.conflict.message}
                            </span>
                          ) : (
                            <span className="text-emerald-700 font-medium">Ready to import</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 min-w-[165px]">
                          <Select
                            aria-label={`Resolution for row ${row.rowNumber}`}
                            value={row.resolution}
                            onChange={(e) => {
                              const val = e.target.value as CsvImportRow['resolution'];
                              setCsvRows((prev) =>
                                prev.map((r, i) => (i === idx ? { ...r, resolution: val } : r))
                              );
                            }}
                            options={
                              row.conflict
                                ? [
                                    { value: 'skip', label: 'Skip row' },
                                    ...(row.conflict.type !== 'unknown_property'
                                      ? [{ value: 'overwrite', label: 'Overwrite existing' }]
                                      : []),
                                    { value: 'import', label: 'Import anyway' },
                                  ]
                                : [
                                    { value: 'import', label: 'Import' },
                                    { value: 'skip', label: 'Skip' },
                                  ]
                            }
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </Modal>

      {/* Add Tenant Modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add tenant"
        subtitle="Create a tenant profile and assign an active lease."
        footer={
          <>
            <Button variant="secondary" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="add-tenant-form" loading={addingTenant}>
              Save tenant
            </Button>
          </>
        }
      >
        <form id="add-tenant-form" onSubmit={handleAddTenant} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Property"
              value={addForm.propertyId || properties[0]?.id || ''}
              onChange={(e) => {
                const pid = e.target.value;
                const firstUnit = units.find((u) => u.propertyId === pid);
                setAddForm({
                  ...addForm,
                  propertyId: pid,
                  unitId: firstUnit?.id ?? '',
                  monthlyRent: firstUnit ? String(firstUnit.monthlyRent) : addForm.monthlyRent,
                });
              }}
              options={properties.map((p) => ({ value: p.id, label: p.name }))}
            />
            <Select
              label="Unit"
              value={addForm.unitId || availableUnitsForProp[0]?.id || ''}
              onChange={(e) => {
                const u = units.find((x) => x.id === e.target.value);
                setAddForm({
                  ...addForm,
                  unitId: e.target.value,
                  monthlyRent: u ? String(u.monthlyRent) : addForm.monthlyRent,
                });
              }}
              options={availableUnitsForProp.map((u) => ({
                value: u.id,
                label: `${u.label} (${u.status})`,
              }))}
            />
          </div>
          <Input
            label="Full name"
            required
            placeholder="e.g. Mpho Khama"
            value={addForm.fullName}
            onChange={(e) => setAddForm({ ...addForm, fullName: e.target.value })}
            onBlur={(e) => validateAddField('fullName', e.target.value)}
            error={addErrors.fullName}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Phone"
              required
              placeholder="+267 71 234 567"
              value={addForm.phone}
              onChange={(e) => setAddForm({ ...addForm, phone: e.target.value })}
              onBlur={(e) => validateAddField('phone', e.target.value)}
              error={addErrors.phone}
            />
            <Input
              label="Email"
              type="email"
              required
              placeholder="mpho@example.com"
              value={addForm.email}
              onChange={(e) => setAddForm({ ...addForm, email: e.target.value })}
              onBlur={(e) => validateAddField('email', e.target.value)}
              error={addErrors.email}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label="Lease start"
              type="date"
              value={addForm.startDate}
              onChange={(e) => setAddForm({ ...addForm, startDate: e.target.value })}
            />
            <Input
              label="Lease end"
              type="date"
              value={addForm.endDate}
              onChange={(e) => setAddForm({ ...addForm, endDate: e.target.value })}
              onBlur={(e) => validateAddField('endDate', e.target.value)}
              error={addErrors.endDate}
            />
            <Input
              label="Monthly rent"
              type="number"
              required
              value={addForm.monthlyRent}
              onChange={(e) => setAddForm({ ...addForm, monthlyRent: e.target.value })}
              onBlur={(e) => validateAddField('monthlyRent', e.target.value)}
              error={addErrors.monthlyRent}
            />
          </div>
        </form>
      </Modal>
    </div>
  );
};
