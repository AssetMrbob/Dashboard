"use client";

import { useMemo, useState } from "react";
import { CalendarDays, GripVertical, MoreHorizontal, X } from "lucide-react";
import { enUS } from "react-day-picker/locale";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { type Tone } from "@/components/spv3/content-chips";

/** Palet tag Notion: [gelap, terang]. */
const NOTION: Record<Tone, [string, string]> = {
  gray: ["#5a5a5a", "#e3e2e0"], brown: ["#603b2c", "#eee0da"], orange: ["#854c1d", "#fadec9"], amber: ["#89632a", "#fdecc8"], yellow: ["#89632a", "#fdecc8"],
  green: ["#2b593f", "#dbeddb"], blue: ["#28456c", "#d3e5ef"], purple: ["#492f64", "#e8deee"], pink: ["#69314c", "#f5e0e9"], red: ["#6e3630", "#ffe2dd"],
};
const tagStyle = (tone: Tone) => ({ "--d": NOTION[tone][0], "--l": NOTION[tone][1] }) as React.CSSProperties;
const TAG_BG = "bg-[var(--d)] text-[#f0efed] [[data-spv3=light]_&]:bg-[var(--l)] [[data-spv3=light]_&]:text-[#37352f]";

/** Tag berwarna ala Notion (persegi kecil, teks 14px). */
export function NTag({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return <span className={`inline-flex max-w-full items-center rounded-[4px] px-2 py-[1px] text-[14px] leading-[22px] ${TAG_BG}`} style={tagStyle(tone)}><span className="min-w-0 truncate">{children}</span></span>;
}

export type NOption = { value: string; label: string; tone: Tone };

/** Dropdown properti select ala Notion: kolom isian + chip terpilih (x), daftar opsi berwarna, "create one". */
export function NotionSelect({ label, value, options, onChange, onCreate, createTone = "gray", disabled }: {
  label: string; value: string | null; options: NOption[]; onChange: (v: string | null) => void;
  onCreate?: (text: string) => void; createTone?: Tone; disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const current = value ? options.find((o) => o.value === value) ?? { value, label: value, tone: createTone } : null;
  const shown = useMemo(() => options.filter((o) => o.label.toLowerCase().includes(q.trim().toLowerCase())), [options, q]);
  const canCreate = !!onCreate && q.trim() !== "" && !options.some((o) => o.label.toLowerCase() === q.trim().toLowerCase());
  const pick = (v: string | null) => { onChange(v); setOpen(false); };
  const create = () => { if (!onCreate) return; onCreate(q.trim()); setOpen(false); };
  return <Popover open={open} onOpenChange={(o) => { setOpen(o); if (o) setQ(""); }}>
    <PopoverTrigger asChild>
      <button type="button" disabled={disabled} aria-label={label} className="flex min-h-8 w-full min-w-0 items-center rounded-[4px] px-1.5 py-1 text-left text-[14px] !outline-none hover:bg-[color-mix(in_srgb,var(--s3-text)_6%,transparent)] disabled:cursor-default disabled:hover:bg-transparent">
        {current ? <NTag tone={current.tone}>{current.label}</NTag> : <span className="text-[var(--s3-muted)]">Empty</span>}
      </button>
    </PopoverTrigger>
    <PopoverContent align="start" sideOffset={-32} className="w-[min(400px,calc(100vw-32px))] !backdrop-blur-none p-0">
      <div className="flex min-h-11 flex-wrap items-center gap-1.5 border-b border-[var(--s3-border)] px-3 py-2">
        {current && <span className={`inline-flex items-center gap-1 rounded-[4px] py-[1px] pl-2 pr-1 text-[14px] leading-[22px] ${TAG_BG}`} style={tagStyle(current.tone)}>{current.label}
          <button type="button" aria-label={`Hapus ${label}`} onClick={() => pick(null)} className="grid size-4 place-items-center rounded-sm text-[var(--s3-muted)] hover:text-[var(--s3-text)]"><X className="size-3.5" /></button></span>}
        <input autoFocus aria-label={`Cari ${label}`} value={q} onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (shown[0]) pick(shown[0].value); else if (canCreate) create(); } }}
          className="min-w-[60px] flex-1 rounded-none bg-transparent text-[14px] !outline-none placeholder:text-[var(--s3-muted)]" />
      </div>
      <div className="max-h-[360px] overflow-y-auto p-1.5">
        <p className="px-2 pb-1 pt-1.5 text-[12px] text-[var(--s3-muted)]">{onCreate ? "Select an option or create one" : "Select an option"}</p>
        {shown.map((o, i) => <button key={o.value} type="button" onClick={() => pick(o.value)} className={`group flex w-full items-center gap-2 rounded-[4px] px-1.5 py-[5px] text-left hover:bg-[var(--s3-soft)] ${i === 0 && q ? "bg-[var(--s3-soft)]" : ""}`}>
          <GripVertical className="size-4 shrink-0 text-[var(--s3-muted)] opacity-70" aria-hidden />
          <NTag tone={o.tone}>{o.label}</NTag>
          <MoreHorizontal className="ml-auto size-4 shrink-0 text-[var(--s3-muted)] opacity-0 group-hover:opacity-100" aria-hidden /></button>)}
        {canCreate && <button type="button" onClick={create} className="flex w-full items-center gap-2 rounded-[4px] px-2 py-[5px] text-left text-[14px] hover:bg-[var(--s3-soft)]">
          <span className="text-[var(--s3-muted)]">Create</span><NTag tone={createTone}>{q.trim()}</NTag></button>}
        {!shown.length && !canCreate && <p className="px-2 py-2 text-[13px] text-[var(--s3-muted)]">No options</p>}
      </div>
    </PopoverContent>
  </Popover>;
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const pad = (n: number) => String(n).padStart(2, "0");
const longDate = (d: string) => { const [y, m, day] = d.split("-").map(Number); return `${MONTHS[m - 1]} ${day}, ${y}`; };
const shortDate = (d: string) => { const [y, m, day] = d.split("-").map(Number); return `${MONTHS[m - 1].slice(0, 3)} ${day}, ${y}`; };
const time12 = (t: string) => { const [h, m] = t.split(":").map(Number); return `${h % 12 || 12}:${pad(m)} ${h < 12 ? "AM" : "PM"}`; };
function parseTime(s: string): string | null {
  const m = /^\s*(\d{1,2})(?::(\d{2}))?\s*([ap]m?)?\s*$/i.exec(s); if (!m) return null;
  let h = Number(m[1]); const min = Number(m[2] ?? 0); const ap = m[3]?.toLowerCase();
  if (min > 59 || h > 23) return null;
  if (ap) { if (h < 1 || h > 12) return null; h = (h % 12) + (ap.startsWith("p") ? 12 : 0); }
  return `${pad(h)}:${pad(min)}`;
}
function parseDate(s: string): string | null {
  const t = Date.parse(`${s.trim()} 12:00 UTC`); if (Number.isNaN(t)) return null;
  const d = new Date(t); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/** Properti tanggal ala Notion: teks "December 9, 2026 9:00 AM"; klik → kotak tanggal + jam + kalender + Clear. Nilai "YYYY-MM-DDTHH:mm" atau "". */
export function NotionDate({ label, value, onChange, disabled }: { label: string; value: string; onChange: (v: string) => void; disabled?: boolean }) {
  const [d, t] = value.includes("T") ? value.split("T") : [value, ""];
  const time = t.slice(0, 5);
  const [dText, setDText] = useState<string | null>(null);
  const [tText, setTText] = useState<string | null>(null);
  const selected = d ? new Date(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10))) : undefined;
  const commitDate = () => { if (dText !== null) { const p = parseDate(dText); if (p) onChange(`${p}T${time || "09:00"}`); setDText(null); } };
  const commitTime = () => { if (tText !== null) { const p = tText.trim() === "" ? "" : parseTime(tText); if (d && p !== null) onChange(`${d}T${p || "00:00"}`); setTText(null); } };
  return <Popover onOpenChange={() => { setDText(null); setTText(null); }}>
    <PopoverTrigger asChild>
      <button type="button" disabled={disabled} aria-label={label} className="flex min-h-8 w-full min-w-0 items-center rounded-[4px] px-1.5 py-1 text-left text-[14px] !outline-none hover:bg-[color-mix(in_srgb,var(--s3-text)_6%,transparent)] disabled:cursor-default disabled:hover:bg-transparent">
        {d ? <span>{longDate(d)}{time ? ` ${time12(time)}` : ""}</span> : <span className="text-[var(--s3-muted)]">Empty</span>}
      </button></PopoverTrigger>
    <PopoverContent align="start" sideOffset={-32} className="w-[300px] !backdrop-blur-none p-2">
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <input aria-label={`${label} (tanggal)`} value={dText ?? (d ? shortDate(d) : "")} placeholder="Add date" onChange={(e) => setDText(e.target.value)} onBlur={commitDate} onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), commitDate())}
          className="h-8 min-w-0 rounded-[4px] border border-[var(--s3-border)] bg-transparent px-2 text-[14px] !outline-none focus:border-[var(--s3-action)]" />
        <input aria-label={`${label} (jam)`} disabled={!d} value={tText ?? (time ? time12(time) : "")} placeholder="Time" onChange={(e) => setTText(e.target.value)} onBlur={commitTime} onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), commitTime())}
          className="h-8 w-[92px] rounded-[4px] border border-[var(--s3-border)] bg-transparent px-2 text-[14px] !outline-none focus:border-[var(--s3-action)] disabled:opacity-50" />
      </div>
      <Calendar mode="single" locale={enUS} selected={selected} defaultMonth={selected} onSelect={(day) => { if (day) { setDText(null); onChange(`${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}T${time || "09:00"}`); } }} />
      <button type="button" onClick={() => onChange("")} className="mt-1 flex w-full items-center gap-2 rounded-[4px] border-t border-[var(--s3-border)] px-2 pb-1 pt-2 text-left text-[14px] text-[var(--s3-muted)] hover:text-[var(--s3-text)]"><CalendarDays className="size-4" aria-hidden />Clear</button>
    </PopoverContent>
  </Popover>;
}
