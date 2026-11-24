import clsx from "clsx";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { DailyReport, Profile, Team } from "@/lib/types";
import { PageHeader } from "@/components/page-header";
import { Avatar } from "@/components/avatar";
import { DisciplineGrid, TrendChart } from "@/components/charts";
import { InsightList, KpiStrip } from "@/components/kpi-strip";
import { visibleMembers } from "@/lib/members";
import { cekError } from "@/lib/query-error";
import { disciplineLabel, disciplineTone, loadDashboard } from "@/lib/dashboard";
import { hasProblem, laporanInsights, pct, STATUS_WORD, toneByPct, type Tile, type Tone } from "@/lib/insight";
import { formatLongDate, formatTime, todayWib, addDays, isWeekend, nowWib, REPORT_DEADLINE_MIN } from "@/lib/date";

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="card p-4 sm:p-5 min-w-0">
      <h2 className="text-[15px] font-bold tracking-tight mb-4">{title}</h2>
      {children}
    </section>
  );
}

const TONE_TEXT: Record<Tone, string> = { good: "text-hijau", info: "text-kobalt", warn: "text-kunyit-text", bad: "text-merah" };

/**
 * Laporan Tim untuk Super admin (HANYA LIHAT): ringkasan angka, insight, tabel per anggota,
 * tren, lalu rekap harian 14 hari. Super admin tidak wajib lapor (fills_daily=false),
 * jadi tidak ada formulir kirim di sini dan ia tidak ikut hitungan disiplin tim.
 */
export async function RekapLaporanAdmin({ supabase, teams }: { supabase: SupabaseClient; teams: Team[] }) {
  const today = todayWib();
  const from = addDays(today, -13);
  const members = await visibleMembers(supabase);
  const [d, repRes] = await Promise.all([
    loadDashboard(supabase, members, teams),
    supabase.from("daily_reports").select("*").gte("date", from).lte("date", today)
      .order("date", { ascending: false }).order("submitted_at", { ascending: false }).returns<DailyReport[]>(),
  ]);
  cekError(repRes.error, "rekap laporan");
  const reports = (repRes.data ?? []).filter((r) => members.some((m) => m.id === r.user_id));
  const byId = new Map<string, Profile>(members.map((m) => [m.id, m]));

  const dates: string[] = [];
  for (let day = today; day >= from; day = addDays(day, -1)) if (!isWeekend(day)) dates.push(day);
  const pastDates = dates.filter((x) => x < today);

  // ---- angka ringkas ----
  const isWorkday = !isWeekend(today);
  const pastDone = nowWib().minutes >= REPORT_DEADLINE_MIN;
  const sentToday = new Set(reports.filter((r) => r.date === today).map((r) => r.user_id));
  const onTimePast = reports.filter((r) => r.on_time && pastDates.includes(r.date)).length;
  const onTimePct = pastDates.length && members.length ? pct(onTimePast, pastDates.length * members.length) : null;
  const doneAll = d.stats.reduce((s, x) => s + x.periodDone, 0);
  const totalAll = d.stats.reduce((s, x) => s + x.periodTotal, 0);
  const problemReports = reports.filter((r) => hasProblem(r.problems));

  const todayTone: Tone = !isWorkday ? "info" : sentToday.size === members.length ? "good" : pastDone ? "bad" : "info";
  const onTimeTone: Tone = onTimePct === null ? "info" : disciplineTone(onTimePct);
  const doneTone = totalAll ? toneByPct(pct(doneAll, totalAll)) : "info";
  const tiles: Tile[] = [
    {
      label: "Laporan hari ini", value: isWorkday ? `${sentToday.size}/${members.length}` : "-", pct: isWorkday ? pct(sentToday.size, members.length) : undefined,
      target: isWorkday ? "target: semua lapor ≤ 16.30" : undefined, sub: isWorkday ? undefined : "Akhir pekan, tidak ada kewajiban lapor",
      tone: todayTone, status: !isWorkday ? "Libur" : todayTone === "good" ? "Semua sudah lapor" : todayTone === "bad" ? "Ada yang terlambat" : "Menunggu laporan",
    },
    {
      label: "Tepat waktu, 14 hari", value: onTimePct === null ? "-" : `${onTimePct}%`, pct: onTimePct ?? undefined, target: "target: 100%",
      sub: pastDates.length ? `${onTimePast} dari ${pastDates.length * members.length} laporan` : "Belum ada hari kerja yang lewat",
      tone: onTimeTone, status: onTimePct === null ? "Belum ada data" : disciplineLabel(onTimePct),
    },
    {
      label: "To-do selesai, periode ini", value: totalAll ? `${pct(doneAll, totalAll)}%` : "-", pct: totalAll ? pct(doneAll, totalAll) : undefined,
      sub: totalAll ? `${doneAll} dari ${totalAll} to-do` : "Belum ada to-do",
      tone: doneTone, status: totalAll ? STATUS_WORD[doneTone] : "Belum ada data",
    },
    {
      label: "Problem dilaporkan, 14 hari", value: String(problemReports.length), sub: `dari ${reports.length} laporan`,
      tone: problemReports.length === 0 ? "good" : problemReports.length <= 3 ? "info" : "warn",
      status: problemReports.length === 0 ? "Tidak ada" : problemReports.length <= 3 ? "Sedikit" : "Perlu ditindaklanjuti",
    },
  ];

  // ---- insight ----
  const last5 = d.elapsed.slice(-5), prev5 = d.elapsed.slice(-10, -5);
  const doneOn = (days: string[]) => d.trend.filter((t) => days.includes(t.day)).reduce((s, t) => s + t.done, 0);
  const insights = laporanInsights({
    today, isWorkday, pastDone, trendNow: doneOn(last5), trendBefore: prev5.length === 5 ? doneOn(prev5) : 0,
    members: d.stats.map((s) => ({
      id: s.id, nickname: s.nickname, todayReported: sentToday.has(s.id), discipline: s.discipline,
      periodDone: s.periodDone, periodTotal: s.periodTotal,
      recent: pastDates.map((day) => reports.some((r) => r.user_id === s.id && r.date === day)),
      problemCount: problemReports.filter((r) => r.user_id === s.id).length,
    })),
  });

  return (
    <div className="space-y-5">
      <PageHeader title="Laporan Tim" subtitle="Ringkasan, insight, dan rekap 14 hari terakhir. Hanya lihat: Super admin tidak mengisi laporan." />

      <KpiStrip tiles={tiles} label="Ringkasan laporan tim" />
      <InsightList items={insights} title="Insight" />

      <Panel title="Per anggota">
        <div className="overflow-x-auto -mx-1 px-1">
          <table className="w-full text-sm min-w-[640px]">
            <thead>
              <tr className="border-b border-line text-muted text-[13px] text-left">
                <th scope="col" className="py-2 pr-3 font-medium">Anggota</th>
                <th scope="col" className="py-2 px-2 font-medium">Hari ini</th>
                <th scope="col" className="py-2 px-2 font-medium">Disiplin periode</th>
                <th scope="col" className="py-2 px-2 font-medium">To-do selesai</th>
                <th scope="col" className="py-2 px-2 font-medium text-right">Output ACC</th>
                <th scope="col" className="py-2 pl-2 font-medium text-right">Problem 14 hari</th>
              </tr>
            </thead>
            <tbody>
              {d.stats.map((s) => {
                const tone = disciplineTone(s.discipline);
                const tp = pct(s.periodDone, s.periodTotal);
                const prob = problemReports.filter((r) => r.user_id === s.id).length;
                const sent = sentToday.has(s.id);
                return (
                  <tr key={s.id} className="border-b border-line">
                    <th scope="row" className="py-2.5 pr-3 text-left font-normal">
                      <span className="inline-flex items-center gap-2">
                        <Avatar name={s.nickname} url={s.avatar} size={26} />
                        <span><span className="font-semibold block leading-tight">{s.nickname}</span><span className="text-xs text-muted">{s.job}</span></span>
                      </span>
                    </th>
                    <td className="py-2.5 px-2">
                      {!isWorkday ? <span className="text-muted">Libur</span>
                        : sent ? <span className="font-semibold text-hijau">Sudah lapor</span>
                        : <span className={clsx("font-semibold", pastDone ? "text-merah" : "text-muted")}>{pastDone ? "Belum, lewat 16.30" : "Belum"}</span>}
                    </td>
                    <td className="py-2.5 px-2 tabular-nums"><span className="font-semibold">{s.discipline}%</span> <span className={clsx("text-xs font-semibold", TONE_TEXT[tone])}>{disciplineLabel(s.discipline)}</span></td>
                    <td className="py-2.5 px-2 tabular-nums">{s.periodTotal ? <><span className="font-semibold">{tp}%</span> <span className="text-xs text-muted">{s.periodDone}/{s.periodTotal}</span></> : <span className="text-muted">Belum ada</span>}</td>
                    <td className="py-2.5 px-2 tabular-nums text-right">{s.approved}/{s.outputs}</td>
                    <td className={clsx("py-2.5 pl-2 tabular-nums text-right", prob >= 2 && "font-semibold text-kunyit-text")}>{prob}</td>
                  </tr>
                );
              })}
              {d.stats.length === 0 && <tr><td colSpan={6} className="py-6 text-center text-muted">Belum ada anggota yang wajib lapor.</td></tr>}
            </tbody>
          </table>
        </div>
      </Panel>

      {d.period && (
        <div className="grid gap-5 xl:grid-cols-2">
          <Panel title="Tren periode berjalan"><TrendChart points={d.trend} today={today} /></Panel>
          <Panel title="Kalender disiplin laporan"><DisciplineGrid stats={d.stats} workdays={d.workdays} today={today} /></Panel>
        </div>
      )}

      <h2 className="text-lg font-extrabold tracking-tight pt-2">Rekap harian</h2>
      <div className="space-y-4">
        {dates.map((date) => {
          const list = reports.filter((r) => r.date === date);
          const sudah = new Set(list.map((r) => r.user_id));
          const belum = members.filter((m) => !sudah.has(m.id));
          return (
            <section key={date} className="card p-4" aria-labelledby={`h-${date}`}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 id={`h-${date}`} className="text-sm font-bold">{formatLongDate(date)}{date === today && " (hari ini)"}</h3>
                <p className="text-sm text-muted">{list.length} dari {members.length} sudah lapor</p>
              </div>
              {list.length > 0 && (
                <ul className="mt-3 divide-y divide-line">
                  {list.map((r) => {
                    const p = byId.get(r.user_id);
                    const selesai = r.todo_summary.filter((t) => t.done).length;
                    return (
                      <li key={r.id} className="py-2.5">
                        <details>
                          <summary className="cursor-pointer flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                            <span className="font-semibold">{p?.nickname ?? "Anggota"}</span>
                            <span className={clsx("text-xs font-semibold", r.on_time ? "text-hijau" : "text-kunyit-text")}>
                              {r.on_time ? "Tepat waktu" : "Lewat 16.30"} · {formatTime(r.submitted_at)}
                            </span>
                            <span className="text-muted">{selesai} dari {r.todo_summary.length} to-do selesai</span>
                            {hasProblem(r.problems) && <span className="text-xs font-semibold text-kunyit-text">Ada problem</span>}
                          </summary>
                          <div className="mt-2 space-y-2 text-sm pl-1">
                            <p><span className="text-muted">Catatan: </span>{r.notes || "Tidak ada"}</p>
                            <p><span className="text-muted">Problem: </span>{r.problems || "Tidak ada"}</p>
                          </div>
                        </details>
                      </li>
                    );
                  })}
                </ul>
              )}
              {belum.length > 0 && (
                <p className="mt-3 text-sm text-muted">Belum lapor: {belum.map((m) => m.nickname).join(", ")}</p>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
