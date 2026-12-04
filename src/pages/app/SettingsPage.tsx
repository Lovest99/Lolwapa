// src/pages/app/SettingsPage.tsx
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Trash2, UserPlus } from 'lucide-react';
import { lolwapaApi } from '../../../packages/core/api-client/lolwapa';
import {
  URGENCY_LABELS,
  formatShortDate,
  validators,
  type CurrencyCode,
  type Organization,
  type ReminderRule,
  type SlaConfig,
  type TeamRole,
} from '../../../packages/core/schemas/lolwapa';
import {
  Button,
  Checkbox,
  DiscHubAcceptedStrip,
  DiscHubLogo,
  EmptyState,
  Input,
  Modal,
  PhotoUpload,
  Select,
  Skeleton,
  Tabs,
  Textarea,
  useToast,
  type UploadedPhoto,
} from '../../../packages/ui';
import { useLolwapaQuery, useOptimisticMutation } from '../../hooks/useLolwapaData';

type SettingsTab = 'org' | 'rent' | 'sla' | 'team';

const TIMING_LABELS: Record<ReminderRule['timing'], string> = {
  before_due: 'Before due date',
  on_due: 'On due date',
  after_due: 'After due date',
  weekly_overdue: 'Weekly until paid',
};

const ROLE_LABELS: Record<TeamRole, string> = {
  owner: 'Owner',
  manager: 'Property manager',
  accountant: 'Accountant',
  maintenance_coordinator: 'Maintenance coordinator',
};

export const SettingsPage: React.FC = () => {
  const { pushToast } = useToast();
  const runOptimistic = useOptimisticMutation();
  const { data, setData, loading, error, reload } = useLolwapaQuery(() =>
    lolwapaApi.getSettings()
  );

  const [tab, setTab] = useState<SettingsTab>('org');

  // Local editable state synced from data
  const [orgForm, setOrgForm] = useState<Organization | null>(null);
  const [orgErrors, setOrgErrors] = useState<Record<string, string | null>>({});
  const [logoPhotos, setLogoPhotos] = useState<UploadedPhoto[]>([]);
  const [reminders, setReminders] = useState<ReminderRule[]>([]);
  const [slas, setSlas] = useState<SlaConfig[]>([]);

  // Invite team modal
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteForm, setInviteForm] = useState({
    name: '',
    email: '',
    role: 'manager' as TeamRole,
  });
  const [inviteErrors, setInviteErrors] = useState<Record<string, string | null>>({});

  useEffect(() => {
    if (!data) return;
    setOrgForm(data.org);
    setReminders(data.reminders);
    setSlas(data.slas);
    if (data.org.logoUrl) {
      setLogoPhotos([
        {
          id: 'org_logo',
          dataUrl: data.org.logoUrl,
          name: 'organization-logo.png',
          compressedBytes: 42000,
        },
      ]);
    }
  }, [data]);

  const validateOrgField = (field: 'name' | 'brandColor', value: string) => {
    const err =
      field === 'name'
        ? validators.required(value, 'an organization name')
        : validators.hexColor(value);
    setOrgErrors((p) => ({ ...p, [field]: err }));
    return err;
  };

  const handleSaveOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgForm || !data) return;
    const e1 = validateOrgField('name', orgForm.name);
    const e2 = validateOrgField('brandColor', orgForm.brandColor);
    if (e1 || e2) return;

    const updatedOrg: Organization = {
      ...orgForm,
      logoUrl: logoPhotos[0]?.dataUrl ?? '',
    };

    await runOptimistic({
      applyOptimistic: () => {
        const prev = data;
        setData({ ...data, org: updatedOrg });
        document.documentElement.style.setProperty('--brand-color', updatedOrg.brandColor);
        return () => {
          setData(prev);
          document.documentElement.style.setProperty('--brand-color', prev.org.brandColor);
        };
      },
      mutation: () => lolwapaApi.updateOrg(updatedOrg),
      successTitle: 'Organization settings saved',
      successDescription: 'Brand color and portal settings updated.',
      errorTitle: 'Could not save organization settings',
    });
  };

  const handleSaveReminders = async () => {
    if (!data) return;
    await runOptimistic({
      applyOptimistic: () => {
        const prev = data;
        setData({ ...data, reminders });
        return () => setData(prev);
      },
      mutation: () => lolwapaApi.updateReminders(reminders),
      successTitle: 'Rent reminder sequence saved',
      errorTitle: 'Could not update rent reminders',
    });
  };

  const handleSaveSlas = async () => {
    if (!data) return;
    const invalid = slas.find((s) => s.responseHours <= 0 || s.resolutionHours <= 0);
    if (invalid) {
      pushToast({
        variant: 'error',
        title: 'Invalid SLA hours',
        description: 'Set response and resolution targets greater than 0 hours before saving.',
      });
      return;
    }
    await runOptimistic({
      applyOptimistic: () => {
        const prev = data;
        setData({ ...data, slas });
        return () => setData(prev);
      },
      mutation: () => lolwapaApi.updateSlas(slas),
      successTitle: 'SLA targets saved',
      errorTitle: 'Could not update SLA targets',
    });
  };

  const validateInviteField = (field: 'name' | 'email', val: string) => {
    const err =
      field === 'name' ? validators.required(val, 'a team member name') : validators.email(val);
    setInviteErrors((p) => ({ ...p, [field]: err }));
    return err;
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    const e1 = validateInviteField('name', inviteForm.name);
    const e2 = validateInviteField('email', inviteForm.email);
    if (e1 || e2 || !data) return;

    const payload = { ...inviteForm };
    setInviteOpen(false);
    setInviteForm({ name: '', email: '', role: 'manager' });
    setInviteErrors({});

    await runOptimistic({
      applyOptimistic: () => {
        const prev = data;
        setData({
          ...data,
          team: [
            ...data.team,
            {
              id: `tmp_${Date.now()}`,
              name: payload.name,
              email: payload.email,
              role: payload.role,
              status: 'invited',
              invitedAt: new Date().toISOString(),
            },
          ],
        });
        return () => setData(prev);
      },
      mutation: () => lolwapaApi.inviteTeamMember(payload),
      successTitle: `Invitation sent to ${payload.email}`,
      errorTitle: 'Could not invite team member',
    });
  };

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-7 w-36" />
        <Skeleton className="h-10 w-80" />
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-44" />
        </div>
      </div>
    );
  }

  if (error || !data || !orgForm) {
    return (
      <EmptyState
        title="Could not load settings"
        description={error ?? 'Try reloading your organization configuration.'}
        ctaLabel="Retry"
        onCta={reload}
      />
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl sm:text-[26px] font-bold text-slate-950 tracking-tight">Settings</h1>
        <p className="text-sm text-slate-500 mt-1">
          Configure organization branding, automated rent reminders, SLA targets, and team roles.
        </p>
      </div>

      <Tabs<SettingsTab>
        variant="underline"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'org', label: 'Organization' },
          { value: 'rent', label: 'Rent reminders' },
          { value: 'sla', label: 'SLA targets' },
          { value: 'team', label: 'Team', count: data.team.length },
        ]}
      />

      {/* Organization Settings */}
      {tab === 'org' && (
        <form
          onSubmit={handleSaveOrg}
          className="bg-white border border-slate-200/80 rounded-2xl shadow-[0_1px_2px_rgba(15,23,42,0.03)] p-5 sm:p-6 space-y-5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Organization name"
              required
              value={orgForm.name}
              onChange={(e) => setOrgForm({ ...orgForm, name: e.target.value })}
              onBlur={(e) => validateOrgField('name', e.target.value)}
              error={orgErrors.name}
            />
            <Select
              label="Timezone"
              value={orgForm.timezone}
              onChange={(e) => setOrgForm({ ...orgForm, timezone: e.target.value })}
              options={[
                { value: 'Africa/Gaborone', label: 'Africa/Gaborone (CAT, UTC+2)' },
                { value: 'Africa/Harare', label: 'Africa/Harare (CAT, UTC+2)' },
                { value: 'Africa/Johannesburg', label: 'Africa/Johannesburg (SAST, UTC+2)' },
                { value: 'Africa/Windhoek', label: 'Africa/Windhoek (CAT, UTC+2)' },
                { value: 'UTC', label: 'UTC' },
              ]}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Billing currency"
              value={orgForm.currency}
              onChange={(e) =>
                setOrgForm({ ...orgForm, currency: e.target.value as CurrencyCode })
              }
              options={[
                { value: 'BWP', label: 'BWP — Botswana Pula (P)' },
                { value: 'USD', label: 'USD — US Dollar ($)' },
                { value: 'ZAR', label: 'ZAR — South African Rand (R)' },
                { value: 'ZWG', label: 'ZWG — Zimbabwe Gold (ZiG)' },
              ]}
            />

            <div className="space-y-1.5">
              <label htmlFor="brand-color-hex" className="block text-sm font-medium text-slate-800">
                Brand color
              </label>
              <div className="flex items-center gap-2.5">
                <input
                  type="color"
                  aria-label="Pick brand color"
                  value={/^#[0-9A-Fa-f]{6}$/.test(orgForm.brandColor) ? orgForm.brandColor : '#0F766E'}
                  onChange={(e) => {
                    setOrgForm({ ...orgForm, brandColor: e.target.value });
                    validateOrgField('brandColor', e.target.value);
                  }}
                  className="h-11 sm:h-10 w-12 rounded-lg border border-slate-200 p-1 bg-white cursor-pointer"
                />
                <div className="flex-1">
                  <Input
                    id="brand-color-hex"
                    value={orgForm.brandColor}
                    onChange={(e) => setOrgForm({ ...orgForm, brandColor: e.target.value })}
                    onBlur={(e) => validateOrgField('brandColor', e.target.value)}
                    error={orgErrors.brandColor}
                    placeholder="#0F766E"
                  />
                </div>
              </div>
              <p className="text-xs text-slate-500">
                Applied to primary buttons and the tenant Pay Now button.
              </p>
            </div>
          </div>

          <PhotoUpload
            label="Organization logo"
            hint="Displayed on the dashboard sidebar, tenant portal header, and vendor portal header."
            maxPhotos={1}
            photos={logoPhotos}
            onChange={setLogoPhotos}
          />

          {/* Multi-Tenant Workspace & DiscHub Payment Gateway Card */}
          <div className="surface-tint-brand rounded-2xl border border-slate-200/90 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <DiscHubLogo compact />
                <span className="text-xs text-slate-400">·</span>
                <span className="text-xs font-mono text-slate-600">{orgForm.dischubMerchantId}</span>
              </div>
              <Link
                to="/super-admin"
                className="inline-flex items-center gap-1.5 text-xs font-semibold hover:underline"
                style={{ color: 'var(--brand-color)' }}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Manage in Super Admin
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="bg-white/90 border border-slate-200/70 rounded-xl px-3 py-2">
                <p className="text-slate-500">Workspace domain</p>
                <p className="font-mono font-semibold text-slate-900 truncate mt-0.5">
                  {orgForm.customDomain || `${orgForm.slug}.lolwapa.app`}
                </p>
              </div>
              <div className="bg-white/90 border border-slate-200/70 rounded-xl px-3 py-2">
                <p className="text-slate-500">Plan &amp; quota</p>
                <p className="font-semibold text-slate-900 capitalize mt-0.5">
                  {orgForm.plan} · {orgForm.unitQuota} units
                </p>
              </div>
              <div className="bg-white/90 border border-slate-200/70 rounded-xl px-3 py-2">
                <p className="text-slate-500">Active DiscHub rails</p>
                <p className="font-mono font-semibold text-slate-900 mt-0.5">
                  {orgForm.enabledPaymentRails.length} local rails live
                </p>
              </div>
            </div>
            <DiscHubAcceptedStrip rails={orgForm.enabledPaymentRails} />
          </div>

          <div className="pt-3 border-t border-slate-100 flex justify-end">
            <Button type="submit">Save organization</Button>
          </div>
        </form>
      )}

      {/* Rent Reminder Sequence Editor */}
      {tab === 'rent' && (
        <div className="bg-white border border-slate-200/80 rounded-2xl shadow-[0_1px_2px_rgba(15,23,42,0.03)] p-5 sm:p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-slate-950">Automated reminder sequence</h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Customize when tenants receive payment links before due date, on due date, after due date, and weekly until paid.
            </p>
          </div>

          <div className="divide-y divide-slate-200/80 border border-slate-200/80 rounded-xl">
            {reminders.map((rule, idx) => (
              <div key={rule.id} className="p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <Checkbox
                    label={TIMING_LABELS[rule.timing]}
                    checked={rule.enabled}
                    onChange={(e) =>
                      setReminders((prev) =>
                        prev.map((r, i) =>
                          i === idx ? { ...r, enabled: e.target.checked } : r
                        )
                      )
                    }
                  />
                  <div className="flex flex-wrap items-center gap-2.5">
                    {rule.timing !== 'on_due' && (
                      <div className="w-28">
                        <Input
                          type="number"
                          min={1}
                          aria-label={`Days for ${TIMING_LABELS[rule.timing]}`}
                          value={String(rule.daysOffset)}
                          onChange={(e) =>
                            setReminders((prev) =>
                              prev.map((r, i) =>
                                i === idx
                                  ? { ...r, daysOffset: Math.max(1, Number(e.target.value) || 1) }
                                  : r
                              )
                            )
                          }
                        />
                      </div>
                    )}
                    <div className="w-36">
                      <Select
                        aria-label={`Channel for ${TIMING_LABELS[rule.timing]}`}
                        value={rule.channel}
                        onChange={(e) =>
                          setReminders((prev) =>
                            prev.map((r, i) =>
                              i === idx
                                ? {
                                    ...r,
                                    channel: e.target.value as ReminderRule['channel'],
                                  }
                                : r
                            )
                          )
                        }
                        options={[
                          { value: 'whatsapp', label: 'WhatsApp' },
                          { value: 'sms', label: 'SMS' },
                          { value: 'email', label: 'Email' },
                        ]}
                      />
                    </div>
                  </div>
                </div>
                <Textarea
                  rows={2}
                  aria-label={`Message template for ${TIMING_LABELS[rule.timing]}`}
                  value={rule.template}
                  onChange={(e) =>
                    setReminders((prev) =>
                      prev.map((r, i) => (i === idx ? { ...r, template: e.target.value } : r))
                    )
                  }
                />
              </div>
            ))}
          </div>

          <div className="flex justify-end">
            <Button onClick={handleSaveReminders}>Save reminder sequence</Button>
          </div>
        </div>
      )}

      {/* SLA Per-Urgency Editor */}
      {tab === 'sla' && (
        <div className="bg-white border border-slate-200/80 rounded-2xl shadow-[0_1px_2px_rgba(15,23,42,0.03)] p-5 sm:p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-slate-950">Maintenance SLA targets</h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Define first-response and resolution hours per urgency level. Breached tickets surface on the Dashboard.
            </p>
          </div>

          {/* Mobile SLA cards */}
          <div className="md:hidden space-y-3">
            {slas.map((sla, idx) => (
              <div
                key={sla.urgency}
                className="border border-slate-200/80 rounded-xl p-4 space-y-3 bg-slate-50/40"
              >
                <p className="text-sm font-semibold text-slate-950">
                  {URGENCY_LABELS[sla.urgency]}
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label="First response (hrs)"
                    type="number"
                    min={1}
                    value={String(sla.responseHours)}
                    onChange={(e) =>
                      setSlas((prev) =>
                        prev.map((s, i) =>
                          i === idx ? { ...s, responseHours: Number(e.target.value) } : s
                        )
                      )
                    }
                  />
                  <Input
                    label="Resolution (hrs)"
                    type="number"
                    min={1}
                    value={String(sla.resolutionHours)}
                    onChange={(e) =>
                      setSlas((prev) =>
                        prev.map((s, i) =>
                          i === idx ? { ...s, resolutionHours: Number(e.target.value) } : s
                        )
                      )
                    }
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Desktop SLA table */}
          <div className="hidden md:block overflow-x-auto border border-slate-200/80 rounded-xl">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200/80 bg-slate-50/70 text-xs text-slate-500">
                  <th className="text-left font-medium px-4 py-3">Urgency</th>
                  <th className="text-left font-medium px-4 py-3">First response (hours)</th>
                  <th className="text-left font-medium px-4 py-3">Resolution target (hours)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {slas.map((sla, idx) => (
                  <tr key={sla.urgency}>
                    <td className="px-4 py-3 font-medium text-slate-950">
                      {URGENCY_LABELS[sla.urgency]}
                    </td>
                    <td className="px-4 py-3 max-w-[160px]">
                      <Input
                        type="number"
                        min={1}
                        aria-label={`${sla.urgency} response hours`}
                        value={String(sla.responseHours)}
                        onChange={(e) =>
                          setSlas((prev) =>
                            prev.map((s, i) =>
                              i === idx ? { ...s, responseHours: Number(e.target.value) } : s
                            )
                          )
                        }
                      />
                    </td>
                    <td className="px-4 py-3 max-w-[160px]">
                      <Input
                        type="number"
                        min={1}
                        aria-label={`${sla.urgency} resolution hours`}
                        value={String(sla.resolutionHours)}
                        onChange={(e) =>
                          setSlas((prev) =>
                            prev.map((s, i) =>
                              i === idx ? { ...s, resolutionHours: Number(e.target.value) } : s
                            )
                          )
                        }
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end">
            <Button onClick={handleSaveSlas}>Save SLA targets</Button>
          </div>
        </div>
      )}

      {/* Team Roles & Invites */}
      {tab === 'team' && (
        <div className="bg-white border border-slate-200/80 rounded-2xl shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-950">Team members</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Invite property managers, accountants, and maintenance coordinators.
              </p>
            </div>
            <Button size="sm" onClick={() => setInviteOpen(true)}>
              <UserPlus className="h-4 w-4" />
              Invite member
            </Button>
          </div>

          <div className="divide-y divide-slate-100">
            {data.team.map((member) => (
              <div
                key={member.id}
                className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-950 truncate">
                    {member.name}{' '}
                    {member.status === 'invited' && (
                      <span className="text-xs font-medium text-amber-700">· Invite pending</span>
                    )}
                  </p>
                  <p className="text-xs text-slate-500 truncate mt-0.5">
                    {member.email} · Added {formatShortDate(member.invitedAt)}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
                  <div className="flex-1 sm:flex-none sm:w-48">
                    <Select
                      aria-label={`Role for ${member.name}`}
                      value={member.role}
                      disabled={member.role === 'owner'}
                      onChange={(e) => {
                        const role = e.target.value as TeamRole;
                        void runOptimistic({
                          applyOptimistic: () => {
                            const prev = data;
                            setData({
                              ...data,
                              team: data.team.map((m) =>
                                m.id === member.id ? { ...m, role } : m
                              ),
                            });
                            return () => setData(prev);
                          },
                          mutation: () => lolwapaApi.updateTeamRole(member.id, role),
                          successTitle: `Updated ${member.name} to ${ROLE_LABELS[role]}`,
                          errorTitle: 'Could not update role',
                        });
                      }}
                      options={Object.entries(ROLE_LABELS).map(([value, label]) => ({
                        value,
                        label,
                      }))}
                    />
                  </div>
                  {member.role !== 'owner' && (
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Remove ${member.name}`}
                      onClick={() => {
                        void runOptimistic({
                          applyOptimistic: () => {
                            const prev = data;
                            setData({
                              ...data,
                              team: data.team.filter((m) => m.id !== member.id),
                            });
                            return () => setData(prev);
                          },
                          mutation: () => lolwapaApi.removeTeamMember(member.id),
                          successTitle: `Removed ${member.name}`,
                          errorTitle: 'Could not remove team member',
                        });
                      }}
                    >
                      <Trash2 className="h-4 w-4 text-slate-500" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Invite Team Member Modal */}
      <Modal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title="Invite team member"
        footer={
          <>
            <Button variant="secondary" onClick={() => setInviteOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="invite-team-form">
              Send invite
            </Button>
          </>
        }
      >
        <form id="invite-team-form" onSubmit={handleInvite} className="space-y-4">
          <Input
            label="Full name"
            required
            placeholder="e.g. Neo Kgosi"
            value={inviteForm.name}
            onChange={(e) => setInviteForm({ ...inviteForm, name: e.target.value })}
            onBlur={(e) => validateInviteField('name', e.target.value)}
            error={inviteErrors.name}
          />
          <Input
            label="Work email"
            type="email"
            required
            placeholder="neo@kalahariestates.co.bw"
            value={inviteForm.email}
            onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
            onBlur={(e) => validateInviteField('email', e.target.value)}
            error={inviteErrors.email}
          />
          <Select
            label="Role"
            value={inviteForm.role}
            onChange={(e) => setInviteForm({ ...inviteForm, role: e.target.value as TeamRole })}
            options={[
              { value: 'manager', label: 'Property manager' },
              { value: 'accountant', label: 'Accountant' },
              { value: 'maintenance_coordinator', label: 'Maintenance coordinator' },
            ]}
          />
        </form>
      </Modal>
    </div>
  );
};
