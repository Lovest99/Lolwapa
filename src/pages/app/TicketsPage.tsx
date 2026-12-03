// src/pages/app/TicketsPage.tsx
import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, RotateCcw, Wrench } from 'lucide-react';
import { lolwapaApi } from '../../../packages/core/api-client/lolwapa';
import {
  CATEGORY_LABELS,
  TICKET_STATUS_LABELS,
  URGENCY_LABELS,
  formatCurrency,
  formatDateTime,
  getSlaInfo,
  validators,
  type TicketCategory,
  type TicketStatus,
  type TicketUrgency,
} from '../../../packages/core/schemas/lolwapa';
import {
  Button,
  Checkbox,
  Drawer,
  EmptyState,
  Input,
  KanbanBoard,
  Modal,
  PhotoUpload,
  Select,
  Skeleton,
  Textarea,
  TicketStatusPill,
  UrgencyChip,
  useToast,
  type KanbanTicketItem,
  type UploadedPhoto,
} from '../../../packages/ui';
import { useLolwapaQuery, useOptimisticMutation } from '../../hooks/useLolwapaData';

export const TicketsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { pushToast } = useToast();
  const runOptimistic = useOptimisticMutation();

  const { data, setData, loading, error, reload } = useLolwapaQuery(() =>
    lolwapaApi.listTicketsData()
  );

  const currency = lolwapaApi.getSnapshot().settings.org.currency;

  const [propertyFilter, setPropertyFilter] = useState(searchParams.get('property') ?? 'all');
  const [urgencyFilter, setUrgencyFilter] = useState(searchParams.get('urgency') ?? 'all');
  const [vendorFilter, setVendorFilter] = useState('all');
  const [slaBreachedOnly, setSlaBreachedOnly] = useState(false);

  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(
    searchParams.get('ticket')
  );
  const [noteText, setNoteText] = useState('');
  const [noteError, setNoteError] = useState<string | null>(null);
  const [lightboxPhoto, setLightboxPhoto] = useState<string | null>(null);

  // New ticket modal
  const [newOpen, setNewOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newForm, setNewForm] = useState({
    propertyId: '',
    unitId: '',
    category: 'plumbing' as TicketCategory,
    urgency: 'medium' as TicketUrgency,
    title: '',
    description: '',
    vendorId: '',
  });
  const [newPhotos, setNewPhotos] = useState<UploadedPhoto[]>([]);
  const [newErrors, setNewErrors] = useState<Record<string, string | null>>({});

  useEffect(() => {
    const paramId = searchParams.get('ticket');
    const paramUrgency = searchParams.get('urgency');
    const paramProp = searchParams.get('property');
    if (paramId) setSelectedTicketId(paramId);
    if (paramUrgency) setUrgencyFilter(paramUrgency);
    if (paramProp) setPropertyFilter(paramProp);
  }, [searchParams]);

  const tickets = data?.tickets ?? [];
  const properties = data?.properties ?? [];
  const units = data?.units ?? [];
  const vendors = data?.vendors ?? [];

  const hasActiveFilters =
    propertyFilter !== 'all' ||
    urgencyFilter !== 'all' ||
    vendorFilter !== 'all' ||
    slaBreachedOnly;

  const clearFilters = () => {
    setPropertyFilter('all');
    setUrgencyFilter('all');
    setVendorFilter('all');
    setSlaBreachedOnly(false);
  };

  const selectedTicket = useMemo(
    () => tickets.find((t) => t.id === selectedTicketId) ?? null,
    [tickets, selectedTicketId]
  );

  const filteredItems = useMemo<KanbanTicketItem[]>(() => {
    return tickets
      .filter((t) => {
        if (propertyFilter !== 'all' && t.propertyId !== propertyFilter) return false;
        if (urgencyFilter !== 'all' && t.urgency !== urgencyFilter) return false;
        if (vendorFilter !== 'all') {
          if (vendorFilter === 'unassigned' && t.vendorId) return false;
          if (vendorFilter !== 'unassigned' && t.vendorId !== vendorFilter) return false;
        }
        if (slaBreachedOnly && !getSlaInfo(t.slaDueAt, t.status).breached) return false;
        return true;
      })
      .map((ticket) => {
        const prop = properties.find((p) => p.id === ticket.propertyId);
        const unit = units.find((u) => u.id === ticket.unitId);
        const vendor = vendors.find((v) => v.id === ticket.vendorId);
        return {
          ticket,
          unitLabel: unit?.label ?? 'Unit',
          propertyName: prop?.name ?? 'Property',
          vendor,
        };
      });
  }, [tickets, properties, units, vendors, propertyFilter, urgencyFilter, vendorFilter, slaBreachedOnly]);

  const handleMoveStatus = async (ticketId: string, newStatus: TicketStatus) => {
    if (!data) return;
    await runOptimistic({
      applyOptimistic: () => {
        const prev = data;
        setData({
          ...data,
          tickets: data.tickets.map((t) =>
            t.id === ticketId ? { ...t, status: newStatus } : t
          ),
        });
        return () => setData(prev);
      },
      mutation: () => lolwapaApi.updateTicketStatus(ticketId, newStatus),
      successTitle: `Moved to ${TICKET_STATUS_LABELS[newStatus]}`,
      errorTitle: 'Could not update ticket status',
    });
  };

  const handleAssignVendor = async (ticketId: string, vendorId: string) => {
    if (!data) return;
    const v = vendors.find((x) => x.id === vendorId);
    await runOptimistic({
      applyOptimistic: () => {
        const prev = data;
        setData({
          ...data,
          tickets: data.tickets.map((t) =>
            t.id === ticketId
              ? {
                  ...t,
                  vendorId: vendorId || undefined,
                  status:
                    vendorId && (t.status === 'new' || t.status === 'triaged')
                      ? 'assigned'
                      : t.status,
                }
              : t
          ),
        });
        return () => setData(prev);
      },
      mutation: () => lolwapaApi.assignTicketVendor(ticketId, vendorId || undefined),
      successTitle: v ? `Assigned to ${v.name}` : 'Vendor unassigned',
      errorTitle: 'Could not update vendor assignment',
    });
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !data) return;
    const err = validators.required(noteText, 'a note');
    setNoteError(err);
    if (err) return;

    const note = noteText.trim();
    setNoteText('');
    setNoteError(null);

    await runOptimistic({
      applyOptimistic: () => {
        const prev = data;
        setData({
          ...data,
          tickets: data.tickets.map((t) =>
            t.id === selectedTicket.id
              ? {
                  ...t,
                  events: [
                    ...t.events,
                    {
                      id: `tmp_${Date.now()}`,
                      ticketId: t.id,
                      actorName: 'You',
                      actorRole: 'manager',
                      type: 'note',
                      message: note,
                      createdAt: new Date().toISOString(),
                    },
                  ],
                }
              : t
          ),
        });
        return () => setData(prev);
      },
      mutation: () => lolwapaApi.addTicketNote(selectedTicket.id, note),
      successTitle: 'Note added to timeline',
      errorTitle: 'Could not add note',
    });
  };

  const availableUnits = units.filter(
    (u) => u.propertyId === (newForm.propertyId || properties[0]?.id)
  );

  const validateNewField = (field: 'title' | 'description', val: string) => {
    const err = validators.required(
      val,
      field === 'title' ? 'a short issue summary' : 'a description'
    );
    setNewErrors((p) => ({ ...p, [field]: err }));
    return err;
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    const e1 = validateNewField('title', newForm.title);
    const e2 = validateNewField('description', newForm.description);
    if (e1 || e2) return;

    const propId = newForm.propertyId || properties[0]?.id;
    const unitId = newForm.unitId || availableUnits[0]?.id;
    if (!propId || !unitId) {
      pushToast({
        variant: 'error',
        title: 'Property and unit required',
        description: 'Create a property and unit before opening a maintenance ticket.',
      });
      return;
    }

    setCreating(true);
    try {
      const created = await lolwapaApi.createTicket({
        propertyId: propId,
        unitId,
        category: newForm.category,
        urgency: newForm.urgency,
        title: newForm.title,
        description: newForm.description,
        vendorId: newForm.vendorId || undefined,
        photos: newPhotos.map((p) => p.dataUrl),
      });
      pushToast({
        variant: 'success',
        title: `Ticket ${created.code} created`,
        description: created.title,
      });
      setNewOpen(false);
      setNewForm({
        propertyId: '',
        unitId: '',
        category: 'plumbing',
        urgency: 'medium',
        title: '',
        description: '',
        vendorId: '',
      });
      setNewPhotos([]);
      setNewErrors({});
    } catch (err) {
      pushToast({
        variant: 'error',
        title: 'Could not create ticket',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setCreating(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <Skeleton className="h-7 w-40" />
          <Skeleton className="h-10 w-32" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-6 gap-3.5">
          {[1, 2, 3, 4, 5, 6].map((col) => (
            <div key={col} className="bg-slate-200/50 rounded-xl p-3 space-y-2.5 min-h-[260px]">
              <Skeleton className="h-6 w-24" />
              <Skeleton className="h-28 w-full rounded-lg" />
              <Skeleton className="h-24 w-full rounded-lg" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <EmptyState
        title="Could not load tickets"
        description={error}
        ctaLabel="Retry"
        onCta={reload}
      />
    );
  }

  const activeProp = selectedTicket
    ? properties.find((p) => p.id === selectedTicket.propertyId)
    : undefined;
  const activeUnit = selectedTicket
    ? units.find((u) => u.id === selectedTicket.unitId)
    : undefined;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-bold text-slate-950 tracking-tight leading-tight">
            Maintenance tickets
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {filteredItems.length} of {tickets.length}{' '}
            {tickets.length === 1 ? 'ticket' : 'tickets'} shown · drag or tap to update stage
          </p>
        </div>
        <Button
          onClick={() => {
            setNewForm((prev) => ({
              ...prev,
              propertyId: properties[0]?.id ?? '',
              unitId: units.find((u) => u.propertyId === properties[0]?.id)?.id ?? '',
            }));
            setNewOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          New ticket
        </Button>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1">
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
            aria-label="Filter by urgency"
            value={urgencyFilter}
            onChange={(e) => setUrgencyFilter(e.target.value)}
            options={[
              { value: 'all', label: 'All urgencies' },
              ...Object.entries(URGENCY_LABELS).map(([value, label]) => ({ value, label })),
            ]}
          />
          <Select
            aria-label="Filter by vendor"
            value={vendorFilter}
            onChange={(e) => setVendorFilter(e.target.value)}
            options={[
              { value: 'all', label: 'All vendors' },
              { value: 'unassigned', label: 'Unassigned only' },
              ...vendors.map((v) => ({ value: v.id, label: `${v.name} (${v.trade})` })),
            ]}
          />
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <Checkbox
            label="SLA breached only"
            checked={slaBreachedOnly}
            onChange={(e) => setSlaBreachedOnly(e.target.checked)}
          />
          {hasActiveFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </Button>
          )}
        </div>
      </div>

      {tickets.length === 0 ? (
        <EmptyState
          icon={<Wrench className="h-5 w-5" />}
          title="No maintenance tickets yet"
          description="Log a maintenance issue from the dashboard or let tenants report issues directly via their portal."
          ctaLabel="New ticket"
          onCta={() => setNewOpen(true)}
        />
      ) : filteredItems.length === 0 ? (
        <EmptyState
          title="No tickets match your filters"
          description="Adjust your property, urgency, vendor, or SLA filter to see tickets."
          ctaLabel="Clear filters"
          onCta={clearFilters}
        />
      ) : (
        <KanbanBoard
          items={filteredItems}
          onSelectTicket={(t) => setSelectedTicketId(t.id)}
          onMoveStatus={handleMoveStatus}
        />
      )}

      {/* Ticket Detail Drawer */}
      <Drawer
        open={Boolean(selectedTicket)}
        onClose={() => {
          setSelectedTicketId(null);
          if (searchParams.get('ticket')) {
            searchParams.delete('ticket');
            setSearchParams(searchParams, { replace: true });
          }
        }}
        title={selectedTicket ? `${selectedTicket.code} · ${selectedTicket.title}` : ''}
        subtitle={
          selectedTicket
            ? `${activeProp?.name ?? ''} · ${activeUnit?.label ?? ''} · ${
                CATEGORY_LABELS[selectedTicket.category]
              }`
            : undefined
        }
        size="lg"
      >
        {selectedTicket && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-2">
              <TicketStatusPill status={selectedTicket.status} />
              <UrgencyChip urgency={selectedTicket.urgency} />
              <span
                className={`text-xs font-mono tabular-nums ${
                  getSlaInfo(selectedTicket.slaDueAt, selectedTicket.status).breached
                    ? 'text-red-700 font-semibold'
                    : 'text-slate-500'
                }`}
              >
                {getSlaInfo(selectedTicket.slaDueAt, selectedTicket.status).label}
              </span>
              {selectedTicket.costAmount ? (
                <span className="text-xs font-mono tabular-nums text-slate-700">
                  · Cost: {formatCurrency(selectedTicket.costAmount, currency)}
                </span>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <h3 className="text-sm font-semibold text-slate-900">Description</h3>
              <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
                {selectedTicket.description}
              </p>
            </div>

            {selectedTicket.photos.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-slate-900">
                  Photos ({selectedTicket.photos.length})
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {selectedTicket.photos.map((src, i) => (
                    <button
                      key={`${src}-${i}`}
                      type="button"
                      onClick={() => setLightboxPhoto(src)}
                      className="aspect-[4/3] rounded-xl overflow-hidden border border-slate-200 bg-slate-100 cursor-pointer"
                    >
                      <img
                        src={src}
                        alt={`Ticket photo ${i + 1}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover hover:scale-105 transition-transform duration-150"
                      />
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-200">
              <Select
                label="Update status"
                value={selectedTicket.status}
                onChange={(e) =>
                  handleMoveStatus(selectedTicket.id, e.target.value as TicketStatus)
                }
                options={Object.entries(TICKET_STATUS_LABELS).map(([value, label]) => ({
                  value,
                  label,
                }))}
              />
              <Select
                label="Assign vendor"
                value={selectedTicket.vendorId ?? ''}
                onChange={(e) => handleAssignVendor(selectedTicket.id, e.target.value)}
                options={[
                  { value: '', label: 'Unassigned' },
                  ...vendors.map((v) => ({
                    value: v.id,
                    label: `${v.name} · ${CATEGORY_LABELS[v.trade]}`,
                  })),
                ]}
              />
            </div>

            <form onSubmit={handleAddNote} className="space-y-2.5 pt-4 border-t border-slate-200">
              <Textarea
                label="Add internal note"
                placeholder="Log vendor ETA, parts quote, or tenant access instructions..."
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                onBlur={(e) => {
                  if (noteError) setNoteError(validators.required(e.target.value, 'a note'));
                }}
                error={noteError}
                rows={2}
              />
              <div className="flex justify-end">
                <Button type="submit" size="sm" variant="secondary">
                  Add note
                </Button>
              </div>
            </form>

            <div className="space-y-3 pt-4 border-t border-slate-200">
              <h3 className="text-sm font-semibold text-slate-900">Activity timeline</h3>
              <ol className="space-y-3">
                {selectedTicket.events.map((ev) => (
                  <li
                    key={ev.id}
                    className="rounded-xl bg-slate-50 border border-slate-200/70 p-3.5 text-sm"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="font-medium text-slate-900">
                        {ev.actorName}{' '}
                        <span className="font-normal text-slate-500">({ev.actorRole})</span>
                      </span>
                      <span className="font-mono tabular-nums">{formatDateTime(ev.createdAt)}</span>
                    </div>
                    <p className="text-slate-700 mt-1 leading-relaxed">{ev.message}</p>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        )}
      </Drawer>

      {/* Photo Lightbox */}
      <Modal
        open={Boolean(lightboxPhoto)}
        onClose={() => setLightboxPhoto(null)}
        title="Inspection photo"
        size="lg"
      >
        {lightboxPhoto && (
          <img
            src={lightboxPhoto}
            alt="Full inspection photo"
            referrerPolicy="no-referrer"
            className="w-full rounded-xl border border-slate-200 object-contain max-h-[70vh]"
          />
        )}
      </Modal>

      {/* New Ticket Modal */}
      <Modal
        open={newOpen}
        onClose={() => setNewOpen(false)}
        title="New maintenance ticket"
        subtitle="Open a work order and optionally dispatch a vendor immediately."
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setNewOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="new-ticket-form" loading={creating}>
              Create ticket
            </Button>
          </>
        }
      >
        <form id="new-ticket-form" onSubmit={handleCreateTicket} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Property"
              value={newForm.propertyId || properties[0]?.id || ''}
              onChange={(e) => {
                const pid = e.target.value;
                setNewForm({
                  ...newForm,
                  propertyId: pid,
                  unitId: units.find((u) => u.propertyId === pid)?.id ?? '',
                });
              }}
              options={properties.map((p) => ({ value: p.id, label: p.name }))}
            />
            <Select
              label="Unit"
              value={newForm.unitId || availableUnits[0]?.id || ''}
              onChange={(e) => setNewForm({ ...newForm, unitId: e.target.value })}
              options={availableUnits.map((u) => ({ value: u.id, label: u.label }))}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Select
              label="Category"
              value={newForm.category}
              onChange={(e) =>
                setNewForm({ ...newForm, category: e.target.value as TicketCategory })
              }
              options={Object.entries(CATEGORY_LABELS).map(([value, label]) => ({ value, label }))}
            />
            <Select
              label="Urgency"
              value={newForm.urgency}
              onChange={(e) =>
                setNewForm({ ...newForm, urgency: e.target.value as TicketUrgency })
              }
              options={Object.entries(URGENCY_LABELS).map(([value, label]) => ({ value, label }))}
            />
            <Select
              label="Assign vendor (optional)"
              value={newForm.vendorId}
              onChange={(e) => setNewForm({ ...newForm, vendorId: e.target.value })}
              options={[
                { value: '', label: 'Leave unassigned' },
                ...vendors.map((v) => ({ value: v.id, label: `${v.name} (${v.trade})` })),
              ]}
            />
          </div>
          <Input
            label="Issue summary"
            required
            placeholder="e.g. Leaking geyser relief valve in roof void"
            value={newForm.title}
            onChange={(e) => setNewForm({ ...newForm, title: e.target.value })}
            onBlur={(e) => validateNewField('title', e.target.value)}
            error={newErrors.title}
          />
          <Textarea
            label="Description"
            required
            placeholder="Describe location, severity, and access window for the vendor..."
            value={newForm.description}
            onChange={(e) => setNewForm({ ...newForm, description: e.target.value })}
            onBlur={(e) => validateNewField('description', e.target.value)}
            error={newErrors.description}
          />
          <PhotoUpload photos={newPhotos} onChange={setNewPhotos} maxPhotos={4} />
        </form>
      </Modal>
    </div>
  );
};
