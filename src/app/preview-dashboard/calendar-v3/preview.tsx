"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createClient } from "@/lib/supabase/client";
import { pesanError } from "@/lib/errors";
import { canOperateContent } from "@/lib/content-operational";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarDays, ChevronLeft, ChevronRight, MessageSquare, Plus, Table2, Maximize2 } from "lucide-react";
import { AppShell } from "@/components/spv3/app-shell";
import { PageHeader, PreviewIndicator } from "@/components/spv3/page-header";
import { Pill, Section } from "@/components/spv3/kit";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { ScriptPeekContext } from "@/components/spv3/script-peek-context";
import { addDays, formatDate } from "@/lib/date";
import { TEMPLATES, CONTENT_LABEL, FORMAT_LABEL, PLATFORM_LABEL, PRODUCTION_LABEL, SCRIPT_LABEL, THUMB_LABEL, isHttpUrl, stage, type ContentItem, type Person, type Platform } from "@/lib/content";
import type { Role } from "@/lib/types";
import { useConfirm } from "@/components/spv3/confirm-dialog";
import { Tag, pillarTone, calendarStatusChips } from "@/components/spv3/content-chips";
import { useOptionSettings } from "@/lib/option-settings";

const PLATFORMS: Platform[] = ["instagram", "tiktok", "ig_story", "youtube"];
const DAYS = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"]; // minggu mulai Minggu, sama seperti Notion
const localDate = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
const localTime = (iso: string) => new Date(iso).toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit" });
type Filter = "semua" | "draft" | "produksi" | "scheduled" | "published";

export function CalendarPreview({ role, teamSlug, theme, platform, month, today, gridStart, gridEnd, items: itemsProp, unscheduled, people, commentCounts = {}, fixture = false, operational = false, peekId, peekBackHref, peekDocument }: {
  role: Role; teamSlug?: string; theme: "light" | "dark"; platform: Platform; month: string; today: string;
  gridStart: string; gridEnd: string; items: ContentItem[]; commentCounts?: Record<string, number>; unscheduled: ContentItem[]; people: Person[]; fixture?: boolean; operational?:boolean; peekId?:string; peekBackHref?:string; peekDocument?:ReactNode;
}) {
  const router = useRouter();
  const pillarSet = useOptionSettings("pillar"); const formatSet = useOptionSettings("format");
  const pTone = (v: string) => pillarSet.find((x) => x.value === v)?.color ?? pillarTone(v);
  const fTone = (v: string) => formatSet.find((x) => x.value === v)?.color ?? "purple";
  const fLabel = (v: string) => formatSet.find((x) => x.value === v)?.label ?? FORMAT_LABEL[v as keyof typeof FORMAT_LABEL];
  const writable=canOperateContent(operational,fixture,teamSlug,role);
  const busy=useRef(false);
  const [confirm,confirmDialog]=useConfirm();
  const [creating,setCreating]=useState(false);
  const [notice,setNotice]=useState("");
  const suffix=(fixture?"mode=fixture":writable?"mode=operasional":"")+(theme==="dark"?`${fixture||writable?"&":""}tema=gelap`:"");
  const peekGuard=useRef<(()=>Promise<boolean>)|null>(null);
  const registerPeekGuard=useCallback((guard:(()=>Promise<boolean>)|null)=>{peekGuard.current=guard;},[]);
  const closing=useRef(false);
  const [peekNotice,setPeekNotice]=useState("");
  useEffect(()=>{setPeekNotice("");},[peekId]);
  const fullHref=(id:string)=>`/preview-dashboard/scripts-v3/${id}${suffix?"?"+suffix:""}`;
  const peekHref=(id:string)=>`/preview-dashboard/calendar-v3?p=${platform}&m=${month}${suffix?"&"+suffix:""}&peek=${encodeURIComponent(id)}`;
  async function leavePeek(destination:string,expand=false){
    if(closing.current)return;
    closing.current=true;setPeekNotice("");
    try{
      if(peekGuard.current&&!(await peekGuard.current())){setPeekNotice("Perubahan masih disimpan atau belum berhasil tersimpan. Periksa status naskah lalu coba lagi.");return;}
      if(expand)router.push(destination,{scroll:false});else router.replace(destination,{scroll:false});
    }catch{setPeekNotice("Naskah belum dapat ditutup dengan aman. Coba lagi.");}
    finally{closing.current=false;}
  }
  async function createContent(){
    const template=TEMPLATES.find(t=>t.platform===platform);
    if(!writable||!template||busy.current)return;
    if(!(await confirm({title:"Buat konten baru tanpa jadwal?",message:"Konten kosong akan dibuat tanpa tanggal tayang.",confirmLabel:"Buat konten"})))return;
    busy.current=true;setCreating(true);setNotice("");
    try{
      const result=await createClient().from("content_items").insert({platform:template.platform,format:template.format,template:template.key,content:template.blocks,publish_at:null,title:"Tanpa judul"}).select("id").single();
      if(result.error||!result.data)throw result.error??new Error("Konten tidak dikembalikan.");
      router.push(peekHref(result.data.id),{scroll:false});
    }catch(err){setNotice("Pembuatan belum dapat dikonfirmasi. "+pesanError(err)+" Muat ulang sebelum mencoba lagi.");}
    finally{busy.current=false;setCreating(false);}
  }
  // Drag kartu ke tanggal lain = pindah jadwal (jam tayang tetap). Perubahan langsung terlihat, dibatalkan kalau gagal disimpan.
  const [moved, setMoved] = useState<Record<string, string>>({});
  const [dragId, setDragId] = useState<string | null>(null);
  const [overDay, setOverDay] = useState<string | null>(null);
  useEffect(() => { setMoved({}); }, [itemsProp]);
  const items = useMemo(() => itemsProp.map((c) => moved[c.id] ? { ...c, publish_at: moved[c.id] } : c), [itemsProp, moved]);
  async function moveTo(id: string, day: string) {
    const c = items.find((x) => x.id === id);
    if (!writable || !c?.publish_at || localDate(c.publish_at) === day || busy.current) return;
    const hhmm = new Date(c.publish_at).toLocaleTimeString("en-GB", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit", hour12: false });
    const next = new Date(`${day}T${hhmm}:00+07:00`).toISOString();
    const before = c.publish_at;
    busy.current = true; setNotice(""); setMoved((m) => ({ ...m, [id]: next }));
    try {
      const result = await createClient().from("content_items").update({ publish_at: next }).eq("id", id).select("id").single();
      if (result.error || !result.data) throw result.error ?? new Error("Perubahan tidak dikonfirmasi.");
      setNotice(`Jadwal “${c.title}” dipindah ke ${formatDate(day, { weekday: "long", day: "numeric", month: "short" })}.`);
      router.refresh();
    } catch (err) {
      setMoved((m) => ({ ...m, [id]: before }));
      setNotice("Jadwal belum bisa dipindah. " + pesanError(err));
    } finally { busy.current = false; }
  }
  // Tambah langsung di kalender (seperti "+ New" Notion): ketik judul di sel tanggal, Enter = simpan.
  const [draftDay, setDraftDay] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const cancelDraft = useRef(false);
  async function quickAdd(day: string) {
    if (cancelDraft.current) { cancelDraft.current = false; setDraftDay(null); return; }
    const title = draftTitle.trim();
    const template = TEMPLATES.find((t) => t.platform === platform);
    if (!title) { setDraftDay(null); return; }
    if (!writable || !template || busy.current) return;
    busy.current = true; setCreating(true); setNotice("");
    try {
      const result = await createClient().from("content_items").insert({ platform: template.platform, format: template.format, template: template.key, content: template.blocks, publish_at: new Date(`${day}T09:00:00+07:00`).toISOString(), title }).select("id").single();
      if (result.error || !result.data) throw result.error ?? new Error("Konten tidak dikembalikan.");
      setDraftTitle(""); setDraftDay(null); router.refresh();
    } catch (err) { setNotice("Konten belum tersimpan. " + pesanError(err)); }
    finally { busy.current = false; setCreating(false); }
  }
  const [view, setView] = useState<"kalender" | "tabel">("kalender");
  const [filter, setFilter] = useState<Filter>("semua");
  const [sort, setSort] = useState<"date" | "title">("date");
  const monthItems = items.filter((c) => c.publish_at && localDate(c.publish_at).startsWith(month));
  const all = [...monthItems, ...unscheduled];
  const category = (c: ContentItem): Filter => c.content_status === "published" ? "published" : c.content_status === "scheduled" ? "scheduled" : c.production_status ? "produksi" : "draft";
  const filtered = all.filter((c) => filter === "semua" || category(c) === filter);
  const filteredScheduled = filtered.filter((c) => !!c.publish_at);
  // Desktop grid includes visible dates from adjacent months; monthly totals and table stay monthly.
  const gridScheduled = items.filter(c=>c.publish_at&&localDate(c.publish_at)>=gridStart&&localDate(c.publish_at)<=gridEnd&&(filter==="semua"||category(c)===filter));
  const filteredUnscheduled = filtered.filter((c) => !c.publish_at);
  const days = useMemo(() => { const out: string[] = []; for (let d = gridStart; d <= gridEnd; d = addDays(d, 1)) out.push(d); return out; }, [gridStart, gridEnd]);
  const who = (id: string | null) => people.find((p) => p.id === id)?.nickname ?? "—";
  const monthLabel = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-01T00:00:00Z`));
  const nav = (m: string, p = platform) => router.push(`/preview-dashboard/calendar-v3?p=${p}&m=${m}${suffix?"&"+suffix:""}`);
  const shift = (delta: number) => { const d = new Date(`${month}-01T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() + delta); nav(d.toISOString().slice(0, 7)); };
  const link = (c: ContentItem) => peekHref(c.id);
  const item = (c: ContentItem) => { const chips = calendarStatusChips(c); const comments = commentCounts[c.id] ?? 0;
    return <Link key={c.id} href={link(c)} scroll={false} draggable={writable} onDragStart={(e) => { if (!writable) return; setDragId(c.id); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", c.id); }} onDragEnd={() => { setDragId(null); setOverDay(null); }}
      className={`s3-focus block min-w-0 rounded-lg border border-[var(--s3-border)] bg-[var(--s3-nested)] p-2 text-[13px] hover:border-[var(--s3-brand-border)] ${writable ? "cursor-grab active:cursor-grabbing" : ""} ${dragId === c.id ? "opacity-40" : ""}`}>
      <span className="flex items-start justify-between gap-1.5"><span className="min-w-0 break-words font-semibold leading-snug">{c.title}</span>{comments > 0 && <span className="inline-flex shrink-0 items-center gap-0.5 pt-0.5 text-[11px] text-[var(--s3-muted)]" aria-label={`${comments} diskusi`}><MessageSquare className="size-3" aria-hidden />{comments}</span>}</span>
      <span className="mt-1.5 flex flex-col items-start gap-1">
        {chips.map(chip=><Tag key={chip.label} tone={chip.tone} dot={chip.dot}>{chip.label}</Tag>)}
        {c.pillar && <Tag tone={pTone(c.pillar)}>{c.pillar}</Tag>}
        {c.thumbnail_status === "ready" && <Tag tone="green">THUMBNAIL READY</Tag>}{c.thumbnail_status === "editing" && <Tag tone="amber">THUMBNAIL EDITING</Tag>}
        {c.format && <Tag tone={fTone(c.format)}>{fLabel(c.format)}</Tag>}
      </span>
    </Link>; };
  return <AppShell role={role} teamSlug={teamSlug} activeHref="/kalender" initialTheme={theme} dataFixture={fixture}>
    <PageHeader title="Content Calendar" indicator={<PreviewIndicator>{fixture ? "DATA CONTOH" : writable?"OPERASIONAL":"PRATINJAU · BACA SAJA"}</PreviewIndicator>} />
    {notice&&<p role="status" className="s3-nested p-3 text-xs">{notice}</p>}
    <div className="flex flex-wrap items-center gap-2">
      {PLATFORMS.map((p) => <Button key={p} variant={p === platform ? "primary" : "secondary"} size="sm" onClick={() => nav(month, p)}>{PLATFORM_LABEL[p]}</Button>)}
      {writable&&<Button size="sm" className="ml-auto" disabled={creating} onClick={createContent}>{creating?"Membuat…":"Tambah konten"}</Button>}
    </div>
    <section className="s3-surface p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <strong className="text-[18px] font-bold capitalize">{monthLabel}</strong>
        <div className="ml-auto flex flex-wrap items-center gap-1">
          <Button size="sm" variant="ghost" onClick={() => shift(-1)} aria-label="Bulan sebelumnya"><ChevronLeft className="size-4" /></Button>
          <Button size="sm" variant="secondary" onClick={() => nav(today.slice(0, 7))}>Hari ini</Button>
          <Button size="sm" variant="ghost" onClick={() => shift(1)} aria-label="Bulan berikutnya"><ChevronRight className="size-4" /></Button>
          <span className="mx-1 h-5 w-px bg-[var(--s3-line)]" aria-hidden />
          <Button size="sm" variant={view === "kalender" ? "primary" : "secondary"} onClick={() => setView("kalender")}><CalendarDays className="size-4" /> Kalender</Button><Button size="sm" variant={view === "tabel" ? "primary" : "secondary"} onClick={() => setView("tabel")}><Table2 className="size-4" /> Tabel</Button>
        </div>
      </div>
      {view === "kalender" ? <>
        <div className="space-y-3 md:hidden">
          <div role="grid" aria-label="Kalender bulan" className="grid grid-cols-7 overflow-hidden rounded-xl border border-[var(--s3-line)]">{DAYS.map((d) => <div key={d} className="border-b border-[var(--s3-border)] p-1 text-center text-[11px] font-semibold text-[var(--s3-muted)]">{d}</div>)}{days.map((d) => { const n = filteredScheduled.filter((c) => c.publish_at && localDate(c.publish_at) === d).length; return <div key={d} className={`flex min-h-12 flex-col items-center gap-0.5 border-b border-r border-[var(--s3-line)] p-1 ${d.startsWith(month) ? "" : "bg-[var(--s3-nested)] opacity-60"}`}><span className={`inline-grid size-6 place-items-center text-[12px] ${d === today ? "rounded-full bg-[var(--s3-action)] font-bold text-[var(--s3-on-action)]" : ""}`}>{Number(d.slice(8))}</span>{n > 0 && <span className="rounded-full bg-[var(--s3-soft)] px-1.5 text-[10px] font-bold text-[var(--s3-action-text)]">{n}</span>}</div>; })}</div>
          {days.filter((d) => d.startsWith(month) && filteredScheduled.some((c) => c.publish_at && localDate(c.publish_at) === d)).map((d) => <div key={d} className="s3-nested p-3"><strong className="text-[13px]">{formatDate(d, { weekday: "long", day: "numeric", month: "short" })}</strong><div className="mt-2 space-y-1">{filteredScheduled.filter((c) => c.publish_at && localDate(c.publish_at) === d).map(item)}</div></div>)}
          {filteredScheduled.length === 0 && <p className="text-[12px] text-[var(--s3-muted)]">Belum ada konten terjadwal untuk filter ini.</p>}
        </div>
        <div className="hidden overflow-x-auto md:block"><div role="grid" aria-label="Kalender bulan" className="grid min-w-[760px] grid-cols-7 gap-px overflow-hidden rounded-xl border border-[var(--s3-line)] bg-[var(--s3-line)]">{DAYS.map((d) => <div key={d} role="columnheader" className="bg-[var(--s3-nested)] p-2 text-center text-[12px] font-semibold text-[var(--s3-muted)]">{d}</div>)}{days.map((d) => { const inMonth = d.startsWith(month); const isToday = d === today; const over = overDay === d && dragId !== null; const dayNum = Number(d.slice(8)); return <div key={d} role="gridcell" aria-current={isToday ? "date" : undefined}
  onDragOver={(e) => { if (writable && dragId) { e.preventDefault(); e.dataTransfer.dropEffect = "move"; if (overDay !== d) setOverDay(d); } }}
  onDrop={(e) => { e.preventDefault(); const id = dragId ?? e.dataTransfer.getData("text/plain"); setDragId(null); setOverDay(null); if (id) void moveTo(id, d); }}
  className={`group/cell flex min-h-36 min-w-0 flex-col gap-1.5 p-1.5 ${over ? "bg-[var(--s3-soft)] ring-2 ring-inset ring-[var(--s3-action)]" : "bg-[var(--s3-card)]"}`}>
  <div className="flex items-center justify-between">{writable ? <button type="button" aria-label={`Tambah konten ${formatDate(d, { day: "numeric", month: "long" })}`} onClick={() => { cancelDraft.current = false; setDraftDay(d); setDraftTitle(""); }} className="grid size-6 place-items-center rounded-md text-[var(--s3-muted)] opacity-0 hover:bg-[var(--s3-soft)] hover:text-[var(--s3-text)] focus-visible:opacity-100 group-hover/cell:opacity-100"><Plus className="size-4" aria-hidden /></button> : <span />}
  <span className={`inline-grid h-6 min-w-6 place-items-center px-1 text-[12px] ${isToday ? "rounded-full bg-[var(--s3-action)] font-bold text-[var(--s3-on-action)]" : inMonth ? "font-semibold" : "text-[var(--s3-muted)] opacity-60"}`}>{dayNum === 1 ? `1 ${new Intl.DateTimeFormat("id-ID", { month: "short", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`))}` : dayNum}</span></div>
  <div className="flex min-w-0 flex-col gap-1.5">{gridScheduled.filter((c) => c.publish_at && localDate(c.publish_at) === d).map(item)}
  {draftDay === d && <textarea autoFocus rows={2} aria-label="Judul konten baru" placeholder="Ketik judul, Enter untuk simpan" value={draftTitle} disabled={creating}
    onChange={(e) => setDraftTitle(e.target.value.replace(/\n/g, " "))} onBlur={() => void quickAdd(d)}
    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void quickAdd(d); } if (e.key === "Escape") { cancelDraft.current = true; setDraftTitle(""); setDraftDay(null); } }}
    className="w-full resize-none rounded-lg border border-[var(--s3-action)] !bg-[var(--s3-nested)] p-2 text-[13px] font-semibold leading-snug !shadow-none !outline-none placeholder:font-normal placeholder:text-[var(--s3-muted)]" />}
  </div></div>; })}</div></div>
      </> : <div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left text-[12px]"><thead className="border-b border-[var(--s3-border)] text-[var(--s3-muted)]"><tr><th className="p-2"><button onClick={() => setSort("title")}>Judul ↕</button></th><th className="p-2"><button onClick={() => setSort("date")}>Publish ↕</button></th><th className="p-2">Format</th><th className="p-2">PIC</th><th className="p-2">Pillar</th><th className="p-2">Naskah</th><th className="p-2">Produksi</th><th className="p-2">Thumbnail</th><th className="p-2">Konten</th><th className="p-2">Link</th></tr></thead><tbody>{[...filtered].sort((a,b) => sort === "title" ? a.title.localeCompare(b.title) : (a.publish_at ?? "9").localeCompare(b.publish_at ?? "9")).map((c) => <tr key={c.id} className="border-b border-[var(--s3-border)]"><td className="p-2 font-semibold"><Link href={link(c)} scroll={false}>{c.title}</Link></td><td className="p-2">{c.publish_at ? `${localDate(c.publish_at)} ${localTime(c.publish_at)}` : "Belum"}</td><td className="p-2">{c.format ? FORMAT_LABEL[c.format] : "—"}</td><td className="p-2">{who(c.pic_id)}</td><td className="p-2">{c.pillar ?? "—"}</td><td className="p-2">{SCRIPT_LABEL[c.script_status]}</td><td className="p-2">{c.production_status ? PRODUCTION_LABEL[c.production_status] : "—"}</td><td className="p-2">{c.thumbnail_status ? THUMB_LABEL[c.thumbnail_status] : "—"}</td><td className="p-2">{c.content_status ? CONTENT_LABEL[c.content_status] : "—"}</td><td className="p-2">{c.post_url && isHttpUrl(c.post_url) ? <a href={c.post_url} target="_blank" rel="noreferrer" className="text-[var(--s3-action-text)]">Buka</a> : "—"}</td></tr>)}</tbody></table>{!filtered.length && <p className="p-6 text-center text-[13px] text-[var(--s3-muted)]">Belum ada konten untuk filter ini.</p>}</div>}
    </section>
    <Section title={`Belum dijadwalkan · ${filteredUnscheduled.length}`}><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{filteredUnscheduled.map((c) => <Link key={c.id} href={link(c)} scroll={false} className="s3-surface p-4 hover:border-[var(--s3-brand-border)]"><strong className="block text-[13px]">{c.title}</strong><div className="mt-2 flex gap-2"><Pill tone={c.script_status === "revisi" ? "warn" : "brand"}>{stage(c).label}</Pill>{c.format && <Pill>{FORMAT_LABEL[c.format]}</Pill>}</div></Link>)}{!filteredUnscheduled.length && <p className="text-[13px] text-[var(--s3-muted)]">Tidak ada konten belum dijadwalkan untuk filter ini.</p>}</div></Section>
    <Dialog open={!!peekId} onOpenChange={open=>{if(!open&&peekBackHref)void leavePeek(peekBackHref);}}>
      <DialogContent open={!!peekId} bare title="Detail konten" description="Naskah dan properti konten dari kalender" size="lg" className="lg:w-[960px] lg:max-w-[960px] md:h-[90dvh]" actions={peekId?<button type="button" aria-label="Buka sebagai halaman penuh" title="Buka sebagai halaman penuh" onClick={()=>void leavePeek(fullHref(peekId),true)} className="s3-focus grid size-10 place-items-center rounded-xl text-[var(--s3-muted)] hover:bg-[var(--s3-soft)]"><Maximize2 className="size-4" aria-hidden/></button>:null}>
        {peekNotice&&<p role="alert" className="s3-nested p-2 text-xs text-[var(--s3-warn)]">{peekNotice}</p>}
        <ScriptPeekContext.Provider value={registerPeekGuard}>{peekDocument}</ScriptPeekContext.Provider>
      </DialogContent>
    </Dialog>
    {confirmDialog}
  </AppShell>;
}
