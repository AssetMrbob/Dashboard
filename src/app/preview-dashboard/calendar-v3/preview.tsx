"use client";

import { useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { pesanError } from "@/lib/errors";
import { canOperateContent } from "@/lib/content-operational";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarDays, ChevronLeft, ChevronRight, Table2 } from "lucide-react";
import { AppShell } from "@/components/spv3/app-shell";
import { PageHeader, PreviewIndicator } from "@/components/spv3/page-header";
import { Pill, Section } from "@/components/spv3/kit";
import { Button } from "@/components/ui/button";
import { addDays, formatDate } from "@/lib/date";
import { TEMPLATES, CONTENT_LABEL, FORMAT_LABEL, PLATFORM_LABEL, PRODUCTION_LABEL, SCRIPT_LABEL, THUMB_LABEL, isHttpUrl, stage, type ContentItem, type Person, type Platform } from "@/lib/content";
import type { Role } from "@/lib/types";
import { useConfirm } from "@/components/spv3/confirm-dialog";

const PLATFORMS: Platform[] = ["instagram", "tiktok", "ig_story", "youtube"];
const DAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const localDate = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
const localTime = (iso: string) => new Date(iso).toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit" });
type Filter = "semua" | "draft" | "produksi" | "scheduled" | "published";

export function CalendarPreview({ role, teamSlug, theme, platform, month, today, gridStart, gridEnd, items, unscheduled, people, fixture = false, operational = false }: {
  role: Role; teamSlug?: string; theme: "light" | "dark"; platform: Platform; month: string; today: string;
  gridStart: string; gridEnd: string; items: ContentItem[]; unscheduled: ContentItem[]; people: Person[]; fixture?: boolean; operational?:boolean;
}) {
  const router = useRouter();
  const writable=canOperateContent(operational,fixture,teamSlug,role);
  const busy=useRef(false);
  const [confirm,confirmDialog]=useConfirm();
  const [creating,setCreating]=useState(false);
  const [notice,setNotice]=useState("");
  const suffix=(fixture?"mode=fixture":writable?"mode=operasional":"")+(theme==="dark"?`${fixture||writable?"&":""}tema=gelap`:"");
  async function createContent(){
    const template=TEMPLATES.find(t=>t.platform===platform);
    if(!writable||!template||busy.current)return;
    if(!(await confirm({title:"Buat konten baru tanpa jadwal?",message:"Konten kosong akan dibuat tanpa tanggal tayang.",confirmLabel:"Buat konten"})))return;
    busy.current=true;setCreating(true);setNotice("");
    try{
      const result=await createClient().from("content_items").insert({platform:template.platform,format:template.format,template:template.key,content:template.blocks,publish_at:null,title:"Tanpa judul"}).select("id").single();
      if(result.error||!result.data)throw result.error??new Error("Konten tidak dikembalikan.");
      router.push(`/preview-dashboard/scripts-v3/${result.data.id}?${suffix}`);
    }catch(err){setNotice("Pembuatan belum dapat dikonfirmasi. "+pesanError(err)+" Muat ulang sebelum mencoba lagi.");}
    finally{busy.current=false;setCreating(false);}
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
  const counts: { key: Filter; label: string; value: number }[] = [
    { key: "semua", label: "Total", value: all.length },
    { key: "draft", label: "Naskah", value: all.filter((c) => category(c) === "draft").length },
    { key: "produksi", label: "Produksi", value: all.filter((c) => category(c) === "produksi").length },
    { key: "scheduled", label: "Terjadwal", value: all.filter((c) => category(c) === "scheduled").length },
    { key: "published", label: "Published", value: all.filter((c) => category(c) === "published").length },
  ];
  const link = (c: ContentItem) => `/preview-dashboard/scripts-v3/${c.id}${suffix?"?"+suffix:""}`;
  const item = (c: ContentItem) => <Link key={c.id} href={link(c)} className="s3-focus block rounded-lg border border-[var(--s3-border)] bg-[var(--s3-card)] px-2 py-1.5 text-[12px] hover:border-[var(--s3-brand-border)]" title={c.title}>
    <span className="block truncate font-semibold">{c.title}</span><span className="flex items-center gap-1 text-[11px] text-[var(--s3-muted)]">{c.publish_at && localTime(c.publish_at)} <Pill tone={c.content_status === "published" ? "ok" : c.script_status === "revisi" ? "warn" : "brand"}>{stage(c).label}</Pill></span>
  </Link>;
  return <AppShell role={role} teamSlug={teamSlug} activeHref="/kalender" initialTheme={theme} dataFixture={fixture}>
    <PageHeader title="Content Calendar" indicator={<PreviewIndicator>{fixture ? "DATA CONTOH" : writable?"OPERASIONAL":"PRATINJAU · BACA SAJA"}</PreviewIndicator>} />
    {notice&&<p role="status" className="s3-nested p-3 text-xs">{notice}</p>}
    <div className="flex flex-wrap items-center gap-2">
      {PLATFORMS.map((p) => <Button key={p} variant={p === platform ? "primary" : "secondary"} size="sm" onClick={() => nav(month, p)}>{PLATFORM_LABEL[p]}</Button>)}
      <Link href={`/preview-dashboard/scripts-v3${suffix?"?"+suffix:""}`} className="ml-auto text-[13px] font-semibold text-[var(--s3-action-text)]">Buka Scripts →</Link>{writable&&<Button size="sm" disabled={creating} onClick={createContent}>{creating?"Membuat…":"Tambah konten"}</Button>}
    </div>
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">{counts.map((x) => <button key={x.key} type="button" aria-pressed={filter === x.key} onClick={() => setFilter(filter === x.key ? "semua" : x.key)} className={`s3-focus s3-surface min-h-24 p-4 text-left ${filter === x.key ? "ring-2 ring-[var(--s3-brand)]" : ""}`}><span className="block text-[12px] text-[var(--s3-muted)]">{x.label}</span><strong className="s3-tnum text-[26px]">{x.value}</strong></button>)}</div>
    <section className="s3-surface p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Button size="sm" variant="secondary" onClick={() => shift(-1)} aria-label="Bulan sebelumnya"><ChevronLeft className="size-4" /></Button>
        <strong className="min-w-36 text-center text-[14px] capitalize">{monthLabel}</strong>
        <Button size="sm" variant="secondary" onClick={() => shift(1)} aria-label="Bulan berikutnya"><ChevronRight className="size-4" /></Button>
        <Button size="sm" variant="ghost" onClick={() => nav(today.slice(0, 7))}>Bulan ini</Button>
        <div className="ml-auto flex gap-1"><Button size="sm" variant={view === "kalender" ? "primary" : "secondary"} onClick={() => setView("kalender")}><CalendarDays className="size-4" /> Kalender</Button><Button size="sm" variant={view === "tabel" ? "primary" : "secondary"} onClick={() => setView("tabel")}><Table2 className="size-4" /> Tabel</Button></div>
      </div>
      {view === "kalender" ? <>
        <div className="space-y-3 md:hidden">
          <div role="grid" aria-label="Kalender bulan" className="grid grid-cols-7 overflow-hidden rounded-xl border border-[var(--s3-line)]">{DAYS.map((d) => <div key={d} className="border-b border-[var(--s3-border)] p-1 text-center text-[11px] font-semibold text-[var(--s3-muted)]">{d}</div>)}{days.map((d) => { const n = filteredScheduled.filter((c) => c.publish_at && localDate(c.publish_at) === d).length; return <div key={d} className={`flex min-h-12 flex-col items-center gap-0.5 border-b border-r border-[var(--s3-line)] p-1 ${d.startsWith(month) ? "" : "bg-[var(--s3-nested)] opacity-60"}`}><span className={`inline-grid size-6 place-items-center text-[12px] ${d === today ? "rounded-full bg-[var(--s3-action)] font-bold text-[var(--s3-on-action)]" : ""}`}>{Number(d.slice(8))}</span>{n > 0 && <span className="rounded-full bg-[var(--s3-soft)] px-1.5 text-[10px] font-bold text-[var(--s3-action-text)]">{n}</span>}</div>; })}</div>
          {days.filter((d) => d.startsWith(month) && filteredScheduled.some((c) => c.publish_at && localDate(c.publish_at) === d)).map((d) => <div key={d} className="s3-nested p-3"><strong className="text-[13px]">{formatDate(d, { weekday: "long", day: "numeric", month: "short" })}</strong><div className="mt-2 space-y-1">{filteredScheduled.filter((c) => c.publish_at && localDate(c.publish_at) === d).map(item)}</div></div>)}
          {filteredScheduled.length === 0 && <p className="text-[12px] text-[var(--s3-muted)]">Belum ada konten terjadwal untuk filter ini.</p>}
        </div>
        <div className="hidden overflow-x-auto md:block"><div role="grid" aria-label="Kalender bulan" className="grid min-w-[700px] grid-cols-7 gap-px overflow-hidden rounded-xl border border-[var(--s3-line)] bg-[var(--s3-line)]">{DAYS.map((d, i) => <div key={d} role="columnheader" className={`bg-[var(--s3-nested)] p-2 text-center text-[12px] font-semibold ${i >= 5 ? "text-[var(--s3-action-text)]" : "text-[var(--s3-muted)]"}`}>{d}</div>)}{days.map((d, i) => { const inMonth = d.startsWith(month); const isToday = d === today; const weekend = i % 7 >= 5; return <div key={d} role="gridcell" aria-current={isToday ? "date" : undefined} className={`flex min-h-32 flex-col gap-1 p-1.5 ${isToday ? "bg-[var(--s3-soft)] ring-2 ring-inset ring-[var(--s3-action)]" : !inMonth ? "bg-[var(--s3-nested)]" : weekend ? "bg-[color-mix(in_srgb,var(--s3-action)_6%,var(--s3-card))]" : "bg-[var(--s3-card)]"}`}><span className={`inline-grid size-6 place-items-center self-start text-[12px] ${isToday ? "rounded-full bg-[var(--s3-action)] font-bold text-[var(--s3-on-action)]" : inMonth ? "font-semibold" : "text-[var(--s3-muted)] opacity-60"}`}>{Number(d.slice(8))}</span><div className={`flex flex-col gap-1 ${inMonth ? "" : "opacity-60"}`}>{gridScheduled.filter((c) => c.publish_at && localDate(c.publish_at) === d).map(item)}</div></div>; })}</div></div>
      </> : <div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left text-[12px]"><thead className="border-b border-[var(--s3-border)] text-[var(--s3-muted)]"><tr><th className="p-2"><button onClick={() => setSort("title")}>Judul ↕</button></th><th className="p-2"><button onClick={() => setSort("date")}>Publish ↕</button></th><th className="p-2">Format</th><th className="p-2">PIC</th><th className="p-2">Pillar</th><th className="p-2">Naskah</th><th className="p-2">Produksi</th><th className="p-2">Thumbnail</th><th className="p-2">Konten</th><th className="p-2">Link</th></tr></thead><tbody>{[...filtered].sort((a,b) => sort === "title" ? a.title.localeCompare(b.title) : (a.publish_at ?? "9").localeCompare(b.publish_at ?? "9")).map((c) => <tr key={c.id} className="border-b border-[var(--s3-border)]"><td className="p-2 font-semibold"><Link href={link(c)}>{c.title}</Link></td><td className="p-2">{c.publish_at ? `${localDate(c.publish_at)} ${localTime(c.publish_at)}` : "Belum"}</td><td className="p-2">{c.format ? FORMAT_LABEL[c.format] : "—"}</td><td className="p-2">{who(c.pic_id)}</td><td className="p-2">{c.pillar ?? "—"}</td><td className="p-2">{SCRIPT_LABEL[c.script_status]}</td><td className="p-2">{c.production_status ? PRODUCTION_LABEL[c.production_status] : "—"}</td><td className="p-2">{c.thumbnail_status ? THUMB_LABEL[c.thumbnail_status] : "—"}</td><td className="p-2">{c.content_status ? CONTENT_LABEL[c.content_status] : "—"}</td><td className="p-2">{c.post_url && isHttpUrl(c.post_url) ? <a href={c.post_url} target="_blank" rel="noreferrer" className="text-[var(--s3-action-text)]">Buka</a> : "—"}</td></tr>)}</tbody></table>{!filtered.length && <p className="p-6 text-center text-[13px] text-[var(--s3-muted)]">Belum ada konten untuk filter ini.</p>}</div>}
    </section>
    <Section title={`Belum dijadwalkan · ${filteredUnscheduled.length}`}><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{filteredUnscheduled.map((c) => <Link key={c.id} href={link(c)} className="s3-surface p-4 hover:border-[var(--s3-brand-border)]"><strong className="block text-[13px]">{c.title}</strong><div className="mt-2 flex gap-2"><Pill tone={c.script_status === "revisi" ? "warn" : "brand"}>{stage(c).label}</Pill>{c.format && <Pill>{FORMAT_LABEL[c.format]}</Pill>}</div></Link>)}{!filteredUnscheduled.length && <p className="text-[13px] text-[var(--s3-muted)]">Tidak ada konten belum dijadwalkan untuk filter ini.</p>}</div></Section>
    {confirmDialog}
  </AppShell>;
}
