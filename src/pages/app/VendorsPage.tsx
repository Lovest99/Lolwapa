// src/pages/app/VendorsPage.tsx
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ExternalLink, HardHat, Pencil, Phone, Plus, Send } from 'lucide-react';
import { lolwapaApi } from '../../../packages/core/api-client/lolwapa';
import {
  CATEGORY_LABELS,
  validators,
  type TicketCategory,
  type Vendor,
} from '../../../packages/core/schemas/lolwapa';
import {
  Button,
  EmptyState,
  Input,
  Modal,
  Select,
  Skeleton,
  useToast,
} from '../../../packages/ui';
import { useLolwapaQuery, useOptimisticMutation } from '../../hooks/useLolwapaData';

export const VendorsPage: React.FC = () => {
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const runOptimistic = useOptimisticMutation();
  const { data, setData, loading, error, reload } = useLolwapaQuery(() =>
    lolwapaApi.listVendors()
  );

  const [modalOpen, setModalOpen] = useState(false);
  const [editingVendor, setEditingVendor] = useState<Vendor | null>(null);
  const [form, setForm] = useState({
    name: '',
    company: '',
    trade: 'plumbing' as TicketCategory,
    phone: '',
    email: '',
  });
  const [errors, setErrors] = useState<Record<string, string | null>>({});

  const openAdd = () => {
    setEditingVendor(null);
    setForm({ name: '', company: '', trade: 'plumbing', phone: '', email: '' });
    setErrors({});
    setModalOpen(true);
  };

  const openEdit = (v: Vendor) => {
    setEditingVendor(v);
    setForm({
      name: v.name,
      company: v.company,
      trade: v.trade,
      phone: v.phone,
      email: v.email,
    });
    setErrors({});
    setModalOpen(true);
  };

  const validateField = (field: keyof typeof form, val: string) => {
    let err: string | null = null;
    if (field === 'name') err = validators.required(val, 'a contact name');
    if (field === 'company') err = validators.required(val, 'a company name');
    if (field === 'phone') err = validators.phone(val);
    if (field === 'email') err = validators.email(val);
    setErrors((p) => ({ ...p, [field]: err }));
    return err;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const fields: (keyof typeof form)[] = ['name', 'company', 'phone', 'email'];
    if (fields.some((f) => validateField(f, form[f]))) return;

    const payload = {
      id: editingVendor?.id,
      name: form.name.trim(),
      company: form.company.trim(),
      trade: form.trade,
      phone: form.phone.trim(),
      email: form.email.trim(),
    };
    setModalOpen(false);

    if (!data) return;
    await runOptimistic({
      applyOptimistic: () => {
        const prev = data;
        if (payload.id) {
          const targetId = payload.id;
          setData({
            ...data,
            vendors: data.vendors.map((v) =>
              v.id === targetId
                ? {
                    ...v,
                    name: payload.name,
                    company: payload.company,
                    trade: payload.trade,
                    phone: payload.phone,
                    email: payload.email,
                  }
                : v
            ),
          });
        } else {
          setData({
            ...data,
            vendors: [
              {
                name: payload.name,
                company: payload.company,
                trade: payload.trade,
                phone: payload.phone,
                email: payload.email,
                id: `tmp_${Date.now()}`,
                portalToken: 'vtok_pending',
              },
              ...data.vendors,
            ],
          });
        }
        return () => setData(prev);
      },
      mutation: () => lolwapaApi.saveVendor(payload),
      successTitle: payload.id ? `${payload.name} updated` : `${payload.name} added`,
      errorTitle: 'Could not save vendor',
    });
  };

  const handleSendLink = async (v: Vendor) => {
    try {
      const res = await lolwapaApi.sendVendorLink(v.id);
      if (navigator.clipboard) {
        navigator.clipboard.writeText(res.portalUrl).catch(() => {});
      }
      pushToast({
        variant: 'success',
        title: `Vendor link sent to ${res.vendorName}`,
        description: `Copied ${res.portalUrl} to clipboard.`,
        actionLabel: 'Open vendor portal',
        onAction: () => navigate(`/v/${v.portalToken}`),
      });
    } catch (err) {
      pushToast({
        variant: 'error',
        title: 'Could not send vendor link',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    }
  };

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Skeleton className="h-7 w-36" />
          <Skeleton className="h-10 w-32" />
        </div>
        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 space-y-3">
          {[1, 2, 3, 4].map((n) => (
            <Skeleton key={n} className="h-12 w-full" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <EmptyState
        title="Could not load vendors"
        description={error}
        ctaLabel="Retry"
        onCta={reload}
      />
    );
  }

  const vendors = data?.vendors ?? [];
  const tickets = data?.tickets ?? [];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-bold text-slate-950 tracking-tight leading-tight">
            Vendors
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Contractors with scoped mobile work-order links.
          </p>
        </div>
        <Button onClick={openAdd}>
          <Plus className="h-4 w-4" />
          Add vendor
        </Button>
      </div>

      {vendors.length === 0 ? (
        <EmptyState
          icon={<HardHat className="h-5 w-5" />}
          title="No vendors added yet"
          description="Add plumbers, electricians, and maintenance contractors so you can assign tickets and send mobile work-order links."
          ctaLabel="Add vendor"
          onCta={openAdd}
        />
      ) : (
        <>
          {/* Mobile Native Cards (< md / 375px) */}
          <div className="md:hidden space-y-3">
            {vendors.map((v) => {
              const vendorTickets = tickets.filter((t) => t.vendorId === v.id);
              const openCount = vendorTickets.filter(
                (t) => t.status !== 'resolved' && t.status !== 'closed'
              ).length;
              return (
                <div
                  key={v.id}
                  className="bg-white border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] rounded-2xl p-4 space-y-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-base font-semibold text-slate-950 truncate">{v.name}</p>
                      <p className="text-xs text-slate-500 truncate mt-0.5">
                        {v.company} · {CATEGORY_LABELS[v.trade]}
                      </p>
                    </div>
                    <div className="text-right text-xs font-mono tabular-nums shrink-0">
                      <p className="font-semibold text-slate-950">{openCount} open</p>
                      <p className="text-slate-500">{vendorTickets.length} total</p>
                    </div>
                  </div>

                  <a
                    href={`tel:${v.phone}`}
                    className="inline-flex items-center gap-2 text-sm font-mono text-slate-700 hover:text-slate-950"
                  >
                    <Phone className="h-3.5 w-3.5 text-slate-400" />
                    {v.phone}
                  </a>

                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
                    <Button size="sm" variant="secondary" fullWidth onClick={() => openEdit(v)}>
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </Button>
                    <Button size="sm" variant="secondary" fullWidth onClick={() => handleSendLink(v)}>
                      <Send className="h-3.5 w-3.5" />
                      Send link
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      fullWidth
                      className="col-span-2"
                      onClick={() => navigate(`/v/${v.portalToken}`)}
                    >
                      Open vendor portal
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table (md+) */}
          <div className="hidden md:block bg-white border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200/80 bg-slate-50/70 text-xs text-slate-500">
                    <th className="text-left font-medium px-4 py-3">Vendor</th>
                    <th className="text-left font-medium px-4 py-3">Trade</th>
                    <th className="text-left font-medium px-4 py-3">Phone</th>
                    <th className="text-right font-medium px-4 py-3">Assigned</th>
                    <th className="text-right font-medium px-4 py-3">Open</th>
                    <th className="text-right font-medium px-4 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {vendors.map((v) => {
                    const vendorTickets = tickets.filter((t) => t.vendorId === v.id);
                    const openCount = vendorTickets.filter(
                      (t) => t.status !== 'resolved' && t.status !== 'closed'
                    ).length;

                    return (
                      <tr key={v.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-4 py-3.5">
                          <p className="font-medium text-slate-950">{v.name}</p>
                          <p className="text-xs text-slate-500">{v.company}</p>
                        </td>
                        <td className="px-4 py-3.5 text-slate-700 whitespace-nowrap">
                          {CATEGORY_LABELS[v.trade]}
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs text-slate-700 whitespace-nowrap">
                          {v.phone}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono tabular-nums text-slate-700">
                          {vendorTickets.length}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono tabular-nums font-semibold text-slate-950">
                          {openCount}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button size="sm" variant="secondary" onClick={() => openEdit(v)}>
                              <Pencil className="h-3.5 w-3.5" />
                              Edit
                            </Button>
                            <Button size="sm" variant="secondary" onClick={() => handleSendLink(v)}>
                              <Send className="h-3.5 w-3.5" />
                              Send vendor link
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => navigate(`/v/${v.portalToken}`)}
                              aria-label={`Preview ${v.name} portal`}
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </Button>
                          </div>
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

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingVendor ? `Edit ${editingVendor.name}` : 'Add vendor'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="vendor-form">
              {editingVendor ? 'Save changes' : 'Add vendor'}
            </Button>
          </>
        }
      >
        <form id="vendor-form" onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Contact name"
              required
              placeholder="e.g. Kagiso Rantao"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              onBlur={(e) => validateField('name', e.target.value)}
              error={errors.name}
            />
            <Input
              label="Company"
              required
              placeholder="e.g. Gaborone Rapid Plumbing"
              value={form.company}
              onChange={(e) => setForm({ ...form, company: e.target.value })}
              onBlur={(e) => validateField('company', e.target.value)}
              error={errors.company}
            />
          </div>
          <Select
            label="Primary trade"
            value={form.trade}
            onChange={(e) => setForm({ ...form, trade: e.target.value as TicketCategory })}
            options={Object.entries(CATEGORY_LABELS).map(([value, label]) => ({ value, label }))}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Phone"
              required
              placeholder="+267 71 605 221"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              onBlur={(e) => validateField('phone', e.target.value)}
              error={errors.phone}
            />
            <Input
              label="Email"
              type="email"
              required
              placeholder="dispatch@vendor.co.bw"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              onBlur={(e) => validateField('email', e.target.value)}
              error={errors.email}
            />
          </div>
        </form>
      </Modal>
    </div>
  );
};
