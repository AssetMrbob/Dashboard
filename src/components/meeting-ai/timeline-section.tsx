"use client";

import { ListChecks, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MemberSelect } from "@/components/meeting-ai/pickers";
import type { DirectoryMember } from "@/lib/meeting-ai/member-resolution";
import { timelineDateParts, type TimelineGroup, type TimelineItem } from "@/lib/meeting-ai/timeline";

type Props = {
  groups: TimelineGroup[];
  members: DirectoryMember[];
  canEdit: boolean;
  onOpenTask: (actionId: string) => void;
  onAssign: (actionId: string, memberId: string | null) => void;
  onAdd?: () => void;
  onConvert?: () => void;
};

/** Timeline & Action Plan in one component: date on the left, work and PIC on the right. */
export function TimelineActionPlan({ groups, members, canEdit, onOpenTask, onAssign, onAdd, onConvert }: Props) {
  return <section aria-labelledby="meeting-timeline-title" className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 id="meeting-timeline-title" className="text-lg font-semibold">Timeline &amp; Action Plan</h3>
      {canEdit && onAdd && <Button size="sm" variant="ghost" onClick={onAdd}><Plus size={14} aria-hidden />Tambah tugas</Button>}
    </div>
    {groups.length ? <ol>
      {groups.map((group, groupIndex) => <li key={group.date || "unscheduled"} className="grid grid-cols-[56px_minmax(0,1fr)] gap-x-4 sm:grid-cols-[72px_minmax(0,1fr)] sm:gap-x-5">
        <DateLabel date={group.date} />
        {/* 12px between tasks on the same date, 24px between date groups; the rail stays continuous. */}
        <ul className={`min-w-0 space-y-3 border-l border-[var(--s3-border)] pl-4 sm:pl-5 ${groupIndex < groups.length - 1 ? "pb-6" : "pb-1"}`}>
          {group.items.map((item, index) => <TimelineRow key={item.actionId || `${item.title}-${index}`} item={item} members={members} canEdit={canEdit} onOpenTask={onOpenTask} onAssign={onAssign} />)}
        </ul>
      </li>)}
    </ol> : <p className="text-sm text-[var(--s3-muted)]">Belum ada pekerjaan dari meeting ini.</p>}
    {canEdit && onConvert && <Button onClick={onConvert}><ListChecks size={16} aria-hidden />Convert to Project</Button>}
  </section>;
}

function DateLabel({ date }: { date: string | null }) {
  if (!date) return <div className="pt-0.5 text-right"><p className="text-sm font-semibold leading-5">Belum</p><p className="text-xs text-[var(--s3-muted)]">terjadwal</p></div>;
  const parts = timelineDateParts(date);
  return <div className="text-right" aria-label={`${parts.weekday} ${parts.day} ${parts.month} ${parts.year}`}>
    <p className="s3-tnum text-2xl font-semibold leading-6 tracking-tight sm:text-[28px]">{parts.day}</p>
    <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-[var(--s3-text)]">{parts.month}</p>
    <p className="text-xs text-[var(--s3-muted)]">{parts.weekday}</p>
  </div>;
}

function TimelineRow({ item, members, canEdit, onOpenTask, onAssign }: { item: TimelineItem; members: DirectoryMember[]; canEdit: boolean; onOpenTask: (id: string) => void; onAssign: (id: string, memberId: string | null) => void }) {
  if (item.kind !== "action" || !item.actionId) {
    return <li className="relative min-w-0">
      <span aria-hidden className="absolute -left-[21px] top-2 size-2 rounded-full border border-[var(--s3-border)] bg-[var(--s3-card)] sm:-left-[25px]" />
      <p className="text-sm leading-6"><span className="text-[var(--s3-muted)]">{item.kind === "meeting" ? "Meeting" : "Milestone"} · </span>{item.title}</p>
    </li>;
  }
  const actionId = item.actionId;
  const editable = canEdit && !item.converted;
  return <li className="relative min-w-0">
    <span aria-hidden className="absolute -left-[21px] top-2 size-2 rounded-full bg-[var(--s3-action)] sm:-left-[25px]" />
    <div className="flex min-w-0 items-start justify-between gap-3">
      {editable
        ? <button type="button" onClick={() => onOpenTask(actionId)} className="s3-focus min-w-0 break-words rounded-md text-left text-sm font-medium leading-6 hover:underline">{item.title}</button>
        : <p className="min-w-0 break-words text-sm font-medium leading-6">{item.title}</p>}
      {item.status && <span className="shrink-0 rounded-full bg-[var(--s3-soft)] px-2 py-0.5 text-xs text-[var(--s3-muted)]">{item.status}</span>}
    </div>
    <div className="mt-1"><PicControl item={item} members={members} editable={editable} onAssign={memberId => onAssign(actionId, memberId)} /></div>
  </li>;
}

function PicControl({ item, members, editable, onAssign }: { item: TimelineItem; members: DirectoryMember[]; editable: boolean; onAssign: (memberId: string | null) => void }) {
  const pic = item.pic;
  const value = pic?.state === "assigned" ? pic.memberId : null;
  const suggestedIds = pic?.state === "candidate" ? [pic.memberId] : pic?.state === "ambiguous" ? pic.candidateIds : [];
  const byId = new Map(members.map(member => [member.id, member]));
  const placeholder = pic?.state === "ambiguous" ? `Pilih PIC (${pic.candidateIds.map(id => byId.get(id)?.nickname).filter(Boolean).join(" / ")})` : "Pilih PIC";
  return <MemberSelect variant="inline" value={value} onChange={onAssign} members={members} suggestedIds={suggestedIds}
    confirm={pic?.state === "candidate" || pic?.state === "ambiguous"} placeholder={placeholder} disabled={!editable}
    ariaLabel={`PIC untuk ${item.title}`} />;
}
