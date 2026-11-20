"use client";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import clsx from "clsx";
import { ChevronLeft, ChevronRight, Plus, CalendarDays, Table2, X, Sparkles, Link2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Profile } from "@/lib/types";
import {
  CONTENT_LABEL, FORMAT_LABEL, PLATFORM_LABEL, PRODUCTION_LABEL, SCRIPT_LABEL, TEMPLATES, THUMB_LABEL, stage,
  type ContentItem, type Person, type Platform,
} from "@/lib/content";
import { Avatar } from "@/components/avatar";
import { addDays, formatDate } from "@/lib/date";

const PLATFORMS: Platform[] = ["instagram", "tiktok", "ig_story", "youtube"];
const DAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const wibDate = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
const wibTime = (iso: string) => new Date(iso).toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit" });

export function CalendarView({ me, platform, month, view, today, gridStart, gridEnd, items, unscheduled, members }: {
  me: Profile; platform: Platform; month: string; view: "kalender" | "tabel"; today: string;
  gridStart: string; gridEnd: string; items: ContentItem[]; unscheduled: ContentItem[]; members: Person[]; pillars: string[];
}) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [, start] = useTransition();
  const [picker, setPicker] = useState<string | null | false>(false); // tanggal untuk konten baru (null = tanpa tanggal)
  const [busy, setBusy] = useState(false);
  const who = (id: string | null) => members.find((m) => m.id === id);

  const nav = (q: { p?: Platform; m?: string; v?: string }) => {
    const s = new URLSearchParams({ p: q.p ?? platform, m: q.m ?? month, v: q.v ?? view });
    start(() => router.push(`/kalender?${s}`));
  };
  const shiftMonth = (delta: number) => {
    const d = new Date(`${month}-01T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() + delta);
    nav({ m: d.toISOString().slice(0, 7) });
  };
  const monthLabel = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-01T00:00:00Z`));

  async function create(templateKey: string) {
    const t = TEMPLATES.find((x) => x.key === templateKey)!;
    setBusy(true);
    const publish_at = picker ? `${picker}T10:00:00+07:00` : null;
    const { data, error } = await supabase.from("content_items")
      .insert({ platform: t.platform, format: t.format, template: t.key, content: t.blocks, publish_at, title: "Tanpa judul" })
      .select("id").single();
    setBusy(false);
    if (!error && data) router.push(`/kalender/${data.id}?baru=1`);
  }

  const days: string[] = [];
  for (let d = gridStart; d <= gridEnd; d = addDays(d, 1)) days.push(d);
  const byDay = (d: string) => items.filter((c) => c.publish_at && wibDate(c.publish_at) === d);
  const all = [...items, ...unscheduled];
  const counts = {
    published: items.filter((c) => c.content_status === "published").length,
    scheduled: items.filter((c) => c.content_status === "scheduled").length,
    total: items.filter((c) => c.publish_at && wibDate(c.publish_at).startsWith(month)).length,
  };

  const tabCls = (on: boolean) => clsx("inline-flex items-center gap-2 h-9 px-3 rounded-xl text-sm font-semibold cursor-pointer whitespace-nowrap",
    on ? "bg-sunken text-main" : "text-muted hover:text-main hover:bg-sunken/60");

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
        <div>
          <h1 className="text-[26px] font-extrabold tracking-tight">Kalender Konten</h1>
          <p className="text-sm text-muted mt-0.5">{counts.total} konten {monthLabel}: {counts.published} published, {counts.scheduled} terjadwal.</p>
        </div>
        <button className="btn-primary" onClick={() => setPicker(null)}><Plus className="size-4" />Konten baru</button>
      </div>

      {/* Tab platform */}
      <div className="flex items-center gap-1 overflow-x-auto mb-3 border-b border-line">
        {PLATFORMS.map((p) => (
          <button key={p} onClick={() => nav({ p })}
            className={clsx("h-10 px-3 -mb-px border-b-2 text-sm font-semibold whitespace-nowrap cursor-pointer",
              p === platform ? "border-kobalt text-kobalt" : "border-transparent text-muted hover:text-main")}>
            {PLATFORM_LABEL[p]}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2 mb-3">
        <div className="flex items-center gap-1">
          <button className={tabCls(view === "kalender")} onClick={() => nav({ v: "kalender" })}><CalendarDays className="size-4" />Kalender</button>
          <button className={tabCls(view === "tabel")} onClick={() => nav({ v: "tabel" })}><Table2 className="size-4" />Tabel</button>
        </div>
        <div className="ml-auto flex items-center gap-1">
          <button className="btn-ghost h-9 px-2" onClick={() => shiftMonth(-1)} aria-label="Bulan sebelumnya"><ChevronLeft className="size-4" /></button>
          <span className="text-sm font-bold min-w-36 text-center capitalize">{monthLabel}</span>
          <button className="btn-ghost h-9 px-2" onClick={() => shiftMonth(1)} aria-label="Bulan berikutnya"><ChevronRight className="size-4" /></button>
          <button className="btn-outline h-9 ml-1" onClick={() => nav({ m: today.slice(0, 7) })}>Bulan ini</button>
        </div>
      </div>

      {view === "kalender" ? (
        <>
        {/* HP: daftar agenda */}
        <ul className="md:hidden card divide-y divide-[var(--border)]">
          {days.filter((d) => d.startsWith(month) && byDay(d).length).map((d) => (
            <li key={d} className="px-4 py-3">
              <div className={clsx("text-xs font-bold mb-2", d === today ? "text-kobalt" : "text-muted")}>{formatDate(d, { weekday: "long", day: "numeric", month: "short" })}</div>
              <div className="space-y-1.5">
                {byDay(d).map((c) => {
                  const st = stage(c);
                  return (
                    <Link key={c.id} href={`/kalender/${c.id}`} className={clsx("flex items-center gap-2 rounded-lg px-2.5 py-2 text-[13px]", st.cls)}>
                      <span className="tabular-nums opacity-80">{wibTime(c.publish_at!)}</span>
                      <span className="font-semibold flex-1 truncate">{c.title}</span>
                      <span className="text-[11px] opacity-80">{st.label}</span>
                    </Link>
                  );
                })}
              </div>
            </li>
          ))}
          {!items.some((c) => c.publish_at && wibDate(c.publish_at).startsWith(month)) && <li className="px-4 py-8 text-sm text-muted text-center">Belum ada konten di bulan ini.</li>}
        </ul>
        <div className="hidden md:block card overflow-hidden">
          <div className="grid grid-cols-7 border-b border-line bg-sunken">
            {DAYS.map((d) => <div key={d} className="px-2 py-2 text-xs font-semibold text-muted">{d}</div>)}
          </div>
          <div className="grid grid-cols-7">
            {days.map((d, i) => {
              const list = byDay(d);
              const outside = !d.startsWith(month);
              return (
                <div key={d} className={clsx("group min-h-28 border-line p-1.5 flex flex-col gap-1", i % 7 !== 6 && "border-r", i < days.length - 7 && "border-b", outside && "bg-sunken/50")}>
                  <div className="flex items-center justify-between px-1">
                    <span className={clsx("text-xs tabular-nums", d === today ? "size-6 grid place-items-center rounded-full bg-kobalt text-white dark:text-black font-bold" : outside ? "text-muted/60" : "text-muted font-semibold")}>
                      {Number(d.slice(8))}
                    </span>
                    <button onClick={() => setPicker(d)} className="opacity-0 group-hover:opacity-100 btn-ghost h-6 px-1" aria-label={`Konten baru ${d}`}><Plus className="size-3.5" /></button>
                  </div>
                  {list.map((c) => {
                    const st = stage(c);
                    const pic = who(c.pic_id);
                    return (
                      <Link key={c.id} href={`/kalender/${c.id}`} title={`${c.title} (${st.label})`}
                        className={clsx("block rounded-md px-1.5 py-1 text-[11.5px] leading-tight hover:brightness-95", st.cls)}>
                        <div className="font-semibold line-clamp-2">{c.title}</div>
                        <div className="flex items-center gap-1 mt-0.5 opacity-80">
                          <span className="tabular-nums">{wibTime(c.publish_at!)}</span>
                          {pic && <span className="truncate">{pic.nickname}</span>}
                        </div>
                      </Link>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
        </>
      ) : (
        <ContentTable items={all} who={who} />
      )}

      {/* Legenda */}
      <div className="flex flex-wrap gap-x-4 gap-y-1.5 mt-3 text-xs text-muted">
        {[stage({ script_status: "draft", content_status: null, production_status: null }),
          stage({ script_status: "naskah_acc", content_status: null, production_status: null }),
          stage({ script_status: "naskah_acc", content_status: null, production_status: "editing" }),
          stage({ script_status: "naskah_acc", content_status: "scheduled", production_status: "drive" }),
          stage({ script_status: "naskah_acc", content_status: "published", production_status: "drive" }),
          stage({ script_status: "naskah_acc", content_status: "takedown", production_status: "drive" })].map((s) => (
          <span key={s.label} className="inline-flex items-center gap-1.5"><span className={clsx("h-3.5 w-5 rounded", s.cls)} />{s.label === "Editing" ? "Produksi" : s.label}</span>
        ))}
      </div>

      {view === "kalender" && unscheduled.length > 0 && (
        <section className="mt-8">
          <h2 className="text-[15px] font-bold mb-2">Belum dijadwalkan <span className="text-muted font-semibold">{unscheduled.length}</span></h2>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {unscheduled.map((c) => {
              const st = stage(c);
              return (
                <Link key={c.id} href={`/kalender/${c.id}`} className="card px-4 py-3 hover:border-kobalt/50">
                  <div className="font-semibold">{c.title}</div>
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    <span className={clsx("inline-flex h-6 px-2 items-center rounded-md text-xs font-semibold", st.cls)}>{st.label}</span>
                    {c.format && <span className="chip">{FORMAT_LABEL[c.format]}</span>}
                    {c.is_idea && <span className="chip"><Sparkles className="size-3" />Ide</span>}
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Pilih template */}
      {picker !== false && (
        <div className="fixed inset-0 z-50 grid place-items-center p-4">
          <div className="absolute inset-0 bg-black/40" onClick={() => setPicker(false)} />
          <div className="relative card w-full max-w-lg p-5">
            <div className="flex items-center justify-between mb-1">
              <h2 className="font-bold">Konten baru</h2>
              <button className="btn-ghost h-8 px-2" onClick={() => setPicker(false)} aria-label="Tutup"><X className="size-4" /></button>
            </div>
            <p className="text-sm text-muted mb-4">{picker ? `Jadwal ${formatDate(picker, { weekday: "long", day: "numeric", month: "long" })}, 10.00 WIB.` : "Tanpa tanggal, bisa dijadwalkan nanti."} Pilih template:</p>
            <div className="grid grid-cols-2 gap-2">
              {TEMPLATES.map((t) => (
                <button key={t.key} disabled={busy} onClick={() => create(t.key)}
                  className="text-left rounded-xl border border-line p-3 hover:border-kobalt hover:bg-kobalt-soft/40 cursor-pointer disabled:opacity-50">
                  <div className="font-semibold text-sm">{t.label}</div>
                  <div className="text-xs text-muted mt-0.5">{PLATFORM_LABEL[t.platform]}{t.format ? `, ${FORMAT_LABEL[t.format]}` : ""}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ContentTable({ items, who }: { items: ContentItem[]; who: (id: string | null) => Person | undefined }) {
  const sorted = [...items].sort((a, b) => (a.publish_at ?? "9").localeCompare(b.publish_at ?? "9"));
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm min-w-[980px]">
        <thead>
          <tr className="border-b border-line text-muted text-[13px] text-left">
            <th className="py-2 px-2 font-medium">Judul</th>
            <th className="py-2 px-2 font-medium w-32">Publish</th>
            <th className="py-2 px-2 font-medium w-28">Format</th>
            <th className="py-2 px-2 font-medium w-28">PIC</th>
            <th className="py-2 px-2 font-medium w-28">Pillar</th>
            <th className="py-2 px-2 font-medium w-28">Naskah</th>
            <th className="py-2 px-2 font-medium w-24">Produksi</th>
            <th className="py-2 px-2 font-medium w-24">Thumbnail</th>
            <th className="py-2 px-2 font-medium w-28">Konten</th>
            <th className="py-2 px-2 font-medium w-12">Link</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((c) => {
            const pic = who(c.pic_id);
            return (
              <tr key={c.id} className="border-b border-line hover:bg-sunken/50">
                <td className="py-2 px-2 font-semibold">
                  <Link href={`/kalender/${c.id}`} className="hover:text-kobalt">{c.title}</Link>
                  {c.is_idea && <Sparkles className="inline size-3.5 ml-1.5 text-kobalt" />}
                </td>
                <td className="py-2 px-2 tabular-nums text-muted">{c.publish_at ? `${formatDate(wibDate(c.publish_at))}, ${wibTime(c.publish_at)}` : "Belum"}</td>
                <td className="py-2 px-2">{c.format ? FORMAT_LABEL[c.format] : ""}</td>
                <td className="py-2 px-2">{pic && <span className="inline-flex items-center gap-1.5"><Avatar name={pic.nickname} url={pic.avatar_url} size={20} />{pic.nickname}</span>}</td>
                <td className="py-2 px-2 text-muted">{c.pillar}</td>
                <td className="py-2 px-2"><span className={clsx("chip", c.script_status === "naskah_acc" && "!bg-kobalt-soft !text-kobalt !border-transparent", c.script_status === "revisi" && "!bg-kunyit-soft !text-[#8a5c00] dark:!text-kunyit !border-transparent")}>{SCRIPT_LABEL[c.script_status]}</span></td>
                <td className="py-2 px-2">{c.production_status && <span className="chip">{PRODUCTION_LABEL[c.production_status]}</span>}</td>
                <td className="py-2 px-2">{c.thumbnail_status && <span className={clsx("chip", c.thumbnail_status === "ready" && "!bg-hijau-soft !text-hijau !border-transparent")}>{THUMB_LABEL[c.thumbnail_status]}</span>}</td>
                <td className="py-2 px-2">{c.content_status && <span className={clsx("inline-flex h-5 px-1.5 items-center rounded-md text-[11px] font-semibold", stage(c).cls)}>{CONTENT_LABEL[c.content_status]}</span>}</td>
                <td className="py-2 px-2">{c.post_url && <a href={c.post_url} target="_blank" rel="noreferrer" className="text-kobalt" aria-label="Buka postingan"><Link2 className="size-4" /></a>}</td>
              </tr>
            );
          })}
          {sorted.length === 0 && <tr><td colSpan={10} className="py-8 text-center text-muted">Belum ada konten di bulan ini.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
