// src/pages/app/PropertyDetailPage.tsx
import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Building2, FilePlus2, Pencil, Wrench } from 'lucide-react';
import { lolwapaApi } from '../../../packages/core/api-client/lolwapa';
import {
  formatCurrency,
  validators,
  type Unit,
  type UnitStatus,
} from '../../../packages/core/schemas/lolwapa';
import {
  Button,
  EmptyState,
  FluidGloss,
  Input,
  Modal,
  Select,
  Skeleton,
  Tabs,
  UnitStatusPill,
  useToast,
} from '../../../packages/ui';
import { Estate3DViewer } from '../../components/webgl/Estate3DViewer';
import { useLolwapaQuery, useOptimisticMutation } from '../../hooks/useLolwapaData';

type UnitFilterTab = 'all' | UnitStatus;

export const PropertyDetailPage: React.FC = () => {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const runOptimistic = useOptimisticMutation();

  const { data, setData, loading, error, reload } = useLolwapaQuery(
    () => lolwapaApi.getPropertyDetail(id),
    [id]
  );

  const activeOrg = lolwapaApi.getSnapshot().settings.org;
  const currency = activeOrg.currency;
  const [unitTab, setUnitTab] = useState<UnitFilterTab>('all');
  const [selectedUnitId, setSelectedUnitId] = useState<string | null>(null);

  // Edit unit modal state
  const [editingUnit, setEditingUnit] = useState<Unit | null>(null);
  const [editForm, setEditForm] = useState({
    label: '',
    monthlyRent: '',
    bedrooms: '2',
    status: 'vacant' as UnitStatus,
  });
  const [editErrors, setEditErrors] = useState<Record<string, string | null>>({});

  // Create lease modal state
  const [leaseUnit, setLeaseUnit] = useState<Unit | null>(null);
  const [leaseSaving, setLeaseSaving] = useState(false);
  const [leaseForm, setLeaseForm] = useState({
    tenantName: '',
    tenantPhone: '',
    tenantEmail: '',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10),
    monthlyRent: '',
    depositAmount: '',
  });
  const [leaseErrors, setLeaseErrors] = useState<Record<string, string | null>>({});

  const units = data?.units ?? [];
  const filteredUnits = useMemo(
    () => (unitTab === 'all' ? units : units.filter((u) => u.status === unitTab)),
    [units, unitTab]
  );

  const openEditUnit = (unit: Unit) => {
    setEditingUnit(unit);
    setEditForm({
      label: unit.label,
      monthlyRent: String(unit.monthlyRent),
      bedrooms: String(unit.bedrooms),
      status: unit.status,
    });
    setEditErrors({});
  };

  const openCreateLease = (unit: Unit) => {
    setLeaseUnit(unit);
    setLeaseForm({
      tenantName: '',
      tenantPhone: '',
      tenantEmail: '',
      startDate: new Date().toISOString().slice(0, 10),
      endDate: new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10),
      monthlyRent: String(unit.monthlyRent),
      depositAmount: String(unit.monthlyRent),
    });
    setLeaseErrors({});
  };

  const validateEditField = (field: keyof typeof editForm, val: string) => {
    let err: string | null = null;
    if (field === 'label') err = validators.required(val, 'a unit label');
    if (field === 'monthlyRent') err = validators.positiveNumber(val, 'monthly rent');
    setEditErrors((p) => ({ ...p, [field]: err }));
    return err;
  };

  const handleSaveUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUnit || !data) return;
    const e1 = validateEditField('label', editForm.label);
    const e2 = validateEditField('monthlyRent', editForm.monthlyRent);
    if (e1 || e2) return;

    const unitToUpdate = editingUnit;
    const patch = {
      label: editForm.label.trim(),
      monthlyRent: Number(editForm.monthlyRent),
      bedrooms: Number(editForm.bedrooms) || 1,
      status: editForm.status,
    };
    setEditingUnit(null);

    await runOptimistic({
      applyOptimistic: () => {
        const previous = data;
        setData({
          ...data,
          units: data.units.map((u) => (u.id === unitToUpdate.id ? { ...u, ...patch } : u)),
        });
        return () => setData(previous);
      },
      mutation: () => lolwapaApi.updateUnit(unitToUpdate.id, patch),
      successTitle: `${patch.label} updated`,
      errorTitle: `Could not update ${unitToUpdate.label}`,
    });
  };

  const validateLeaseField = (field: keyof typeof leaseForm, val: string) => {
    let err: string | null = null;
    if (field === 'tenantName') err = validators.required(val, 'tenant full name');
    if (field === 'tenantPhone') err = validators.phone(val);
    if (field === 'tenantEmail') err = validators.email(val);
    if (field === 'monthlyRent') err = validators.positiveNumber(val, 'monthly rent');
    if (field === 'depositAmount') err = validators.positiveNumber(val, 'deposit amount');
    if (field === 'endDate') err = validators.dateRange(leaseForm.startDate, val);
    setLeaseErrors((p) => ({ ...p, [field]: err }));
    return err;
  };

  const handleCreateLease = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leaseUnit || !data?.property) return;
    const fields: (keyof typeof leaseForm)[] = [
      'tenantName',
      'tenantPhone',
      'tenantEmail',
      'monthlyRent',
      'depositAmount',
      'endDate',
    ];
    if (fields.some((f) => validateLeaseField(f, leaseForm[f]))) return;

    setLeaseSaving(true);
    try {
      await lolwapaApi.createLease({
        propertyId: data.property.id,
        unitId: leaseUnit.id,
        tenantName: leaseForm.tenantName,
        tenantPhone: leaseForm.tenantPhone,
        tenantEmail: leaseForm.tenantEmail,
        startDate: leaseForm.startDate,
        endDate: leaseForm.endDate,
        monthlyRent: Number(leaseForm.monthlyRent),
        depositAmount: Number(leaseForm.depositAmount),
      });
      pushToast({
        variant: 'success',
        title: `Lease created for ${leaseUnit.label}`,
        description: `${leaseForm.tenantName} is now the active tenant.`,
      });
      setLeaseUnit(null);
    } catch (err) {
      pushToast({
        variant: 'error',
        title: 'Could not create lease',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setLeaseSaving(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-5 w-32" />
        <div className="surface-card p-6 space-y-2">
          <Skeleton className="h-7 w-64" />
          <Skeleton className="h-4 w-80" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="surface-card p-5 space-y-3">
              <Skeleton className="h-5 w-28" />
              <Skeleton className="h-4 w-36" />
              <Skeleton className="h-9 w-full" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error || !data?.property) {
    return (
      <EmptyState
        icon={<Building2 className="h-5 w-5" />}
        title="Property not found"
        description={error ?? 'This property may have been removed or the link is outdated.'}
        ctaLabel="Back to properties"
        onCta={() => navigate('/app/properties')}
      />
    );
  }

  const { property, tenants, tickets } = data;
  const occupiedUnits = units.filter((u) => u.status === 'occupied');
  const vacantUnits = units.filter((u) => u.status === 'vacant');
  const maintenanceUnits = units.filter((u) => u.status === 'maintenance');
  const activeRentRoll = occupiedUnits.reduce((s, u) => s + u.monthlyRent, 0);
  const potentialRentRoll = units.reduce((s, u) => s + u.monthlyRent, 0);

  return (
    <div className="space-y-5">
      <Link
        to="/app/properties"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-950 min-h-[44px] sm:min-h-0"
      >
        <ArrowLeft className="h-4 w-4" />
        All properties
      </Link>

      {/* Header: thumbnail + name, address, owner + rent roll summary */}
      <div className="surface-card p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 min-w-0">
          {property.imageUrl && (
            <img
              src={property.imageUrl}
              alt={property.name}
              referrerPolicy="no-referrer"
              className="h-36 sm:h-20 sm:w-32 w-full rounded-xl object-cover border border-slate-200 shrink-0"
            />
          )}
          <div className="space-y-1 min-w-0">
            <h1 className="text-2xl font-bold text-gradient-slate tracking-tight">{property.name}</h1>
            <p className="text-sm text-slate-600">{property.address}</p>
            <p className="text-xs text-slate-500">
              Owner: <span className="font-medium text-slate-800">{property.ownerName}</span> ·{' '}
              {property.ownerEmail}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 sm:flex sm:items-center gap-4 sm:gap-6 pt-3 lg:pt-0 border-t lg:border-t-0 border-slate-100 shrink-0">
          <div>
            <p className="text-xs text-slate-500">Occupancy</p>
            <p className="font-mono font-semibold tabular-nums text-slate-950 mt-0.5">
              {occupiedUnits.length}/{units.length}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Active rent roll</p>
            <p className="font-mono font-bold tabular-nums text-gradient-brand mt-0.5">
              {formatCurrency(activeRentRoll, currency)}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Full potential</p>
            <p className="font-mono font-medium tabular-nums text-slate-700 mt-0.5">
              {formatCurrency(potentialRentRoll, currency)}
            </p>
          </div>
        </div>
      </div>

      {/* Interactive 3D Architectural Estate & Unit Twin */}
      {units.length > 0 && (
        <Estate3DViewer
          propertyName={property.name}
          units={units}
          tenants={tenants}
          currency={currency}
          brandColor={activeOrg.brandColor}
          selectedUnitId={selectedUnitId}
          onSelectUnit={(unit) => {
            setSelectedUnitId(unit.id);
            if (unitTab !== 'all' && unitTab !== unit.status) {
              setUnitTab('all');
            }
          }}
        />
      )}

      {/* Unit Status Filter */}
      {units.length > 0 && (
        <div className="flex items-center justify-between gap-3">
          <Tabs<UnitFilterTab>
            value={unitTab}
            onChange={setUnitTab}
            options={[
              { value: 'all', label: 'All units', count: units.length },
              { value: 'occupied', label: 'Occupied', count: occupiedUnits.length },
              { value: 'vacant', label: 'Vacant', count: vacantUnits.length },
              { value: 'maintenance', label: 'Maintenance', count: maintenanceUnits.length },
            ]}
          />
        </div>
      )}

      {/* Units Grid */}
      {units.length === 0 ? (
        <EmptyState
          title="No units configured"
          description="Add units to begin assigning leases and tracking rent."
          ctaLabel="Reload property"
          onCta={reload}
        />
      ) : filteredUnits.length === 0 ? (
        <EmptyState
          title={`No ${unitTab} units`}
          description="Switch filter tabs to see all units in this property."
          ctaLabel="Show all units"
          onCta={() => setUnitTab('all')}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredUnits.map((unit) => {
            const tenant = tenants.find((t) => t.id === unit.currentTenantId);
            const openUnitTickets = tickets.filter(
              (t) => t.unitId === unit.id && t.status !== 'resolved' && t.status !== 'closed'
            ).length;

            return (
              <FluidGloss
                key={unit.id}
                onClick={() => setSelectedUnitId(unit.id)}
                className={`p-5 flex flex-col justify-between gap-4 cursor-pointer ${
                  selectedUnitId === unit.id
                    ? 'ring-2 ring-[var(--brand-color)] border-transparent'
                    : ''
                }`}
              >
                <div className="relative z-10 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-base font-semibold text-slate-950">{unit.label}</h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {unit.bedrooms} bed ·{' '}
                        <span className="font-mono tabular-nums font-semibold text-slate-800">
                          {formatCurrency(unit.monthlyRent, currency)}/mo
                        </span>
                      </p>
                    </div>
                    <UnitStatusPill status={unit.status} />
                  </div>

                  <div className="pt-2 text-sm text-slate-700">
                    {tenant ? (
                      <p className="truncate">
                        Tenant:{' '}
                        <span className="font-medium text-slate-950">{tenant.fullName}</span>
                      </p>
                    ) : (
                      <p className="text-slate-400">Vacant — ready for lease</p>
                    )}
                    {openUnitTickets > 0 && (
                      <p className="text-xs text-amber-700 font-medium mt-1">
                        {openUnitTickets} open maintenance{' '}
                        {openUnitTickets === 1 ? 'ticket' : 'tickets'}
                      </p>
                    )}
                  </div>
                </div>

                <div className="relative z-10 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2">
                  <Button variant="secondary" size="sm" onClick={() => openEditUnit(unit)}>
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => openCreateLease(unit)}>
                    <FilePlus2 className="h-3.5 w-3.5" />
                    Create lease
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => navigate(`/app/tickets?property=${property.id}`)}
                  >
                    <Wrench className="h-3.5 w-3.5" />
                    View tickets
                  </Button>
                </div>
              </FluidGloss>
            );
          })}
        </div>
      )}

      {/* Edit Unit Modal */}
      <Modal
        open={Boolean(editingUnit)}
        onClose={() => setEditingUnit(null)}
        title={`Edit ${editingUnit?.label ?? 'unit'}`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditingUnit(null)}>
              Cancel
            </Button>
            <Button type="submit" form="edit-unit-form">
              Save changes
            </Button>
          </>
        }
      >
        <form id="edit-unit-form" onSubmit={handleSaveUnit} className="space-y-4">
          <Input
            label="Unit label"
            required
            value={editForm.label}
            onChange={(e) => setEditForm({ ...editForm, label: e.target.value })}
            onBlur={(e) => validateEditField('label', e.target.value)}
            error={editErrors.label}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Monthly rent"
              type="number"
              required
              value={editForm.monthlyRent}
              onChange={(e) => setEditForm({ ...editForm, monthlyRent: e.target.value })}
              onBlur={(e) => validateEditField('monthlyRent', e.target.value)}
              error={editErrors.monthlyRent}
            />
            <Input
              label="Bedrooms"
              type="number"
              min={0}
              value={editForm.bedrooms}
              onChange={(e) => setEditForm({ ...editForm, bedrooms: e.target.value })}
            />
          </div>
          <Select
            label="Unit status"
            value={editForm.status}
            onChange={(e) => setEditForm({ ...editForm, status: e.target.value as UnitStatus })}
            options={[
              { value: 'occupied', label: 'Occupied' },
              { value: 'vacant', label: 'Vacant' },
              { value: 'maintenance', label: 'Maintenance' },
            ]}
          />
        </form>
      </Modal>

      {/* Create Lease Modal */}
      <Modal
        open={Boolean(leaseUnit)}
        onClose={() => setLeaseUnit(null)}
        title={`Create lease · ${leaseUnit?.label ?? ''}`}
        subtitle={property.name}
        footer={
          <>
            <Button variant="secondary" onClick={() => setLeaseUnit(null)}>
              Cancel
            </Button>
            <Button type="submit" form="create-lease-form" loading={leaseSaving}>
              Create lease
            </Button>
          </>
        }
      >
        <form id="create-lease-form" onSubmit={handleCreateLease} className="space-y-4">
          <Input
            label="Tenant full name"
            required
            placeholder="e.g. Kudzanai Moyo"
            value={leaseForm.tenantName}
            onChange={(e) => setLeaseForm({ ...leaseForm, tenantName: e.target.value })}
            onBlur={(e) => validateLeaseField('tenantName', e.target.value)}
            error={leaseErrors.tenantName}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Phone number"
              required
              placeholder="+263 77 234 5678"
              value={leaseForm.tenantPhone}
              onChange={(e) => setLeaseForm({ ...leaseForm, tenantPhone: e.target.value })}
              onBlur={(e) => validateLeaseField('tenantPhone', e.target.value)}
              error={leaseErrors.tenantPhone}
            />
            <Input
              label="Email address"
              type="email"
              required
              placeholder="kudzanai@example.co.zw"
              value={leaseForm.tenantEmail}
              onChange={(e) => setLeaseForm({ ...leaseForm, tenantEmail: e.target.value })}
              onBlur={(e) => validateLeaseField('tenantEmail', e.target.value)}
              error={leaseErrors.tenantEmail}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Lease start"
              type="date"
              required
              value={leaseForm.startDate}
              onChange={(e) => setLeaseForm({ ...leaseForm, startDate: e.target.value })}
            />
            <Input
              label="Lease end"
              type="date"
              required
              value={leaseForm.endDate}
              onChange={(e) => setLeaseForm({ ...leaseForm, endDate: e.target.value })}
              onBlur={(e) => validateLeaseField('endDate', e.target.value)}
              error={leaseErrors.endDate}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Monthly rent"
              type="number"
              required
              value={leaseForm.monthlyRent}
              onChange={(e) => setLeaseForm({ ...leaseForm, monthlyRent: e.target.value })}
              onBlur={(e) => validateLeaseField('monthlyRent', e.target.value)}
              error={leaseErrors.monthlyRent}
            />
            <Input
              label="Security deposit"
              type="number"
              required
              value={leaseForm.depositAmount}
              onChange={(e) => setLeaseForm({ ...leaseForm, depositAmount: e.target.value })}
              onBlur={(e) => validateLeaseField('depositAmount', e.target.value)}
              error={leaseErrors.depositAmount}
            />
          </div>
        </form>
      </Modal>
    </div>
  );
};
