"use client";
/** Riwayat to-do periode di bawah tabel harian. Hanya baca; hak akses ditegakkan RLS (Staff: miliknya, Leader: timnya, SPV: semua). */
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Check, ChevronDown, ExternalLink, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { addDays, formatDate } from "@/lib/date";
import type { Period, Profile, Team } from "@/lib/types";
import {
  ALL, EMPTY_FILTER, HISTORY_FIELDS, NONE, countDone, filterHistory, groupByDate, historyPeriods, sortHistory, valueOptions,
  type HistoryFilter, type HistoryStatus, type HistoryTodo,
} from "@/lib/todo-history";
import { Avatar } from "@/components/avatar";
import { Pill } from "@/components/spv3/kit";
import { EmptyState, ErrorState, LoadingState } from "@/components/spv3/states";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const TODO_CHANGED_EVENT = "todo:berubah";
type Person = Pick<Profile, "id" | "nickname" | "avatar_url" | "team_id">;
type Loaded = { rows: HistoryTodo[]; people: Person[]; periods: Period[]; periodId: string };
const PAGE = 1000; // batas baris per permintaan Supabase
const STEP = 200;

async function loadHistory(me: Profile, today: string, want: string | null): Promise<Loaded> {
  const db = createClient();
  const own = me.role === "member";
  let first = db.from("todos").select("date").order("date").limit(1);
  if (own) first = first.eq("user_id", me.id);
  const [per, ppl, awal] = await Promise.all([
    db.from("periods").select("*").returns<Period[]>(),
    db.from("profiles").select("id,nickname,avatar_url,team_id").returns<Person[]>(),
    first.maybeSingle<{ date: string }>(),
  ]);
  const err = per.error ?? ppl.error ?? awal.error;
  if (err) throw err;
  const periods = historyPeriods(per.data ?? [], today, awal.data?.date ?? null);
  const periodId = want === ALL || periods.some((p) => p.id === want) ? want! : periods[0]?.id ?? ALL;
  const p = periods.find((x) => x.id === periodId);
  const end = p && p.end_date < today ? p.end_date : today;
  const rows: HistoryTodo[] = [];
  for (let from = 0; ; from += PAGE) {
    let q = db.from("todos").select(HISTORY_FIELDS).lte("date", end).order("date").order("id").range(from, from + PAGE - 1);
    if (p) q = q.gte("date", p.start_date);
    if (own) q = q.eq("user_id", me.id);
    const { data, error } = await q.returns<HistoryTodo[]>();
    if (error) throw error;
    rows.push(...(data ?? []));
    if ((data?.length ?? 0) < PAGE) break;
  }
  return { rows, people: ppl.data ?? [], periods, periodId };
}

const periodLabel = (p: Period) => `${formatDate(p.start_date)} – ${formatDate(p.end_date, { day: "numeric", month: "short", year: "numeric" })}`;

function FilterSelect({ label, value, onChange, children, className }: { label: string; value: string; onChange: (v: string) => void; children: React.ReactNode; className?: string }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label={label} className={cn("h-10 min-w-0 max-w-full [&>span]:truncate", value !== ALL && "border-[var(--s3-action)]", className)}><SelectValue /></SelectTrigger>
      <SelectContent className="overflow-y-auto">{children}</SelectContent>
    </Select>
  );
}

export function TodoHistory({ me, teams, today, linkMode, fixture }: { me: Profile; teams: Team[]; today: string; linkMode?: boolean; fixture?: Loaded }) {
  const team = me.role !== "member";
  const [data, setData] = useState<Loaded | null>(fixture ?? null);
  const [want, setWant] = useState<string | null>(fixture?.periodId ?? null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(!fixture);
  const [tick, setTick] = useState(0);
  const [f, setF] = useState<HistoryFilter>(EMPTY_FILTER);
  const [limit, setLimit] = useState(STEP);
  const [closed, setClosed] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    if (fixture) return;
    let alive = true;
    loadHistory(me, today, want)
      .then((d) => { if (alive) { setData(d); setFailed(false); } })
      .catch(() => { if (alive) setFailed(true); })
      .finally(() => { if (alive) setBusy(false); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- identitas user cukup dari id & role
  }, [me.id, me.role, today, want, tick, fixture]);

  const reload = useCallback(() => { setBusy(true); setTick((n) => n + 1); }, []);
  // To-do harian di atas berubah → riwayat menyusul setelah penyimpanan sempat selesai.
  useEffect(() => {
    if (fixture) return;
    let timer: ReturnType<typeof setTimeout>;
    const later = () => { clearTimeout(timer); timer = setTimeout(() => setTick((n) => n + 1), 1500); };
    window.addEventListener(TODO_CHANGED_EVENT, later);
    return () => { clearTimeout(timer); window.removeEventListener(TODO_CHANGED_EVENT, later); };
  }, [fixture]);

  const set = (c: Partial<HistoryFilter>) => { setF((p) => ({ ...p, ...c })); setLimit(STEP); };
  const pickPeriod = (v: string) => { setWant(v); setBusy(true); setLimit(STEP); setClosed(new Set()); };

  const view = useMemo(() => {
    if (!data) return null;
    const people = new Map(data.people.map((p) => [p.id, p]));
    const nameOf = (id: string) => people.get(id)?.nickname ?? "Tanpa nama";
    const beforeStatus = filterHistory(data.rows, f, ["status"]);
    const rows = sortHistory(filterHistory(beforeStatus, f), nameOf);
    const perMember = new Map<string, { total: number; done: number }>();
    for (const t of filterHistory(data.rows, f, ["member", "status"])) {
      const m = perMember.get(t.user_id) ?? { total: 0, done: 0 };
      m.total++; if (t.done) m.done++;
      perMember.set(t.user_id, m);
    }
    // Anggota terpilih tetap tampil walau hasil filternya nol, supaya bisa dilepas.
    if (f.member !== ALL && !perMember.has(f.member)) perMember.set(f.member, { total: 0, done: 0 });
    return {
      people, nameOf, rows, total: beforeStatus.length, done: countDone(beforeStatus),
      members: [...perMember].map(([id, c]) => ({ id, name: nameOf(id), ...c })).sort((a, b) => a.name.localeCompare(b.name, "id")),
      output: valueOptions(filterHistory(data.rows, f, ["output"]), "output_type"),
      category: valueOptions(filterHistory(data.rows, f, ["category"]), "category"),
      groups: groupByDate(rows),
    };
  }, [data, f]);

  const dirty = JSON.stringify(f) !== JSON.stringify(EMPTY_FILTER);
  const pct = view?.total ? Math.round((view.done / view.total) * 100) : 0;
  const period = data?.periods.find((p) => p.id === data.periodId);
  const href = (t: HistoryTodo) => {
    const q = new URLSearchParams({ ...(linkMode ? { mode: "operasional" } : {}), ...(t.user_id !== me.id ? { u: t.user_id } : {}), d: t.date, task: t.id });
    return `/preview-dashboard/todo-v3?${q}`;
  };

  // Batas tampil berlaku untuk baris; angka per hari tetap dihitung dari semua baris.
  const starts = new Map<string, number>();
  view?.groups.reduce((n, g) => { starts.set(g.date, n); return n + g.rows.length; }, 0);
  const shown = view?.groups.filter((g) => starts.get(g.date)! < limit) ?? [];
  const allClosed = shown.length > 0 && shown.every((g) => closed.has(g.date));

  const statusTabs: [HistoryStatus, string, number][] = view
    ? [["semua", "Semua", view.total], ["selesai", "Selesai", view.done], ["belum", "Belum", view.total - view.done]] : [];

  return (
    <section aria-labelledby="riwayat-todo" className="mt-10 border-t border-[var(--s3-border)] pt-6">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="min-w-0">
          <h2 id="riwayat-todo" className="text-[17px] font-bold text-[var(--s3-text)]">{team ? "Riwayat to-do tim" : "Riwayat to-do saya"}</h2>
          {view && <p className="mt-0.5 text-[13px] text-[var(--s3-muted)] s3-tnum" aria-live="polite">
            <strong className="text-[var(--s3-text)]">{view.done} dari {view.total}</strong> tugas selesai ({pct}%){period && period.end_date >= today ? " · sampai hari ini" : ""}
          </p>}
        </div>
        {data && (
          <FilterSelect label="Periode" value={data.periodId} onChange={pickPeriod} className="w-full border-[var(--s3-border)] sm:ml-auto sm:w-auto">
            {data.periods.map((p) => <SelectItem key={p.id} value={p.id}>{periodLabel(p)}</SelectItem>)}
            <SelectItem value={ALL}>Semua periode</SelectItem>
          </FilterSelect>
        )}
      </div>

      {failed && <div className="mt-4"><ErrorState title="Riwayat to-do gagal dimuat" onRetry={reload} /></div>}
      {!data && !failed && <div className="mt-4"><LoadingState rows={4} /></div>}

      {data && view && (
        <div className={cn("mt-4 space-y-3 transition-opacity", busy && "opacity-60")} aria-busy={busy}>
          {team && view.members.length > 0 && (
            <div role="group" aria-label="Filter anggota" className="flex flex-wrap gap-2">
              {view.members.map((m) => {
                const on = f.member === m.id;
                return (
                  <button key={m.id} type="button" aria-pressed={on} onClick={() => set({ member: on ? ALL : m.id })}
                    className={cn("s3-focus flex h-10 cursor-pointer items-center gap-2 rounded-full border pl-1.5 pr-3 text-[13px] font-semibold transition-colors",
                      on ? "border-[var(--s3-action)] bg-[var(--s3-soft)] text-[var(--s3-action-text)]" : "border-[var(--s3-border)] bg-[var(--s3-card)] text-[var(--s3-text)] hover:bg-[var(--s3-nested)]")}>
                    <Avatar name={m.name} url={view.people.get(m.id)?.avatar_url ?? null} size={26} />
                    {m.name}
                    <span className="s3-tnum font-medium text-[var(--s3-muted)]" aria-label={`${m.done} selesai dari ${m.total}`}>{m.done}/{m.total}</span>
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <div role="group" aria-label="Filter status" className="flex w-full gap-1 rounded-xl bg-[var(--s3-nested)] p-1 sm:w-auto">
              {statusTabs.map(([k, label, n]) => (
                <button key={k} type="button" aria-pressed={f.status === k} onClick={() => set({ status: k })}
                  className={cn("s3-focus h-8 flex-1 cursor-pointer whitespace-nowrap rounded-lg px-3 text-[13px] font-semibold transition-colors sm:flex-none",
                    f.status === k ? "bg-[var(--s3-card)] text-[var(--s3-action-text)] shadow-[var(--s3-shadow)]" : "text-[var(--s3-muted)] hover:text-[var(--s3-text)]")}>
                  {label} <span className="s3-tnum font-medium">{n}</span>
                </button>
              ))}
            </div>
            {me.role === "super_admin" && teams.length > 1 && (
              <FilterSelect label="Tim" value={f.team} onChange={(v) => set({ team: v, member: ALL })} className="flex-1 sm:flex-none">
                <SelectItem value={ALL}>Semua tim</SelectItem>
                {teams.map((x) => <SelectItem key={x.id} value={x.id}>{x.name}</SelectItem>)}
              </FilterSelect>
            )}
            {(["output", "category"] as const).map((k) => {
              const o = view[k];
              const nama = k === "output" ? "jenis output" : "kategori";
              return (
                <FilterSelect key={k} label={k === "output" ? "Jenis output" : "Kategori"} value={f[k]} onChange={(v) => set({ [k]: v })} className="flex-1 sm:max-w-[220px] sm:flex-none">
                  <SelectItem value={ALL}>Semua {nama}</SelectItem>
                  {o.options.map((x) => <SelectItem key={x.value} value={x.value}>{x.value} ({x.count})</SelectItem>)}
                  {f[k] !== ALL && f[k] !== NONE && !o.options.some((x) => x.value.toLowerCase() === f[k].toLowerCase()) && <SelectItem value={f[k]}>{f[k]} (0)</SelectItem>}
                  {(o.none > 0 || f[k] === NONE) && <SelectItem value={NONE}>Tanpa {nama} ({o.none})</SelectItem>}
                </FilterSelect>
              );
            })}
            <label className="s3-control flex h-10 min-w-0 flex-1 basis-full items-center gap-2 rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] px-3 focus-within:border-[var(--s3-action)] sm:max-w-[280px] sm:basis-[180px]">
              <Search className="size-4 shrink-0 text-[var(--s3-muted)]" aria-hidden />
              <input value={f.q} onChange={(e) => set({ q: e.target.value })} placeholder="Cari judul tugas" aria-label="Cari judul tugas di riwayat" className="min-w-0 flex-1 bg-transparent text-[13px] text-[var(--s3-text)] outline-none placeholder:text-[var(--s3-muted)]" />
            </label>
            {dirty && (
              <button type="button" onClick={() => { setF(EMPTY_FILTER); setLimit(STEP); }} className="s3-focus inline-flex h-10 cursor-pointer items-center gap-1 rounded-lg px-2 text-[13px] font-semibold text-[var(--s3-action-text)] hover:bg-[var(--s3-nested)]">
                <X className="size-4" aria-hidden />Hapus filter
              </button>
            )}
            {shown.length > 1 && (
              <button type="button" onClick={() => setClosed(allClosed ? new Set() : new Set(view.groups.map((g) => g.date)))} className="s3-focus ml-auto h-10 cursor-pointer rounded-lg px-2 text-[13px] font-semibold text-[var(--s3-muted)] hover:text-[var(--s3-text)]">
                {allClosed ? "Buka semua hari" : "Lipat semua hari"}
              </button>
            )}
          </div>

          {view.rows.length === 0 ? (
            <EmptyState title={dirty ? "Tidak ada tugas yang cocok" : "Belum ada to-do di periode ini"} body={dirty ? "Ubah atau hapus filter untuk melihat tugas lain." : undefined} />
          ) : (
            <div className="overflow-hidden rounded-[14px] border border-[var(--s3-border)] bg-[var(--s3-card)]">
              {shown.map((g) => {
                const open = !closed.has(g.date);
                const start = starts.get(g.date)!;
                return (
                  <div key={g.date} className="border-t border-[var(--s3-border)] first:border-t-0">
                    <button type="button" aria-expanded={open} onClick={() => setClosed((p) => { const n = new Set(p); if (!n.delete(g.date)) n.add(g.date); return n; })}
                      className="s3-focus flex min-h-11 w-full cursor-pointer items-center gap-2 bg-[var(--s3-nested)] px-3 text-left text-[13px]">
                      <ChevronDown className={cn("size-4 shrink-0 text-[var(--s3-muted)] transition-transform", !open && "-rotate-90")} aria-hidden />
                      <strong>{formatDate(g.date, { weekday: "long", day: "numeric", month: "short", year: "numeric" })}</strong>
                      {g.date === today ? <Pill tone="brand">Hari ini</Pill> : g.date === addDays(today, -1) ? <span className="text-[var(--s3-muted)]">Kemarin</span> : null}
                      <span className="ml-auto whitespace-nowrap text-[var(--s3-muted)] s3-tnum">{f.status === "semua" ? `${g.done} dari ${g.rows.length} selesai` : `${g.rows.length} tugas`}</span>
                    </button>
                    {open && (
                      <ol>
                        {g.rows.slice(0, limit - start).map((t, i) => (
                          <li key={t.id} className="grid grid-cols-[28px_20px_minmax(0,1fr)] items-start gap-x-2 border-t border-[var(--s3-border)] px-3 py-2.5 text-[13px] lg:grid-cols-[32px_20px_minmax(0,1fr)_120px_170px_170px_64px] lg:items-center lg:gap-x-3">
                            <span className="pt-0.5 text-right text-[12px] text-[var(--s3-muted)] s3-tnum lg:pt-0">{start + i + 1}</span>
                            <span role="img" aria-label={t.done ? "Selesai" : "Belum selesai"} className={cn("grid size-5 place-items-center rounded-md border", t.done ? "border-transparent bg-[var(--s3-action)] text-[var(--s3-on-action)]" : "border-[var(--s3-muted)]")}>
                              {t.done && <Check className="size-3.5" strokeWidth={3} aria-hidden />}
                            </span>
                            <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                              {fixture ? <span className="min-w-0 break-words font-medium">{t.title}</span>
                                : <Link prefetch={false} href={href(t)} className="s3-focus min-w-0 break-words rounded font-medium hover:underline">{t.title}</Link>}
                              {t.carried_from && t.carried_from !== t.date && <Pill>dari {formatDate(t.carried_from)}</Pill>}
                              {t.is_idea && <Pill tone="brand">Ide</Pill>}
                              {t.work_url && /^https?:\/\//i.test(t.work_url) && (
                                <a href={t.work_url} target="_blank" rel="noopener noreferrer" aria-label={`Buka link pekerjaan: ${t.title}`} className="s3-focus grid size-6 place-items-center rounded text-[var(--s3-action-text)] hover:bg-[var(--s3-nested)]"><ExternalLink className="size-3.5" aria-hidden /></a>
                              )}
                            </span>
                            <span className="col-start-3 mt-1 flex flex-wrap gap-x-2 text-[12px] text-[var(--s3-muted)] lg:col-start-auto lg:mt-0 lg:contents lg:text-[13px]">
                              <span className="font-semibold text-[var(--s3-text)] lg:truncate lg:font-medium">{view.nameOf(t.user_id)}</span>
                              <span className="lg:truncate" title={t.category ?? undefined}>{t.category?.trim() || <span className="hidden lg:inline">–</span>}</span>
                              <span className="lg:truncate" title={t.output_type ?? undefined}>{t.output_type?.trim() || <span className="hidden lg:inline">–</span>}</span>
                              <span className={cn("s3-tnum lg:text-right", !t.done && "font-semibold text-[var(--s3-warn)]")}>{t.done ? <span className="hidden lg:inline">100%</span> : `${t.progress}%`}</span>
                            </span>
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          {view.rows.length > limit && (
            <button type="button" onClick={() => setLimit((n) => n + STEP)} className="s3-focus h-11 w-full cursor-pointer rounded-xl border border-[var(--s3-border)] text-[13px] font-semibold text-[var(--s3-action-text)] hover:bg-[var(--s3-nested)]">
              Tampilkan {Math.min(STEP, view.rows.length - limit)} tugas berikutnya (sisa {view.rows.length - limit})
            </button>
          )}
        </div>
      )}
    </section>
  );
}
