import Link from "next/link";
import clsx from "clsx";
import { Check, Circle, Plus, Send, Sparkles } from "lucide-react";
import { getMe } from "@/lib/auth";
import { visibleMembers } from "@/lib/members";
import { formatDate, formatLongDate, formatTime } from "@/lib/date";
import { loadDashboard, disciplineTone, disciplineLabel, type MemberStat, type Activity } from "@/lib/dashboard";
import type { KpiIndicator, Profile, Todo } from "@/lib/types";
import { Avatar, Pill, TeamPill } from "@/components/avatar";
import { Ring, Sparkline, TrendChart, DisciplineGrid } from "@/components/charts";
import { DayStrip } from "@/components/day-strip";
import { PageHeader } from "@/components/page-header";
import { cekError } from "@/lib/query-error";
import { TeamTable } from "./team-table";

export const metadata = { title: "Dashboard" };

function greet() {
  const h = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jakarta", hour: "numeric", hour12: false }).format(new Date()));
  return h < 11 ? "Selamat pagi" : h < 15 ? "Selamat siang" : h < 18 ? "Selamat sore" : "Selamat malam";
}

function Panel({ title, action, children, className }: { title: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={clsx("card p-5 min-w-0", className)}>
      <div className="flex items-center justify-between gap-3 mb-4">
        <h2 className="text-[15px] font-bold tracking-tight">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function Tile({ label, value, sub, children }: { label: string; value: React.ReactNode; sub?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="card p-4 flex items-end justify-between gap-3 min-w-0">
      <div className="min-w-0">
        <div className="text-[13px] text-muted font-medium">{label}</div>
        <div className="text-[26px] sm:text-[28px] leading-none font-extrabold tracking-tight mt-2 tabular-nums">{value}</div>
        {sub && <div className="text-xs text-muted mt-2">{sub}</div>}
      </div>
      {children && <div className="hidden sm:block shrink-0">{children}</div>}
    </div>
  );
}

function PeriodBadge({ start, end, elapsed, total }: { start: string; end: string; elapsed: number; total: number }) {
  return (
    <div className="card px-4 py-2.5 min-w-56">
      <div className="flex items-baseline justify-between gap-4 text-xs">
        <span className="font-semibold">Periode {formatDate(start)} – {formatDate(end)}</span>
        <span className="text-muted tabular-nums">hari {elapsed}/{total}</span>
      </div>
      <div className="mt-2 h-1.5 rounded-full bg-sunken overflow-hidden">
        <div className="h-full rounded-full bg-kobalt" style={{ width: `${total ? (elapsed / total) * 100 : 0}%` }} />
      </div>
    </div>
  );
}

function ActivityFeed({ items, names }: { items: Activity[]; names: Map<string, { nickname: string; avatar: string | null }> }) {
  if (!items.length) return <p className="text-sm text-muted py-6 text-center">Belum ada aktivitas. To-do yang dicentang dan laporan yang dikirim akan muncul di sini.</p>;
  return (
    <ol className="space-y-3.5">
      {items.map((a, i) => {
        const who = names.get(a.user_id);
        return (
          <li key={i} className="flex gap-3">
            <div className="relative">
              <Avatar name={who?.nickname ?? "?"} url={who?.avatar ?? null} size={28} />
              <span className={clsx("absolute -bottom-0.5 -right-0.5 size-3.5 rounded-full grid place-items-center ring-2 ring-[var(--surface)]",
                a.kind === "laporan" ? "bg-hijau" : a.kind === "acc" ? (a.meta === "disetujui" ? "bg-kobalt" : "bg-merah") : "bg-kobalt")}>
                {a.kind === "laporan" ? <Send className="size-2 text-white dark:text-black" strokeWidth={3} /> : <Check className="size-2 text-white dark:text-black" strokeWidth={4} />}
              </span>
            </div>
            <div className="min-w-0 flex-1 text-[13px] leading-snug">
              <span className="font-bold">{who?.nickname ?? "Seseorang"}</span>{" "}
              <span className="text-muted">{a.kind === "laporan" ? "mengirim laporan" : a.kind === "project" ? "menuntaskan project" : a.kind === "acc" ? (a.meta === "disetujui" ? "mendapat ACC untuk" : "ditolak untuk") : "menyelesaikan"}</span>{" "}
              {a.kind !== "laporan" && <span className="font-medium">{a.title}</span>}
              <div className="text-[11px] text-muted mt-0.5">
                {formatDate(new Date(a.at).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" }), { weekday: "short", day: "numeric", month: "short" })}, {formatTime(a.at)}
                {a.kind === "laporan" && <>, {a.meta}</>}
                {a.kind === "todo" && a.meta && <>, {a.meta}</>}
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export default async function DashboardPage() {
  const { supabase, profile, teams } = await getMe();
  if (profile.role === "member") return <MyDashboard supabase={supabase} profile={profile} teams={teams} />;

  // ---------- Dashboard Tim (leader & Bayu) ----------
  const members = await visibleMembers(supabase);
  const d = await loadDashboard(supabase, members, teams);
  const { stats, today } = d;
  const sent = stats.filter((s) => s.todayReport);
  const doneToday = stats.reduce((s, x) => s + x.todayDone, 0);
  const totalToday = stats.reduce((s, x) => s + x.todayTotal, 0);
  const donePeriod = stats.reduce((s, x) => s + x.periodDone, 0);
  const teamDiscipline = stats.length ? Math.round(stats.reduce((s, x) => s + x.discipline, 0) / stats.length) : 0;
  const ideas = stats.reduce((s, x) => s + x.ideas, 0);
  const names = new Map(stats.map((s) => [s.id, { nickname: s.nickname, avatar: s.avatar }]));
  const teamSpark = d.elapsed.slice(-10).map((day) => d.trend.find((t) => t.day === day)?.done ?? 0);
  const isAdmin = profile.role === "super_admin";

  const teamSummaries = isAdmin
    ? teams.map((t) => {
        const s = stats.filter((x) => x.teamSlug === t.slug);
        return {
          team: t, count: s.length, sent: s.filter((x) => x.todayReport).length,
          done: s.reduce((a, x) => a + x.periodDone, 0),
          discipline: s.length ? Math.round(s.reduce((a, x) => a + x.discipline, 0) / s.length) : 0,
        };
      })
    : [];

  return (
    <div className="space-y-5">
      <PageHeader eyebrow={`${greet()}, ${profile.nickname}`}
        title={isAdmin ? "Dashboard Creative" : `Dashboard Tim ${teams.find((t) => t.id === profile.team_id)?.name ?? ""}`}
        subtitle={formatLongDate(today)}
        action={d.period && <PeriodBadge start={d.period.start_date} end={d.period.end_date} elapsed={d.elapsed.length} total={d.workdays.length} />} />

      {/* Hari ini: siapa sudah lapor + garis waktu ke 16.30 */}
      <section className="card p-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] items-center">
        <div className="flex items-center gap-5 min-w-0">
          <div className="relative">
            <Ring value={sent.length} total={stats.length} size={84} tone={sent.length === stats.length ? "hijau" : "kobalt"} />
            <div className="absolute inset-0 grid place-items-center text-lg font-extrabold tabular-nums">{sent.length}/{stats.length}</div>
          </div>
          <div className="min-w-0">
            <div className="text-[15px] font-bold">Laporan hari ini</div>
            <div className="text-sm text-muted mb-2.5">{sent.length === stats.length ? "Semua sudah lapor." : `${stats.length - sent.length} orang belum lapor.`}</div>
            <div className="flex flex-wrap gap-1.5">
              {stats.map((s) => (
                <span key={s.id} title={`${s.nickname}: ${s.todayReport ? `lapor ${formatTime(s.todayReport.submitted_at)}` : "belum lapor"}`}>
                  <Avatar name={s.nickname} url={s.avatar} size={28} dim={!s.todayReport} />
                  <span className="sr-only">{s.nickname}: {s.todayReport ? `lapor ${formatTime(s.todayReport.submitted_at)}` : "belum lapor"}</span>
                </span>
              ))}
            </div>
          </div>
        </div>
        <DayStrip done={sent.length === stats.length && stats.length > 0} />
      </section>

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        <Tile label="To-do selesai hari ini" value={<>{doneToday}<span className="text-muted text-lg font-bold">/{totalToday}</span></>}
          sub={totalToday ? `${Math.round((doneToday / totalToday) * 100)}% tuntas` : "Belum ada to-do"}>
          <Ring value={doneToday} total={totalToday} size={44} />
        </Tile>
        <Tile label="To-do selesai periode ini" value={donePeriod} sub="10 hari kerja terakhir">
          <Sparkline values={teamSpark} />
        </Tile>
        <Tile label="Disiplin laporan" value={`${teamDiscipline}%`} sub="rata-rata tepat waktu">
          <Pill tone={disciplineTone(teamDiscipline)}>{disciplineLabel(teamDiscipline)}</Pill>
        </Tile>
        <Tile label="Menunggu ACC" value={d.pending} sub={d.pending ? <Link href="/todo" className="text-kobalt font-semibold">Tinjau sekarang</Link> : `${ideas} ide baru periode ini`}>
          {d.pending ? <Pill tone="warn">Perlu dicek</Pill> : <Sparkles className="size-5 text-muted" />}
        </Tile>
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <Panel title="Ritme kerja periode ini" className="xl:col-span-2">
          <TrendChart points={d.trend} today={today} />
        </Panel>
        <Panel title="Aktivitas terbaru">
          <ActivityFeed items={d.activity} names={names} />
        </Panel>
      </div>

      {isAdmin && (
        <div className="grid gap-3 md:grid-cols-2">
          {teamSummaries.map((t) => (
            <div key={t.team.id} className="card p-4 flex items-center gap-4">
              <TeamPill slug={t.team.slug} name={t.team.name} />
              <div className="flex-1 grid grid-cols-3 gap-3 text-center">
                <div><div className="text-lg font-extrabold tabular-nums">{t.sent}/{t.count}</div><div className="text-[11px] text-muted">lapor hari ini</div></div>
                <div><div className="text-lg font-extrabold tabular-nums">{t.done}</div><div className="text-[11px] text-muted">to-do periode</div></div>
                <div><div className="text-lg font-extrabold tabular-nums">{t.discipline}%</div><div className="text-[11px] text-muted">disiplin</div></div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Panel title="Kinerja anggota" action={<span className="text-xs text-muted">Buka baris untuk membaca laporan</span>}>
        <TeamTable rows={stats} elapsed={d.elapsed.length} showTeam={isAdmin} />
      </Panel>

      <Panel title="Kalender laporan" action={<span className="text-xs text-muted">{d.workdays.length} hari kerja</span>}>
        <DisciplineGrid stats={stats} workdays={d.workdays} today={today} />
      </Panel>

      <p className="text-xs text-muted">Skor KPI, status Exceeding / On Track, dan konten published menyusul di dashboard ini pada tahap berikutnya.</p>
    </div>
  );
}

// ---------- Dashboard Saya (member) ----------
async function MyDashboard({ supabase, profile, teams }: {
  supabase: Awaited<ReturnType<typeof getMe>>["supabase"]; profile: Profile; teams: Awaited<ReturnType<typeof getMe>>["teams"];
}) {
  const carry = await supabase.rpc("carry_over_todos", { p_user: profile.id });
  cekError(carry.error, "pemindahan to-do kemarin");
  const d = await loadDashboard(supabase, [profile], teams);
  const me: MemberStat = d.stats[0];
  const [todosRes, kpiRes] = await Promise.all([
    supabase.from("todos").select("*").eq("user_id", profile.id).eq("date", d.today).order("done").order("sort_order").returns<Todo[]>(),
    d.period
      ? supabase.from("kpi_indicators").select("*").eq("user_id", profile.id).eq("period_id", d.period.id).order("weight", { ascending: false }).returns<KpiIndicator[]>()
      : Promise.resolve({ data: [] as KpiIndicator[], error: null }),
  ]);
  cekError(todosRes.error, "to-do hari ini");
  cekError(kpiRes.error, "target KPI");
  const todos = todosRes.data, kpi = kpiRes.data;
  const list = todos ?? [];
  const names = new Map([[profile.id, { nickname: profile.nickname, avatar: profile.avatar_url }]]);
  const report = me.todayReport;

  return (
    <div className="space-y-5">
      <PageHeader eyebrow={formatLongDate(d.today)} title={`${greet()}, ${profile.nickname}`}
        action={d.period && <PeriodBadge start={d.period.start_date} end={d.period.end_date} elapsed={d.elapsed.length} total={d.workdays.length} />} />

      <section className="card p-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] items-center">
        <div className="flex flex-wrap items-center gap-4">
          <div className={clsx("size-14 rounded-2xl grid place-items-center shrink-0", report ? "bg-hijau-soft text-hijau" : "bg-kobalt-soft text-kobalt")}>
            {report ? <Check className="size-7" strokeWidth={2.5} /> : <Send className="size-6" />}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[15px] font-bold">{report ? `Laporan terkirim ${formatTime(report.submitted_at)}` : "Laporan hari ini belum dikirim"}</div>
            <div className="text-sm text-muted">{report ? (report.on_time ? "Tepat waktu. Terima kasih!" : "Terkirim setelah 16.30.") : `${me.todayDone} dari ${me.todayTotal} to-do selesai. Kirim sebelum 16.30.`}</div>
          </div>
          {!report && <Link href="/laporan" className="btn-primary shrink-0"><Send className="size-4" />Kirim</Link>}
        </div>
        <DayStrip done={Boolean(report)} />
      </section>

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        <Tile label="To-do hari ini" value={<>{me.todayDone}<span className="text-muted text-lg font-bold">/{me.todayTotal}</span></>}
          sub={me.todayTotal ? `${Math.round((me.todayDone / me.todayTotal) * 100)}% tuntas` : "Belum ada to-do"}>
          <Ring value={me.todayDone} total={me.todayTotal} size={44} />
        </Tile>
        <Tile label="To-do selesai periode ini" value={me.periodDone} sub="10 hari kerja terakhir"><Sparkline values={me.spark} /></Tile>
        <Tile label="Disiplin laporan" value={`${me.discipline}%`} sub={`${me.onTime} dari ${me.expected} hari tepat waktu`}>
          <Pill tone={disciplineTone(me.discipline)}>{disciplineLabel(me.discipline)}</Pill>
        </Tile>
        <Tile label="Output selesai" value={me.outputs} sub={`${me.approved} di-ACC, ${me.ideas} ide baru`}><Sparkles className="size-5 text-muted" /></Tile>
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <Panel title="To-do hari ini" action={<Link href="/todo" className="btn-outline h-8 text-[13px]"><Plus className="size-3.5" />Tambah</Link>}>
          {list.length === 0 ? (
            <p className="text-sm text-muted py-6 text-center">Belum ada to-do. Mulai hari dengan menulis 3 hal yang mau diselesaikan.</p>
          ) : (
            <ul className="space-y-2.5">
              {list.slice(0, 8).map((t) => (
                <li key={t.id} className="flex items-start gap-2.5 text-sm">
                  {t.done ? <span className="mt-0.5 size-[18px] rounded-md bg-hijau text-white dark:text-black grid place-items-center shrink-0"><Check className="size-3" strokeWidth={3} /></span>
                    : <Circle className="mt-0.5 size-[18px] text-muted shrink-0" aria-hidden />}
                  <span className={clsx("flex-1", t.done && "text-muted line-through")}>{t.title}</span>
                  {!t.done && t.progress > 0 && <span className="text-xs text-muted tabular-nums">{t.progress}%</span>}
                </li>
              ))}
              {list.length > 8 && <li className="text-xs text-muted pl-7">dan {list.length - 8} lainnya</li>}
            </ul>
          )}
        </Panel>
        <Panel title="Ritme kerja saya" className="xl:col-span-2">
          <TrendChart points={d.trend} today={d.today} />
        </Panel>
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <Panel title="Target KPI periode ini" className="xl:col-span-2" action={<Link href="/target-kpi" className="text-xs font-semibold text-kobalt">Lihat semua</Link>}>
          <ul className="divide-y divide-[var(--border)]">
            {(kpi ?? []).slice(0, 6).map((k) => (
              <li key={k.id} className="flex items-center gap-3 py-2.5 text-sm">
                <span className="flex-1 min-w-0 truncate">{k.name}</span>
                <span className="text-xs text-muted tabular-nums whitespace-nowrap">bobot {Number(k.weight)}</span>
                <span className="font-bold tabular-nums whitespace-nowrap w-20 text-right">{new Intl.NumberFormat("id-ID").format(Number(k.target))}{k.unit === "%" ? "%" : ""}</span>
              </li>
            ))}
            {!kpi?.length && <li className="text-sm text-muted py-4">Target belum diatur. Hubungi leader.</li>}
          </ul>
          <p className="text-xs text-muted mt-3">Realisasi dan skor tiap indikator dihitung otomatis di tahap berikutnya (segera hadir).</p>
        </Panel>
        <Panel title="Aktivitas saya">
          <ActivityFeed items={d.activity.slice(0, 6)} names={names} />
        </Panel>
      </div>

      <Panel title="Kalender laporan saya">
        <DisciplineGrid stats={[me]} workdays={d.workdays} today={d.today} />
      </Panel>
    </div>
  );
}
