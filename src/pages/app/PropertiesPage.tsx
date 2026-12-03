// src/pages/app/PropertiesPage.tsx
import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Building2, Plus } from 'lucide-react';
import { lolwapaApi } from '../../../packages/core/api-client/lolwapa';
import { validators } from '../../../packages/core/schemas/lolwapa';
import { Button, EmptyState, Input, Modal, Skeleton, useToast } from '../../../packages/ui';
import { useLolwapaQuery } from '../../hooks/useLolwapaData';

const MiniRing: React.FC<{ percent: number }> = ({ percent }) => {
  const r = 19;
  const c = 2 * Math.PI * r;
  const offset = c - (Math.max(0, Math.min(100, percent)) / 100) * c;
  return (
    <div className="relative h-12 w-12 shrink-0 flex items-center justify-center">
      <svg className="h-12 w-12 -rotate-90" viewBox="0 0 46 46" aria-hidden="true">
        <circle cx="23" cy="23" r={r} fill="none" stroke="#E2E8F0" strokeWidth="4" />
        <circle
          cx="23"
          cy="23"
          r={r}
          fill="none"
          stroke="var(--brand-color)"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
        />
      </svg>
      <span className="absolute text-[11px] font-mono font-semibold tabular-nums text-slate-900">
        {percent}%
      </span>
    </div>
  );
};

export const PropertiesPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { pushToast } = useToast();
  const { data, loading, error, reload } = useLolwapaQuery(() => lolwapaApi.listProperties());

  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: '',
    address: '',
    ownerName: '',
    ownerEmail: '',
    initialUnits: '4',
    defaultRent: '7500',
  });
  const [errors, setErrors] = useState<Record<string, string | null>>({});

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setModalOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const properties = data?.properties ?? [];
  const units = data?.units ?? [];
  const tickets = data?.tickets ?? [];

  const filteredProperties = useMemo(() => {
    if (!search.trim()) return properties;
    const q = search.toLowerCase();
    return properties.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.address.toLowerCase().includes(q) ||
        p.ownerName.toLowerCase().includes(q)
    );
  }, [properties, search]);

  const validateField = (field: keyof typeof form, value: string) => {
    let err: string | null = null;
    if (field === 'name') err = validators.required(value, 'a property name');
    if (field === 'address') err = validators.required(value, 'a street address');
    if (field === 'ownerName') err = validators.required(value, 'the owner name');
    if (field === 'ownerEmail') err = validators.email(value);
    if (field === 'initialUnits') err = validators.positiveNumber(value, 'number of units');
    if (field === 'defaultRent') err = validators.positiveNumber(value, 'monthly rent');
    setErrors((prev) => ({ ...prev, [field]: err }));
    return err;
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const fields: (keyof typeof form)[] = [
      'name',
      'address',
      'ownerName',
      'ownerEmail',
      'initialUnits',
      'defaultRent',
    ];
    const results = fields.map((f) => validateField(f, form[f]));
    if (results.some(Boolean)) return;

    setSaving(true);
    try {
      const created = await lolwapaApi.createProperty({
        name: form.name,
        address: form.address,
        ownerName: form.ownerName,
        ownerEmail: form.ownerEmail,
        initialUnits: Number(form.initialUnits),
        defaultRent: Number(form.defaultRent),
      });
      pushToast({
        variant: 'success',
        title: `${created.name} added`,
        description: `Created with ${form.initialUnits} vacant units ready for leasing.`,
      });
      setModalOpen(false);
      setForm({
        name: '',
        address: '',
        ownerName: '',
        ownerEmail: '',
        initialUnits: '4',
        defaultRent: '7500',
      });
      setErrors({});
    } catch (err) {
      pushToast({
        variant: 'error',
        title: 'Could not create property',
        description:
          err instanceof Error ? err.message : 'Check your input and try submitting again.',
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Skeleton className="h-7 w-36" />
          <Skeleton className="h-10 w-32" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {[1, 2, 3].map((n) => (
            <div key={n} className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden">
              <Skeleton className="h-44 w-full rounded-none" />
              <div className="p-5 space-y-3">
                <Skeleton className="h-5 w-44" />
                <Skeleton className="h-4 w-60" />
                <Skeleton className="h-10 w-full" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <EmptyState
        title="Could not load properties"
        description={error}
        ctaLabel="Retry"
        onCta={reload}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-bold text-slate-950 tracking-tight leading-tight">
            Properties
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {properties.length} {properties.length === 1 ? 'property' : 'properties'} ·{' '}
            {units.length} total units
          </p>
        </div>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          {properties.length > 0 && (
            <div className="sm:w-64">
              <Input
                placeholder="Search property or owner..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search properties"
              />
            </div>
          )}
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" />
            Add property
          </Button>
        </div>
      </div>

      {properties.length === 0 ? (
        <EmptyState
          icon={<Building2 className="h-5 w-5" />}
          title="No properties yet"
          description="Add your first building or complex to start managing units, leases, rent links, and maintenance tickets."
          ctaLabel="Add property"
          onCta={() => setModalOpen(true)}
        />
      ) : filteredProperties.length === 0 ? (
        <EmptyState
          title="No properties match your search"
          description={`No buildings or owners matched "${search}". Clear search to view your full portfolio.`}
          ctaLabel="Clear search"
          onCta={() => setSearch('')}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredProperties.map((prop) => {
            const propUnits = units.filter((u) => u.propertyId === prop.id);
            const occupied = propUnits.filter((u) => u.status === 'occupied').length;
            const occPct =
              propUnits.length > 0 ? Math.round((occupied / propUnits.length) * 100) : 0;
            const openTickets = tickets.filter(
              (t) =>
                t.propertyId === prop.id &&
                t.status !== 'resolved' &&
                t.status !== 'closed'
            ).length;

            return (
              <Link
                key={prop.id}
                to={`/app/properties/${prop.id}`}
                className="group bg-white border border-slate-200/90 hover:border-slate-300 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:shadow-sm rounded-2xl overflow-hidden flex flex-col transition-all"
              >
                <div className="aspect-[16/9] bg-slate-100 relative overflow-hidden">
                  {prop.imageUrl ? (
                    <>
                      <img
                        src={prop.imageUrl}
                        alt={prop.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300 ease-out"
                      />
                      <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-slate-950/75 via-slate-950/25 to-transparent flex items-end px-4 pb-3">
                        <span className="text-xs font-medium text-white/95 truncate">
                          {prop.ownerName}
                        </span>
                      </div>
                    </>
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-slate-100 via-slate-50 to-slate-200/50 flex flex-col items-center justify-center p-6 text-slate-500">
                      <Building2 className="h-8 w-8 text-slate-400 mb-2" />
                      <span className="text-xs font-medium text-slate-600">{prop.ownerName}</span>
                    </div>
                  )}
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div>
                    <h2 className="text-base font-semibold text-slate-950 group-hover:underline">
                      {prop.name}
                    </h2>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">{prop.address}</p>
                  </div>

                  <div className="pt-3.5 border-t border-slate-100 flex items-center justify-between gap-3">
                    <div className="space-y-1 text-xs text-slate-600">
                      <p className="font-mono tabular-nums">
                        <span className="font-semibold text-slate-950">{propUnits.length}</span>{' '}
                        {propUnits.length === 1 ? 'unit' : 'units'} · {occupied} occupied
                      </p>
                      <p className="font-mono tabular-nums">
                        <span
                          className={`font-semibold ${
                            openTickets > 0 ? 'text-amber-700' : 'text-slate-900'
                          }`}
                        >
                          {openTickets}
                        </span>{' '}
                        open {openTickets === 1 ? 'ticket' : 'tickets'}
                      </p>
                    </div>
                    <MiniRing percent={occPct} />
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add property"
        subtitle="Create a property and generate its initial unit roster."
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="add-property-form" loading={saving}>
              Create property
            </Button>
          </>
        }
      >
        <form id="add-property-form" onSubmit={handleCreate} className="space-y-4">
          <Input
            label="Property name"
            required
            placeholder="e.g. Broadhurst Heights"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            onBlur={(e) => validateField('name', e.target.value)}
            error={errors.name}
          />
          <Input
            label="Street address"
            required
            placeholder="e.g. Plot 32910, Broadhurst, Gaborone"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            onBlur={(e) => validateField('address', e.target.value)}
            error={errors.address}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Owner name"
              required
              placeholder="e.g. Kgosi Holdings"
              value={form.ownerName}
              onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
              onBlur={(e) => validateField('ownerName', e.target.value)}
              error={errors.ownerName}
            />
            <Input
              label="Owner email"
              type="email"
              required
              placeholder="owner@example.com"
              value={form.ownerEmail}
              onChange={(e) => setForm({ ...form, ownerEmail: e.target.value })}
              onBlur={(e) => validateField('ownerEmail', e.target.value)}
              error={errors.ownerEmail}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Initial units"
              type="number"
              min={1}
              required
              value={form.initialUnits}
              onChange={(e) => setForm({ ...form, initialUnits: e.target.value })}
              onBlur={(e) => validateField('initialUnits', e.target.value)}
              error={errors.initialUnits}
            />
            <Input
              label="Default monthly rent"
              type="number"
              min={1}
              required
              value={form.defaultRent}
              onChange={(e) => setForm({ ...form, defaultRent: e.target.value })}
              onBlur={(e) => validateField('defaultRent', e.target.value)}
              error={errors.defaultRent}
            />
          </div>
        </form>
      </Modal>
    </div>
  );
};
