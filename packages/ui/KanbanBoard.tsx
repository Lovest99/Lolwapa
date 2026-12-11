// packages/ui/KanbanBoard.tsx
// Refined KanbanBoard for Lolwapa Tickets:
// - Desktop (md+): 6-column drag-and-drop board with photo previews, SLA emphasis, and quick-advance buttons
// - Mobile (<md / 375px): Quick-jump stage strip + grouped list with sticky headers positioned accurately below top bar

import React, { useState } from 'react';
import { Camera, ChevronRight, GripVertical } from 'lucide-react';
import {
  CATEGORY_LABELS,
  KANBAN_COLUMNS,
  TICKET_STATUS_LABELS,
  type Ticket,
  type TicketStatus,
  type Vendor,
  getSlaInfo,
} from '../core/schemas/lolwapa';
import { TicketStatusPill, UrgencyChip } from './StatusPill';

export interface KanbanTicketItem {
  ticket: Ticket;
  unitLabel: string;
  propertyName: string;
  vendor?: Vendor;
}

export interface KanbanBoardProps {
  items: KanbanTicketItem[];
  onSelectTicket: (ticket: Ticket) => void;
  onMoveStatus: (ticketId: string, newStatus: TicketStatus) => void;
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

const NEXT_STAGE_MAP: Partial<Record<TicketStatus, TicketStatus>> = {
  new: 'triaged',
  reopened: 'triaged',
  triaged: 'assigned',
  assigned: 'in_progress',
  in_progress: 'resolved',
  resolved: 'closed',
};

const TicketCardContent: React.FC<{
  item: KanbanTicketItem;
  onClick: () => void;
  onQuickAdvance?: () => void;
  nextStageLabel?: string;
  draggable?: boolean;
  isDragging?: boolean;
  onDragStart?: (e: React.DragEvent) => void;
  onDragEnd?: () => void;
}> = ({
  item,
  onClick,
  onQuickAdvance,
  nextStageLabel,
  draggable,
  isDragging,
  onDragStart,
  onDragEnd,
}) => {
  const { ticket, unitLabel, propertyName, vendor } = item;
  const sla = getSlaInfo(ticket.slaDueAt, ticket.status);
  const firstPhoto = ticket.photos[0];

  return (
    <div
      draggable={draggable}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      className={`group bg-gradient-to-b from-white to-slate-50/75 border rounded-xl transition-all duration-150 ${
        isDragging
          ? 'opacity-45 scale-[0.98] border-slate-300'
          : sla.breached
          ? 'border-red-300/85 hover:border-red-400 shadow-[inset_0_1px_0_rgba(255,255,255,0.98),0_2px_6px_-2px_rgba(185,28,28,0.12)]'
          : 'border-slate-950/[0.08] hover:border-slate-950/[0.18] shadow-[inset_0_1px_0_rgba(255,255,255,0.98),0_2px_8px_-4px_rgba(15,23,42,0.1)] hover:-translate-y-0.5'
      }`}
    >
      <button
        type="button"
        onClick={onClick}
        className="w-full text-left p-3 space-y-2 cursor-pointer min-h-[44px]"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex items-center gap-1.5">
            {draggable && (
              <GripVertical
                aria-hidden="true"
                className="h-3.5 w-3.5 text-slate-300 group-hover:text-slate-400 shrink-0 -ml-1 hidden md:block"
              />
            )}
            <p className="text-xs text-slate-500 truncate">
              <span className="font-mono text-slate-600">{ticket.code}</span>
              <span className="mx-1.5" aria-hidden="true">
                ·
              </span>
              <span className="font-medium text-slate-800">{unitLabel}</span>
            </p>
          </div>
          <UrgencyChip urgency={ticket.urgency} />
        </div>

        <h4 className="text-sm font-semibold text-slate-900 line-clamp-2 leading-snug">
          {ticket.title}
        </h4>

        {firstPhoto && (
          <div className="relative h-22 w-full rounded-lg overflow-hidden bg-slate-100 border border-slate-200/70">
            <img
              src={firstPhoto}
              alt={ticket.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
            {ticket.photos.length > 1 && (
              <span className="absolute bottom-1.5 right-1.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-950/75 text-white text-[10px] font-mono tabular-nums">
                <Camera className="h-3 w-3" />
                {ticket.photos.length}
              </span>
            )}
          </div>
        )}

        <p className="text-xs text-slate-500 truncate">
          {CATEGORY_LABELS[ticket.category]} · {propertyName}
        </p>

        <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
          <span
            className={`text-xs font-mono tabular-nums ${
              sla.breached ? 'text-red-700 font-semibold' : 'text-slate-500'
            }`}
          >
            {sla.label}
          </span>
          {vendor ? (
            <div
              className="flex items-center gap-1.5 min-w-0"
              title={`${vendor.name} (${vendor.company})`}
            >
              <span className="h-6 w-6 rounded-full bg-slate-900 text-white text-[10px] font-semibold flex items-center justify-center shrink-0">
                {getInitials(vendor.name)}
              </span>
              <span className="text-xs text-slate-600 truncate max-w-[84px]">
                {vendor.name.split(' ')[0]}
              </span>
            </div>
          ) : (
            <span className="text-xs text-slate-400">Unassigned</span>
          )}
        </div>
      </button>

      {/* Accessible one-click stage advance for keyboard/trackpad users on desktop */}
      {onQuickAdvance && nextStageLabel && (
        <div className="hidden md:flex justify-end px-3 pb-2 pt-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onQuickAdvance();
            }}
            className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity inline-flex items-center gap-0.5 text-[11px] font-medium text-slate-500 hover:text-slate-900 cursor-pointer"
          >
            Move to {nextStageLabel}
            <ChevronRight className="h-3 w-3" />
          </button>
        </div>
      )}
    </div>
  );
};

export const KanbanBoard: React.FC<KanbanBoardProps> = ({
  items,
  onSelectTicket,
  onMoveStatus,
}) => {
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dropTargetCol, setDropTargetCol] = useState<TicketStatus | null>(null);

  const grouped = KANBAN_COLUMNS.reduce<Record<TicketStatus, KanbanTicketItem[]>>(
    (acc, status) => {
      acc[status] = items.filter((it) =>
        status === 'new'
          ? it.ticket.status === 'new' || it.ticket.status === 'reopened'
          : it.ticket.status === status
      );
      return acc;
    },
    {
      new: [],
      triaged: [],
      assigned: [],
      in_progress: [],
      resolved: [],
      closed: [],
      reopened: [],
    }
  );

  const nonEmptyColumns = KANBAN_COLUMNS.filter((s) => grouped[s].length > 0);

  return (
    <>
      {/* Desktop Kanban Board (horizontal overflow safe for medium screens, 6-col on xl) */}
      <div className="hidden md:grid md:grid-cols-3 xl:grid-cols-6 gap-3 items-start">
        {KANBAN_COLUMNS.map((status) => {
          const colItems = grouped[status];
          const isOver = dropTargetCol === status;
          return (
            <section
              key={status}
              aria-label={`${TICKET_STATUS_LABELS[status]} column`}
              onDragOver={(e) => {
                e.preventDefault();
                if (dropTargetCol !== status) setDropTargetCol(status);
              }}
              onDragLeave={() => {
                if (dropTargetCol === status) setDropTargetCol(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                const id = e.dataTransfer.getData('text/plain') || draggedId;
                setDropTargetCol(null);
                setDraggedId(null);
                if (id) {
                  const found = items.find((x) => x.ticket.id === id);
                  if (found && found.ticket.status !== status) {
                    onMoveStatus(id, status);
                  }
                }
              }}
              className={`rounded-2xl border p-2.5 min-h-[260px] transition-colors ${
                isOver
                  ? 'border-dashed'
                  : 'bg-slate-200/50 border-slate-950/[0.06] shadow-[inset_0_1px_0_rgba(255,255,255,0.6)]'
              }`}
              style={
                isOver
                  ? {
                      backgroundColor: 'var(--brand-color-soft)',
                      borderColor: 'var(--brand-color)',
                    }
                  : undefined
              }
            >
              <header className="flex items-center justify-between px-1.5 pb-2 mb-2 border-b border-slate-200/80">
                <TicketStatusPill status={status} />
                <span className="text-xs font-mono font-medium tabular-nums text-slate-500">
                  {colItems.length}
                </span>
              </header>
              <div className="space-y-2.5">
                {colItems.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-slate-300/70 py-8 px-2 text-center">
                    <p className="text-xs text-slate-400">Drop ticket here</p>
                  </div>
                ) : (
                  colItems.map((it) => {
                    const nextStage = NEXT_STAGE_MAP[it.ticket.status];
                    return (
                      <TicketCardContent
                        key={it.ticket.id}
                        item={it}
                        draggable
                        isDragging={draggedId === it.ticket.id}
                        onDragStart={(e) => {
                          setDraggedId(it.ticket.id);
                          e.dataTransfer.setData('text/plain', it.ticket.id);
                          e.dataTransfer.effectAllowed = 'move';
                        }}
                        onDragEnd={() => {
                          setDraggedId(null);
                          setDropTargetCol(null);
                        }}
                        onClick={() => onSelectTicket(it.ticket)}
                        nextStageLabel={nextStage ? TICKET_STATUS_LABELS[nextStage] : undefined}
                        onQuickAdvance={
                          nextStage ? () => onMoveStatus(it.ticket.id, nextStage) : undefined
                        }
                      />
                    );
                  })
                )}
              </div>
            </section>
          );
        })}
      </div>

      {/* Mobile (< md) Zero-Scroll Quick-Jump Grid + Grouped List with Sticky Headers */}
      <div className="md:hidden space-y-4">
        {nonEmptyColumns.length > 1 && (
          <div className="grid grid-cols-3 gap-1.5">
            {nonEmptyColumns.map((status) => (
              <a
                key={status}
                href={`#ticket-group-${status}`}
                className="min-h-[40px] px-2.5 inline-flex items-center justify-between gap-1 rounded-xl bg-white border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] text-xs font-medium text-slate-700 active:scale-[0.98] transition-transform"
              >
                <span className="truncate">{TICKET_STATUS_LABELS[status]}</span>
                <span className="font-mono tabular-nums text-slate-400 shrink-0">
                  {grouped[status].length}
                </span>
              </a>
            ))}
          </div>
        )}

        {nonEmptyColumns.map((status) => {
          const colItems = grouped[status];
          return (
            <section
              key={status}
              id={`ticket-group-${status}`}
              aria-label={`${TICKET_STATUS_LABELS[status]} tickets`}
              className="scroll-mt-16"
            >
              <div className="sticky top-[52px] z-10 -mx-4 px-4 py-2 bg-[#FAF7F2]/94 backdrop-blur-md border-y border-stone-950/[0.08] flex items-center justify-between">
                <TicketStatusPill status={status} />
                <span className="text-xs font-mono tabular-nums text-slate-600">
                  {colItems.length} {colItems.length === 1 ? 'ticket' : 'tickets'}
                </span>
              </div>
              <div className="space-y-2.5 pt-2.5">
                {colItems.map((it) => (
                  <TicketCardContent
                    key={it.ticket.id}
                    item={it}
                    onClick={() => onSelectTicket(it.ticket)}
                  />
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
};
