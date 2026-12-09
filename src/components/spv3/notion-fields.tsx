"use client";

import { useMemo, useState } from "react";
import { CalendarDays, Check, ChevronLeft, GripVertical, MoreHorizontal, Trash2, X } from "lucide-react";
import { askConfirm } from "@/components/spv3/confirm-dialog";
import { Linkified } from "@/components/spv3/link-preview";
import { applySettings, deleteOptionSetting, saveOptionSettings, useOptionSettings, type OptionProperty, type OptionSetting } from "@/lib/option-settings";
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

const COLOR_NAMES: [Tone, string][] = [["gray", "Gray"], ["brown", "Brown"], ["orange", "Orange"], ["yellow", "Yellow"], ["green", "Green"], ["blue", "Blue"], ["purple", "Purple"], ["pink", "Pink"], ["red", "Red"]];

/** Dropdown properti select ala Notion: kolom isian + chip terpilih (x), daftar opsi berwarna yang bisa diurutkan (titik enam)
 *  dan diedit lewat "…" (nama, warna, hapus), serta "create one". Pengaturan disimpan bersama tim (content_option_settings). */
export function NotionSelect({ label, value, options: baseOptions, onChange, onCreate, createTone = "gray", disabled, property, onRename, onRemove, managed, selectedOption, emptyLabel }: {
  label: string; value: string | null; options: NOption[]; onChange: (v: string | null) => void;
  onCreate?: (text: string) => void; createTone?: Tone; disabled?: boolean;
  property?: OptionProperty;
  /** Ganti nilai opsi di semua konten (untuk opsi teks bebas seperti pillar). Tanpa ini, ganti nama hanya mengubah nama tampilan. */
  onRename?: (from: string, to: string) => Promise<string | null>;
  onRemove?: (value: string) => Promise<string | null>;
  selectedOption?: NOption;
  emptyLabel?: string;
  managed?: { reorder:(from:string,toIndex:number)=>Promise<string|null>; color:(value:string,tone:Tone)=>Promise<string|null>; rename:(value:string,label:string)=>Promise<string|null>; remove:(value:string)=>Promise<string|null>; removeMessage?:string };
}) {
  const settings = useOptionSettings(property ?? "pillar");
  const options = useMemo(() => property ? applySettings(baseOptions, settings, !!onCreate) : baseOptions, [baseOptions, settings, property, onCreate]);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState("");
  const [dragging, setDragging] = useState<string | null>(null);
  const [overIdx, setOverIdx] = useState<number | null>(null);
  const [err, setErr] = useState("");
  const current = value ? options.find((o) => o.value === value) ?? selectedOption ?? { value, label: value, tone: createTone } : null;
  const shown = useMemo(() => options.filter((o) => o.label.toLowerCase().includes(q.trim().toLowerCase())), [options, q]);
  const canCreate = !!onCreate && q.trim() !== "" && !options.some((o) => o.label.toLowerCase() === q.trim().toLowerCase());
  const manageable = (!!property || !!managed) && !disabled;
  const pick = (v: string | null) => { onChange(v); setOpen(false); };
  const create = () => { if (!onCreate) return; onCreate(q.trim()); setOpen(false); };
  const posOf = (v: string) => options.findIndex((o) => o.value === v);
  const settingFor = (o: NOption): OptionSetting => { const s = settings.find((x) => x.value === o.value); return { property: property!, value: o.value, label: s?.label ?? null, color: s?.color ?? null, position: s?.position ?? posOf(o.value) }; };
  async function reorder(from: string, toIdx: number) {
    if(managed){setErr((await managed.reorder(from,toIdx))??"");return;}
    const list = options.filter((o) => o.value !== from); const moved = options.find((o) => o.value === from); if (!moved) return;
    list.splice(Math.min(toIdx > posOf(from) ? toIdx - 1 : toIdx, list.length), 0, moved);
    setErr((await saveOptionSettings(list.map((o, i) => ({ ...settingFor(o), position: i })))) ?? "");
  }
  async function setColor(o: NOption, tone: Tone) { setErr((await (managed?managed.color(o.value,tone):saveOptionSettings([{ ...settingFor(o), color: tone }]))) ?? ""); }
  async function rename(o: NOption) {
    const to = nameDraft.trim(); if (!to || to === o.label) return;
    if(managed){setErr((await managed.rename(o.value,to))??"");return;}
    if (onRename) { const e = await onRename(o.value, to); if (e) return setErr(e); const st = settingFor(o); await deleteOptionSetting(property!, o.value); setErr((await saveOptionSettings([{ ...st, value: to, label: null }])) ?? ""); setEditing(to); }
    else setErr((await saveOptionSettings([{ ...settingFor(o), label: to }])) ?? "");
  }
  async function remove(o: NOption) {
    if(managed){if(!await askConfirm({title:`Hapus opsi “${o.label}”?`,message:managed.removeMessage??"Opsi tidak lagi tersedia.",confirmLabel:"Hapus",danger:true}))return;const e=await managed.remove(o.value);setErr(e??"");if(!e)setEditing(null);return;}
    if (!onRemove || !(await askConfirm({ title: `Hapus opsi “${o.label}”?`, message: "Opsi ini dikosongkan dari semua konten yang memakainya.", confirmLabel: "Hapus", danger: true }))) return;
    const e = await onRemove(o.value); if (e) return setErr(e);
    await deleteOptionSetting(property!, o.value); setEditing(null);
  }
  const editOpt = editing ? options.find((o) => o.value === editing) ?? null : null;
  return <Popover open={open} onOpenChange={(o) => { setOpen(o); if (o) { setQ(""); setEditing(null); setErr(""); } }}>
    <PopoverTrigger asChild>
      <button type="button" disabled={disabled} aria-label={label} className="flex min-h-8 w-full min-w-0 items-center rounded-[4px] px-1.5 py-1 text-left text-[14px] !outline-none hover:bg-[color-mix(in_srgb,var(--s3-text)_6%,transparent)] disabled:cursor-default disabled:hover:bg-transparent">
        {current ? <NTag tone={current.tone}>{current.label}</NTag> : <span className="text-[var(--s3-muted)]">{emptyLabel??"Empty"}</span>}
      </button>
    </PopoverTrigger>
    <PopoverContent align="start" sideOffset={-32} className="w-[min(400px,calc(100vw-32px))] !backdrop-blur-none p-0">
      {editOpt ? <div className="p-2">
        <div className="flex items-center gap-2 px-1 pb-2"><button type="button" aria-label="Kembali" onClick={() => setEditing(null)} className="grid size-7 place-items-center rounded-[4px] text-[var(--s3-muted)] hover:bg-[var(--s3-soft)]"><ChevronLeft className="size-4" /></button><span className="text-[13px] font-semibold">Edit opsi</span></div>
        <input autoFocus aria-label="Nama opsi" value={nameDraft} onChange={(e) => setNameDraft(e.target.value)} onBlur={() => void rename(editOpt)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); } }}
          className="h-8 w-full rounded-[4px] border border-[var(--s3-border)] !bg-transparent px-2 text-[14px] !shadow-none !outline-none focus:border-[var(--s3-action)]" />
        {(onRemove||managed) && <button type="button" onClick={() => void remove(editOpt)} className="mt-1 flex w-full items-center gap-2 rounded-[4px] px-2 py-1.5 text-left text-[14px] hover:bg-[var(--s3-soft)]"><Trash2 className="size-4 text-[var(--s3-muted)]" />Delete</button>}
        <p className="mt-2 border-t border-[var(--s3-border)] px-2 pb-1 pt-2 text-[12px] text-[var(--s3-muted)]">Colors</p>
        {COLOR_NAMES.map(([t, n]) => <button key={t} type="button" onClick={() => void setColor(editOpt, t)} className="flex w-full items-center gap-2 rounded-[4px] px-2 py-1 text-left text-[14px] hover:bg-[var(--s3-soft)]">
          <span className={`size-[18px] rounded-[4px] ${TAG_BG}`} style={tagStyle(t)} aria-hidden />{n}{editOpt.tone === t && <Check className="ml-auto size-4" aria-label="dipilih" />}</button>)}
      </div> : <>
      <div className="flex min-h-11 flex-wrap items-center gap-1.5 border-b border-[var(--s3-border)] px-3 py-2">
        {current && <span className={`inline-flex items-center gap-1 rounded-[4px] py-[1px] pl-2 pr-1 text-[14px] leading-[22px] ${TAG_BG}`} style={tagStyle(current.tone)}>{current.label}
          <button type="button" aria-label={`Hapus ${label}`} onClick={() => pick(null)} className="grid size-4 place-items-center rounded-sm opacity-70 hover:opacity-100"><X className="size-3.5" /></button></span>}
        <input autoFocus aria-label={`Cari ${label}`} placeholder={managed?"Search for an option...":undefined} value={q} onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (canCreate&&managed) create(); else if (shown[0]) pick(shown[0].value); else if (canCreate) create(); } }}
          className="min-w-[60px] flex-1 rounded-none !bg-transparent text-[14px] !shadow-none !outline-none placeholder:text-[var(--s3-muted)]" />
      </div>
      <div className="max-h-[360px] overflow-y-auto p-1.5" onDragOver={(e) => { if (dragging) e.preventDefault(); }}>
        <p className="px-2 pb-1 pt-1.5 text-[12px] text-[var(--s3-muted)]">{onCreate ? "Select an option or create one" : "Select an option"}</p>
        {shown.map((o, i) => <div key={o.value} role="option" aria-selected={o.value === value} tabIndex={-1}
          draggable={manageable && !q} onDragStart={(e) => { setDragging(o.value); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", o.value); }}
          onDragOver={(e) => { if (!dragging) return; e.preventDefault(); const r = e.currentTarget.getBoundingClientRect(); setOverIdx(e.clientY < r.top + r.height / 2 ? i : i + 1); }}
          onDrop={(e) => { e.preventDefault(); if (dragging && overIdx !== null) void reorder(dragging, overIdx); setDragging(null); setOverIdx(null); }}
          onDragEnd={() => { setDragging(null); setOverIdx(null); }}
          onClick={() => pick(o.value)}
          className={`group relative flex w-full cursor-pointer items-center gap-2 rounded-[4px] px-1.5 py-[5px] hover:bg-[var(--s3-soft)] ${i === 0 && q ? "bg-[var(--s3-soft)]" : ""} ${dragging === o.value ? "opacity-40" : ""}`}>
          {overIdx === i && dragging && <span className="absolute inset-x-1 -top-px h-0.5 rounded bg-[var(--s3-action)]" aria-hidden />}
          {overIdx === i + 1 && i === shown.length - 1 && dragging && <span className="absolute inset-x-1 -bottom-px h-0.5 rounded bg-[var(--s3-action)]" aria-hidden />}
          <GripVertical className={`size-4 shrink-0 text-[var(--s3-muted)] ${manageable && !q ? "cursor-grab" : "opacity-40"}`} aria-label={manageable ? "Seret untuk mengurutkan" : undefined} />
          <NTag tone={o.tone}>{o.label}</NTag>
          {manageable && <button type="button" aria-label={`Edit opsi ${o.label}`} onClick={(e) => { e.stopPropagation(); setEditing(o.value); setNameDraft(o.label); setErr(""); }}
            className={`ml-auto grid size-6 shrink-0 place-items-center rounded-[4px] text-[var(--s3-muted)] hover:bg-[color-mix(in_srgb,var(--s3-text)_10%,transparent)] ${managed?"opacity-100":"opacity-0 focus-visible:opacity-100 group-hover:opacity-100"}`}><MoreHorizontal className="size-4" /></button>}
        </div>)}
        {canCreate && <button type="button" onClick={create} className="flex w-full items-center gap-2 rounded-[4px] px-2 py-[5px] text-left text-[14px] hover:bg-[var(--s3-soft)]">
          <span className="text-[var(--s3-muted)]">Create</span><NTag tone={createTone}>{q.trim()}</NTag></button>}
        {!shown.length && !canCreate && <p className="px-2 py-2 text-[13px] text-[var(--s3-muted)]">No options</p>}
      </div></>}
      {err && <p role="alert" className="border-t border-[var(--s3-border)] px-3 py-2 text-[12px] text-[var(--s3-bad)]">{err}</p>}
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

/** Properti teks/URL ala Notion: link tampil bisa diklik (dengan pratinjau saat disorot); klik area kosong untuk mengubah. */
export function NotionLinkField({ label, value, onChange, disabled }: { label: string; value: string; onChange: (v: string) => void; disabled?: boolean }) {
  const [editing, setEditing] = useState(false);
  if (editing && !disabled) return <textarea autoFocus rows={1} aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} onBlur={() => setEditing(false)}
    onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); setEditing(false); } if (e.key === "Escape") setEditing(false); }}
    ref={(el) => { if (el) { el.style.height = "auto"; el.style.height = `${el.scrollHeight}px`; } }}
    className="block min-h-8 w-full resize-none rounded-[4px] border-0 !bg-[color-mix(in_srgb,var(--s3-text)_6%,transparent)] px-1.5 py-1 text-[14px] leading-6 !shadow-none !outline-none" />;
  return <div data-link-preview role={disabled ? undefined : "button"} tabIndex={disabled ? undefined : 0} aria-label={disabled ? undefined : `Ubah ${label}`}
    onClick={() => !disabled && setEditing(true)} onKeyDown={(e) => { if (!disabled && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); setEditing(true); } }}
    className={`min-h-8 w-full min-w-0 whitespace-pre-wrap break-words rounded-[4px] px-1.5 py-1 text-[14px] leading-6 ${disabled ? "" : "cursor-text hover:bg-[color-mix(in_srgb,var(--s3-text)_6%,transparent)]"}`}>
    {value.trim() ? <Linkified text={value} /> : <span className="text-[var(--s3-muted)]">Empty</span>}
  </div>;
}
