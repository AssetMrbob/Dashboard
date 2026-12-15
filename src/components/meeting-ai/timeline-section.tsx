"use client";

import { ListChecks, Plus } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { MemberPicker } from "@/components/spv3/filters";
import type { Profile } from "@/lib/types";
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
  const byId = new Map(members.map(member => [member.id, member]));
  return <section aria-labelledby="meeting-timeline-title" className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 id="meeting-timeline-title" className="text-lg font-semibold">Timeline &amp; Action Plan</h3>
      {canEdit && onAdd && <Button size="sm" variant="ghost" onClick={onAdd}><Plus size={14} aria-hidden />Tambah tugas</Button>}
    </div>
    {groups.length ? <ol className="space-y-1">
      {groups.map(group => <li key={group.date || "unscheduled"} className="grid grid-cols-[56px_minmax(0,1fr)] gap-x-4 sm:grid-cols-[72px_minmax(0,1fr)] sm:gap-x-5">
        <DateLabel date={group.date} />
        <ul className="min-w-0 space-y-4 border-l border-[var(--s3-border)] pb-5 pl-4 sm:pl-5">
          {group.items.map((item, index) => <TimelineRow key={item.actionId || `${item.title}-${index}`} item={item} byId={byId} members={members} canEdit={canEdit} onOpenTask={onOpenTask} onAssign={onAssign} />)}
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
    <p className="s3-tnum text-2xl font-semibold leading-7 tracking-tight sm:text-[28px]">{parts.day}</p>
    <p className="text-xs font-semibold uppercase tracking-wide text-[var(--s3-text)]">{parts.month}</p>
    <p className="text-xs text-[var(--s3-muted)]">{parts.weekday}</p>
  </div>;
}

function TimelineRow({ item, byId, members, canEdit, onOpenTask, onAssign }: { item: TimelineItem; byId: Map<string, DirectoryMember>; members: DirectoryMember[]; canEdit: boolean; onOpenTask: (id: string) => void; onAssign: (id: string, memberId: string | null) => void }) {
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
    <div className="mt-1.5"><PicControl item={item} byId={byId} members={members} editable={editable} onAssign={memberId => onAssign(actionId, memberId)} /></div>
  </li>;
}

function PicControl({ item, byId, members, editable, onAssign }: { item: TimelineItem; byId: Map<string, DirectoryMember>; members: DirectoryMember[]; editable: boolean; onAssign: (memberId: string | null) => void }) {
  const pic = item.pic;
  const assigned = pic?.state === "assigned" ? byId.get(pic.memberId) : undefined;
  const candidate = pic?.state === "candidate" ? byId.get(pic.memberId) : undefined;
  const shown = assigned || candidate;
  const suggested = pic?.state === "candidate" ? [pic.memberId] : pic?.state === "ambiguous" ? pic.candidateIds : [];
  const label = <span className="inline-flex min-w-0 items-center gap-2 text-sm">
    {shown ? <Avatar name={shown.nickname} src={shown.avatar_url} size={22} /> : <span aria-hidden className="size-[22px] shrink-0 rounded-full border border-dashed border-[var(--s3-border)]" />}
    <span className={`truncate ${shown ? "" : "text-[var(--s3-muted)]"}`}>{shown ? shown.nickname : pic?.state === "ambiguous" ? `Pilih PIC (${pic.candidateIds.map(id => byId.get(id)?.nickname).filter(Boolean).join(" / ")})` : "Pilih PIC"}</span>
    {(candidate || pic?.state === "ambiguous") && <span className="shrink-0 rounded-full bg-[var(--s3-warn-soft)] px-2 py-0.5 text-xs text-[var(--s3-warn)]">Konfirmasi</span>}
  </span>;
  if (!editable) return label;
  const ordered = [...suggested.map(id => byId.get(id)).filter((member): member is DirectoryMember => !!member), ...members.filter(member => !suggested.includes(member.id))];
  return <MemberPicker
    value={assigned?.id ?? null}
    onChange={onAssign}
    allLabel="PIC belum ditentukan"
    membersList={ordered as unknown as Profile[]}
    ariaLabel={`PIC untuk ${item.title}${candidate ? `, saran ${candidate.nickname}` : ""}`}
    triggerClassName="s3-focus -mx-1.5 inline-flex max-w-full items-center rounded-lg px-1.5 py-1 hover:bg-[var(--s3-soft)]"
    trigger={label}
  />;
}
