"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type PointerEvent, type DragEvent } from "react";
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
import { planCalendarMove, reverseCalendarMoves, type ScheduleMove } from "@/lib/calendar-bulk-move";

const PLATFORMS: Platform[] = ["instagram", "tiktok", "ig_story", "youtube"];
const DAYS = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"]; // minggu mulai Minggu, sama seperti Notion
const localDate = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
const localTime = (iso: string) => new Date(iso).toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit" });
type Filter = "semua" | "draft" | "produksi" | "scheduled" | "published";
type DragGroup = { anchor: string; ids: string[] };
type SelectionBox = { left: number; top: number; width: number; height: number };
type Marquee = { pointer: number; x: number; y: number; base: string[] };
const monthShift = (m: string, offset: number) => {
  const d = new Date(m + "-01T00:00:00Z");
  d.setUTCMonth(d.getUTCMonth() + offset);
  return d.toISOString().slice(0, 7);
};
const monthDays = (m: string) => {
  const d = new Date(m + "-01T00:00:00Z");
  const count = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  return Array.from({length: count}, (_, i) => m + "-" + String(i + 1).padStart(2,"0"));
};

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
  // Bulk drag retains the grabbed card as the anchor; only publish_at changes.
  const [moved, setMoved] = useState<Record<string, string>>({});
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectMode, setSelectMode] = useState(false);
  const [drag, setDrag] = useState<DragGroup | null>(null);
  const dragRef = useRef<DragGroup | null>(null);
  const [overDay, setOverDay] = useState<string | null>(null);
  const [dropMonth, setDropMonth] = useState<string | null>(null);
  const [targetDate, setTargetDate] = useState("");
  const [savingMove, setSavingMove] = useState(false);
  const [undoMoves, setUndoMoves] = useState<ScheduleMove[]>([]);
  const marqueeRef = useRef<Marquee | null>(null);
  const [selectionBox, setSelectionBox] = useState<SelectionBox | null>(null);
  useEffect(() => { setMoved({}); }, [itemsProp]);
  const items = useMemo(() => itemsProp.map((c) => moved[c.id] ? { ...c, publish_at: moved[c.id] } : c), [itemsProp, moved]);
  const toggleId = (id: string) => setSelectedIds(old => old.includes(id) ? old.filter(x => x !== id) : [...old, id]);
  const clearSelection = () => { setSelectedIds([]); setSelectMode(false); setTargetDate(""); };
  function finishDrag() { dragRef.current = null; setDrag(null); setOverDay(null); setDropMonth(null); }
  function startDrag(e: DragEvent<HTMLAnchorElement>, id: string) {
    if (!writable || busy.current) { e.preventDefault(); return; }
    const ids = selectedIds.includes(id) ? [...selectedIds] : [id];
    if (ids.length > 500) { e.preventDefault(); setNotice("Pilih maksimal 500 konten sekali pindah."); return; }
    const group = { anchor:id, ids };
    dragRef.current = group; setDrag(group); setSelectedIds(ids);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", id);
    if (ids.length > 1) {
      const badge = document.createElement("div");
      badge.textContent = ids.length + " konten";
      badge.style.cssText = "position:fixed;left:-1000px;top:0;padding:12px 18px;border-radius:10px;background:var(--s3-action);color:var(--s3-on-action);font:600 14px sans-serif;pointer-events:none";
      document.body.append(badge); e.dataTransfer.setDragImage(badge, 16, 16);
      window.setTimeout(() => badge.remove(), 0);
    }
  }
  function startSelection(e: PointerEvent<HTMLDivElement>) {
    if (!writable || busy.current || e.pointerType !== "mouse" || e.button !== 0 || dragRef.current ||
      !(e.target instanceof Element) || e.target.closest("a,button,input,textarea,select,[contenteditable=true]")) return;
    const grid = e.currentTarget.getBoundingClientRect();
    marqueeRef.current = { pointer:e.pointerId, x:e.clientX-grid.left, y:e.clientY-grid.top, base:e.metaKey||e.ctrlKey||e.shiftKey ? [...selectedIds] : [] };
    e.currentTarget.setPointerCapture(e.pointerId); e.preventDefault();
  }
  function updateSelection(e: PointerEvent<HTMLDivElement>) {
    const m = marqueeRef.current;
    if (!m || m.pointer !== e.pointerId) return;
    const grid = e.currentTarget.getBoundingClientRect(), x=e.clientX-grid.left, y=e.clientY-grid.top;
    if (!selectionBox && Math.hypot(x-m.x,y-m.y)<5) return;
    const box = {left:Math.min(m.x,x),top:Math.min(m.y,y),width:Math.abs(x-m.x),height:Math.abs(y-m.y)};
    setSelectionBox(box);
    const found = Array.from(e.currentTarget.querySelectorAll<HTMLElement>("[data-calendar-card]")).filter(el=>{
      const r=el.getBoundingClientRect();
      return r.width>0 && r.height>0 && r.left-grid.left<box.left+box.width && r.right-grid.left>box.left && r.top-grid.top<box.top+box.height && r.bottom-grid.top>box.top;
    }).map(el=>el.dataset.calendarCard!).filter(Boolean);
    setSelectedIds([...new Set([...m.base,...found])]);
    e.preventDefault();
  }
  function finishSelection(e: PointerEvent<HTMLDivElement>, cancelled=false) {
    const m=marqueeRef.current;
    if (!m || m.pointer!==e.pointerId) return;
    if (cancelled) setSelectedIds(m.base);
    else if (!selectionBox && !m.base.length) clearSelection();
    marqueeRef.current=null;setSelectionBox(null);
    if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);
  }
  async function persistMoves(moves: ScheduleMove[], undo=false) {
    if (!writable || busy.current || !moves.length) return;
    busy.current=true;setSavingMove(true);setNotice("");
    const patch=(key:"before"|"after")=>Object.fromEntries(moves.map(m=>[m.id,m[key]]));
    setMoved(old=>({...old,...patch("after")}));
    try {
      const supabase=createClient();
      if(moves.length===1) {
        // Retain the existing single-card path even before the additive RPC is applied.
        const m=moves[0];
        const result=await supabase.from("content_items").update({publish_at:m.after}).eq("id",m.id).eq("publish_at",m.before).select("id").single();
        if(result.error||!result.data)throw result.error??new Error("Perubahan tidak dikonfirmasi.");
      } else {
        const result=await supabase.rpc("move_content_calendar_group",{p_moves:moves.map(m=>({id:m.id,before_at:m.before,after_at:m.after}))});
        if(result.error||result.data!==moves.length)throw result.error??new Error("Jumlah perubahan tidak sesuai.");
      }
      setUndoMoves(undo?[]:reverseCalendarMoves(moves));clearSelection();
      setNotice(undo?"Perpindahan jadwal dibatalkan.":moves.length+" konten berhasil dipindahkan.");
      router.refresh();
    } catch(err) {
      setMoved(old=>({...old,...patch("before")}));
      setNotice("Perpindahan belum dapat dikonfirmasi. "+pesanError(err)+" Jadwal dimuat ulang untuk memastikan data terbaru.");
      router.refresh();
    } finally {busy.current=false;setSavingMove(false);}
  }
  function moveGroup(group: DragGroup, day: string) {
    const moves=planCalendarMove(items,group.ids,group.anchor,day);
    if(moves.length)void persistMoves(moves);
    else if(items.find(c=>c.id===group.anchor)?.publish_at && localDate(items.find(c=>c.id===group.anchor)!.publish_at!)!==day) setNotice("Pilihan atau tanggal tidak valid. Pilih ulang konten.");
  }
  function dragOver(e: DragEvent<HTMLElement>, day:string) {
    if(!writable||!dragRef.current||busy.current)return;
    e.preventDefault();e.dataTransfer.dropEffect="move";setOverDay(day);
  }
  function dropOn(e: DragEvent<HTMLElement>,day:string) {
    const group=dragRef.current;
    if(!group||!writable)return;
    e.preventDefault();finishDrag();moveGroup(group,day);
  }
  const dropCounts=useMemo(()=>{
    const counts:Record<string,number>={};
    if(drag&&overDay)for(const m of planCalendarMove(items,drag.ids,drag.anchor,overDay)){
      const day=localDate(m.after);counts[day]=(counts[day]??0)+1;
    }
    return counts;
  },[drag,overDay,items]);
  function moveSelectedTo(day:string) {
    const anchor=items.filter(c=>selectedIds.includes(c.id)&&c.publish_at).sort((a,b)=>Date.parse(a.publish_at!)-Date.parse(b.publish_at!))[0];
    if(anchor)moveGroup({anchor:anchor.id,ids:selectedIds},day);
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
  useEffect(()=>{setSelectedIds([]);setSelectMode(false);setTargetDate("");setUndoMoves([]);},[platform,month,filter,view]);
  useEffect(()=>{
    const onKey=(e:KeyboardEvent)=>{
      if(e.key!=="Escape"||e.target instanceof Element&&e.target.closest("textarea,input,[contenteditable=true]"))return;
      setSelectedIds([]);setSelectMode(false);setTargetDate("");marqueeRef.current=null;setSelectionBox(null);
      dragRef.current=null;setDrag(null);setOverDay(null);setDropMonth(null);
    };
    window.addEventListener("keydown",onKey);
    return()=>window.removeEventListener("keydown",onKey);
  },[]);
  function toggleDate(day:string) {
    const ids=gridScheduled.filter(c=>c.publish_at&&localDate(c.publish_at)===day).map(c=>c.id);
    setSelectedIds(old=>ids.length&&ids.every(id=>old.includes(id))?old.filter(id=>!ids.includes(id)):[...new Set([...old,...ids])]);
  }
  const days = useMemo(() => { const out: string[] = []; for (let d = gridStart; d <= gridEnd; d = addDays(d, 1)) out.push(d); return out; }, [gridStart, gridEnd]);
  // HP: daftar hanya untuk satu minggu (default minggu ini); tanggal di kalender kecil bisa ditekan untuk pindah minggu.
  const [phonePick, setPhonePick] = useState<string | null>(null);
  const [phoneAll, setPhoneAll] = useState(false);
  const phoneAnchor = phonePick && days.includes(phonePick) ? phonePick : today.startsWith(month) && days.includes(today) ? today : `${month}-01`;
  const phoneRow = Math.max(0, Math.floor(days.indexOf(phoneAnchor) / 7));
  const phoneWeek = days.slice(phoneRow * 7, phoneRow * 7 + 7);
  const who = (id: string | null) => people.find((p) => p.id === id)?.nickname ?? "—";
  const monthLabel = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-01T00:00:00Z`));
  const nav = (m: string, p = platform) => router.push(`/preview-dashboard/calendar-v3?p=${p}&m=${m}${suffix?"&"+suffix:""}`);
  const shift = (delta: number) => { const d = new Date(`${month}-01T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() + delta); nav(d.toISOString().slice(0, 7)); };
  const link = (c: ContentItem) => peekHref(c.id);
  const item = (c: ContentItem) => { const chips = calendarStatusChips(c); const comments = commentCounts[c.id] ?? 0;
    const picked=selectedIds.includes(c.id);
    return <Link key={c.id} href={link(c)} scroll={false} data-calendar-card={c.id} aria-label={c.title+(picked?" · dipilih":"")} draggable={writable&&!savingMove}
      onClick={e=>{if(writable&&(e.metaKey||e.ctrlKey||e.shiftKey||selectMode||selectedIds.length>0)){e.preventDefault();if(!busy.current)toggleId(c.id);}}}
      onDragStart={e=>startDrag(e,c.id)} onDragEnd={finishDrag}
      className={"s3-focus block min-w-0 rounded-lg border bg-[var(--s3-nested)] p-2 text-[13px] hover:border-[var(--s3-brand-border)] "+(picked?"border-[var(--s3-action)] ring-1 ring-[var(--s3-action)] bg-[var(--s3-soft)] ":"border-[var(--s3-border)] ")+(writable?"cursor-grab active:cursor-grabbing ":"")+(drag?.ids.includes(c.id)?"opacity-40":"")}>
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
    {(notice||savingMove)&&<div role="status" className="s3-nested flex flex-wrap items-center gap-2 p-3 text-xs"><span>{savingMove?"Menyimpan jadwal…":notice}</span>{undoMoves.length>0&&!savingMove&&<Button variant="ghost" size="sm" className="ml-auto" onClick={()=>void persistMoves(undoMoves,true)}>Undo</Button>}</div>}
    <div className="flex flex-wrap items-center gap-2">
      {PLATFORMS.map((p) => <Button key={p} variant={p === platform ? "primary" : "secondary"} size="sm" onClick={() => nav(month, p)}>{PLATFORM_LABEL[p]}</Button>)}
      {writable&&<Button size="sm" className="ml-auto" disabled={creating} onClick={createContent}>{creating?"Membuat…":"Tambah konten"}</Button>}
    </div>
    <section className="s3-surface relative p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <strong className="text-[18px] font-bold capitalize">{monthLabel}</strong>
        <div className="ml-auto flex flex-wrap items-center gap-1">
          <Button size="sm" variant="ghost" onClick={() => shift(-1)} onDragOver={e=>{if(dragRef.current){e.preventDefault();setDropMonth(monthShift(month,-1));setOverDay(null);}}} aria-label="Bulan sebelumnya"><ChevronLeft className="size-4" /></Button>
          <Button size="sm" variant="secondary" onClick={() => nav(today.slice(0, 7))}>Hari ini</Button>
          <Button size="sm" variant="ghost" onClick={() => shift(1)} onDragOver={e=>{if(dragRef.current){e.preventDefault();setDropMonth(monthShift(month,1));setOverDay(null);}}} aria-label="Bulan berikutnya"><ChevronRight className="size-4" /></Button>
          <span className="mx-1 h-5 w-px bg-[var(--s3-line)]" aria-hidden />
          <Button size="sm" variant={view === "kalender" ? "primary" : "secondary"} onClick={() => setView("kalender")}><CalendarDays className="size-4" /> Kalender</Button><Button size="sm" variant={view === "tabel" ? "primary" : "secondary"} onClick={() => setView("tabel")}><Table2 className="size-4" /> Tabel</Button>
        </div>
      </div>
      {writable&&view==="kalender"&&<div className="mb-3 hidden flex-wrap items-center gap-2 text-[12px] text-[var(--s3-muted)] md:flex">
        <span className="mr-auto" role="status">{drag?("Memindahkan "+drag.ids.length+" konten"+(overDay?" · "+formatDate(overDay):"")):selectedIds.length?selectedIds.length+" konten dipilih · tarik ke tanggal tujuan":"Tarik area kosong atau Ctrl/⌘ + klik untuk memilih konten."}</span>
        <Button variant={selectMode?"primary":"secondary"} size="sm" onClick={()=>selectMode?clearSelection():setSelectMode(true)} aria-pressed={selectMode}>Pilih konten</Button>
        {selectedIds.length>0&&<><Button variant="ghost" size="sm" onClick={clearSelection}>Batal pilih</Button><input aria-label="Tanggal tujuan (konten paling awal)" type="date" value={targetDate} onChange={e=>setTargetDate(e.target.value)} className="max-w-full rounded-md border border-[var(--s3-border)] bg-[var(--s3-card)] p-1.5 text-[12px] text-[var(--s3-text)]"/><Button size="sm" variant="secondary" disabled={!targetDate||savingMove} onClick={()=>moveSelectedTo(targetDate)}>Pindah</Button></>}
      </div>}
      {drag&&dropMonth&&<div className="absolute right-4 top-16 z-30 w-72 max-w-[calc(100%-2rem)] rounded-xl border border-[var(--s3-brand-border)] bg-[var(--s3-card)] p-3 shadow-lg">
        <div className="mb-2 flex items-center justify-between gap-1"><button type="button" className="s3-focus rounded-md px-2 py-1" onDragOver={e=>e.preventDefault()} onDragEnter={()=>setDropMonth(m=>monthShift(m??month,-1))} onClick={()=>setDropMonth(m=>monthShift(m??month,-1))} aria-label="Bulan tujuan sebelumnya">‹</button><strong className="text-xs capitalize">{new Intl.DateTimeFormat("id-ID",{month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(dropMonth+"-01T00:00:00Z"))}</strong><button type="button" className="s3-focus rounded-md px-2 py-1" onDragOver={e=>e.preventDefault()} onDragEnter={()=>setDropMonth(m=>monthShift(m??month,1))} onClick={()=>setDropMonth(m=>monthShift(m??month,1))} aria-label="Bulan tujuan berikutnya">›</button></div>
        <div className="grid grid-cols-7 gap-1">{DAYS.map(d=><span key={d} className="text-center text-[10px] text-[var(--s3-muted)]">{d}</span>)}{Array.from({length:new Date(dropMonth+"-01T00:00:00Z").getUTCDay()},(_,i)=><span key={"empty"+i}/>)}{monthDays(dropMonth).map(d=><div key={d} onDragOver={e=>dragOver(e,d)} onDrop={e=>dropOn(e,d)} className={"flex min-h-8 flex-col items-center justify-center rounded-md border text-xs "+(overDay===d||dropCounts[d]?"border-[var(--s3-action)] bg-[var(--s3-soft)]":"border-[var(--s3-line)]")}>{Number(d.slice(8))}{!!dropCounts[d]&&<span className="text-[9px] text-[var(--s3-action-text)]">+{dropCounts[d]}</span>}</div>)}</div>
        <p className="mt-2 text-[10px] text-[var(--s3-muted)]">Lepaskan pada tanggal tujuan.</p>
      </div>}
      {view === "kalender" ? <>
        <div className="space-y-3 md:hidden">
          <div role="grid" aria-label="Kalender bulan" className="grid grid-cols-7 overflow-hidden rounded-xl border border-[var(--s3-line)]">{DAYS.map((d) => <div key={d} className="border-b border-[var(--s3-border)] p-1 text-center text-[11px] font-semibold text-[var(--s3-muted)]">{d}</div>)}{days.map((d) => { const n = filteredScheduled.filter((c) => c.publish_at && localDate(c.publish_at) === d).length; return <button type="button" key={d} aria-label={`Lihat minggu ${formatDate(d, { day: "numeric", month: "long" })}`} aria-pressed={!phoneAll && phoneWeek.includes(d)} onClick={() => { setPhonePick(d); setPhoneAll(false); }} className={`s3-focus flex min-h-12 cursor-pointer flex-col items-center gap-0.5 border-b border-r border-[var(--s3-line)] p-1 ${!phoneAll && phoneWeek.includes(d) ? "bg-[var(--s3-soft)]" : d.startsWith(month) ? "" : "bg-[var(--s3-nested)] opacity-60"}`}><span className={`inline-grid size-6 place-items-center text-[12px] ${d === today ? "rounded-full bg-[var(--s3-action)] font-bold text-[var(--s3-on-action)]" : ""}`}>{Number(d.slice(8))}</span>{n > 0 && <span className="rounded-full bg-[var(--s3-soft)] px-1.5 text-[10px] font-bold text-[var(--s3-action-text)]">{n}</span>}</button>; })}</div>
          <div className="flex items-center justify-between gap-2"><strong className="text-[13px]">{phoneAll ? "Sebulan penuh" : `${formatDate(phoneWeek[0], { day: "numeric", month: "short" })} – ${formatDate(phoneWeek[phoneWeek.length - 1], { day: "numeric", month: "short" })}`}</strong><Button size="sm" variant="secondary" onClick={() => setPhoneAll((v) => !v)}>{phoneAll ? "Minggu ini saja" : "Tampilkan sebulan"}</Button></div>
          {days.filter((d) => (phoneAll ? d.startsWith(month) : phoneWeek.includes(d)) && filteredScheduled.some((c) => c.publish_at && localDate(c.publish_at) === d)).map((d) => <div key={d} className="s3-nested p-3"><strong className="text-[13px]">{formatDate(d, { weekday: "long", day: "numeric", month: "short" })}</strong><div className="mt-2 space-y-1">{filteredScheduled.filter((c) => c.publish_at && localDate(c.publish_at) === d).map(item)}</div></div>)}
          {!days.some((d) => (phoneAll ? d.startsWith(month) : phoneWeek.includes(d)) && filteredScheduled.some((c) => c.publish_at && localDate(c.publish_at) === d)) && <p className="text-[12px] text-[var(--s3-muted)]">Belum ada konten terjadwal {phoneAll ? "bulan ini" : "minggu ini"} untuk filter ini.</p>}
        </div>
        <div className="hidden overflow-x-auto md:block" onDragOver={e=>{if(!dragRef.current)return;const r=e.currentTarget.getBoundingClientRect();if(e.clientX>r.right-32)e.currentTarget.scrollLeft+=20;else if(e.clientX<r.left+32)e.currentTarget.scrollLeft-=20;if(e.clientY>window.innerHeight-45)window.scrollBy(0,18);else if(e.clientY<45)window.scrollBy(0,-18);}}><div onPointerDown={startSelection} onPointerMove={updateSelection} onPointerUp={e=>finishSelection(e)} onPointerCancel={e=>finishSelection(e,true)} onLostPointerCapture={e=>finishSelection(e,true)} role="grid" aria-label="Kalender bulan" className={"relative grid min-w-[760px] grid-cols-7 gap-px overflow-hidden rounded-xl border border-[var(--s3-line)] bg-[var(--s3-line)] "+(selectionBox?"select-none":"")}>{DAYS.map((d) => <div key={d} role="columnheader" className="bg-[var(--s3-nested)] p-2 text-center text-[12px] font-semibold text-[var(--s3-muted)]">{d}</div>)}{days.map((d) => { const inMonth = d.startsWith(month); const isToday = d === today; const over = !!drag && (overDay === d || !!dropCounts[d]); const dayNum = Number(d.slice(8)); return <div key={d} role="gridcell" aria-current={isToday ? "date" : undefined}
  onDragOver={e=>dragOver(e,d)}
  onDrop={e=>dropOn(e,d)}
  className={`group/cell flex min-h-36 min-w-0 flex-col gap-1.5 p-1.5 ${over ? "bg-[var(--s3-soft)] ring-2 ring-inset ring-[var(--s3-action)]" : "bg-[var(--s3-card)]"}`}>
  <div className="flex items-center justify-between">{writable ? <button type="button" aria-label={`Tambah konten ${formatDate(d, { day: "numeric", month: "long" })}`} onClick={() => { cancelDraft.current = false; setDraftDay(d); setDraftTitle(""); }} className="grid size-6 place-items-center rounded-md text-[var(--s3-muted)] opacity-0 hover:bg-[var(--s3-soft)] hover:text-[var(--s3-text)] focus-visible:opacity-100 group-hover/cell:opacity-100"><Plus className="size-4" aria-hidden /></button> : <span />}
  <div className="flex items-center gap-1">{!!dropCounts[d]&&<span className="rounded bg-[var(--s3-soft)] px-1 text-[10px] font-semibold text-[var(--s3-action-text)]">+{dropCounts[d]}</span>}{writable?<button type="button" aria-label={"Pilih semua konten tanggal "+d} title="Pilih semua konten pada tanggal ini" className="s3-focus rounded-md hover:bg-[var(--s3-soft)]" onClick={()=>toggleDate(d)}><span className={`inline-grid h-6 min-w-6 place-items-center px-1 text-[12px] ${isToday ? "rounded-full bg-[var(--s3-action)] font-bold text-[var(--s3-on-action)]" : inMonth ? "font-semibold" : "text-[var(--s3-muted)] opacity-60"}`}>{dayNum === 1 ? `1 ${new Intl.DateTimeFormat("id-ID", { month: "short", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`))}` : dayNum}</span></button>:<span className={`inline-grid h-6 min-w-6 place-items-center px-1 text-[12px] ${isToday ? "rounded-full bg-[var(--s3-action)] font-bold text-[var(--s3-on-action)]" : inMonth ? "font-semibold" : "text-[var(--s3-muted)] opacity-60"}`}>{dayNum === 1 ? `1 ${new Intl.DateTimeFormat("id-ID", { month: "short", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`))}` : dayNum}</span>}</div></div>
  <div className="flex min-w-0 flex-col gap-1.5">{gridScheduled.filter((c) => c.publish_at && localDate(c.publish_at) === d).map(item)}
  {draftDay === d && <textarea autoFocus rows={2} aria-label="Judul konten baru" placeholder="Ketik judul, Enter untuk simpan" value={draftTitle} disabled={creating}
    onChange={(e) => setDraftTitle(e.target.value.replace(/\n/g, " "))} onBlur={() => void quickAdd(d)}
    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void quickAdd(d); } if (e.key === "Escape") { cancelDraft.current = true; setDraftTitle(""); setDraftDay(null); } }}
    className="w-full resize-none rounded-lg border border-[var(--s3-action)] !bg-[var(--s3-nested)] p-2 text-[13px] font-semibold leading-snug !shadow-none !outline-none placeholder:font-normal placeholder:text-[var(--s3-muted)]" />}
  </div></div>; })}{selectionBox&&<div aria-hidden className="pointer-events-none absolute z-20 border border-[var(--s3-action)] bg-[var(--s3-action)]/15" style={selectionBox}/>}</div></div>
      </> : <div className="overflow-x-auto"><table className="s3-stack w-full min-w-[900px] text-left text-[12px]"><thead className="border-b border-[var(--s3-border)] text-[var(--s3-muted)]"><tr><th className="p-2"><button onClick={() => setSort("title")}>Judul ↕</button></th><th className="p-2"><button onClick={() => setSort("date")}>Publish ↕</button></th><th className="p-2">Format</th><th className="p-2">PIC</th><th className="p-2">Pillar</th><th className="p-2">Naskah</th><th className="p-2">Produksi</th><th className="p-2">Thumbnail</th><th className="p-2">Konten</th><th className="p-2">Link</th></tr></thead><tbody>{[...filtered].sort((a,b) => sort === "title" ? a.title.localeCompare(b.title) : (a.publish_at ?? "9").localeCompare(b.publish_at ?? "9")).map((c) => <tr key={c.id} className="border-b border-[var(--s3-border)]"><td className="p-2 font-semibold"><Link href={link(c)} scroll={false}>{c.title}</Link></td><td className="p-2">{c.publish_at ? `${localDate(c.publish_at)} ${localTime(c.publish_at)}` : "Belum"}</td><td className="p-2">{c.format ? FORMAT_LABEL[c.format] : "—"}</td><td className="p-2">{who(c.pic_id)}</td><td className="p-2">{c.pillar ?? "—"}</td><td className="p-2">{SCRIPT_LABEL[c.script_status]}</td><td className="p-2">{c.production_status ? PRODUCTION_LABEL[c.production_status] : "—"}</td><td className="p-2">{c.thumbnail_status ? THUMB_LABEL[c.thumbnail_status] : "—"}</td><td className="p-2">{c.content_status ? CONTENT_LABEL[c.content_status] : "—"}</td><td className="p-2">{c.post_url && isHttpUrl(c.post_url) ? <a href={c.post_url} target="_blank" rel="noreferrer" className="text-[var(--s3-action-text)]">Buka</a> : "—"}</td></tr>)}</tbody></table>{!filtered.length && <p className="p-6 text-center text-[13px] text-[var(--s3-muted)]">Belum ada konten untuk filter ini.</p>}</div>}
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
