"use client";

import * as React from "react";
import Link from "next/link";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { KPI, KPI_REAL, REPORTS, TEAMS, TODAY, TODOS, type FxTodo } from "../fixtures";
import { OUTPUTS, STATS, TEAM_SUMMARY, dayLabel, disciplineLabel, hhmm, memberById, minutesLate, trend } from "../stats";
import { SmoothAreaChart, SimpleBarChart } from "../charts";
import { Meter, PercentMeter } from "../meter";
import { reportStatus } from "../cards";
import { ReportCalendar, CalendarLegend } from "../report-calendar";
import { EmptyState } from "../states";
import { Section, StatGrid, Pill, TwoCol, Stack, FixtureNote } from "../kit";
import { useDetail } from "../detail-context";
import { MemberLink, OutputTable, TodoTable } from "./overview-details";
import { useSpvData } from "../data-context";
import { useAppShellTheme } from "../app-shell";
import { createClient } from "@/lib/supabase/client";
import type { KpiIndicator, KpiRealisasi } from "@/lib/types";

const SOURCE: Record<string, string> = { otomatis: "Otomatis", semi_otomatis: "Semi otomatis", manual: "Manual", dikosongkan: "Dikosongkan" };

function KpiTable({ userIds }: { userIds: string[] }) {
  const spv = useSpvData();
  if (spv.isLive) return <LiveKpiTable userIds={userIds} />;
  const rows = KPI.filter((k) => userIds.includes(k.user_id));
  if (!rows.length) return <EmptyState title="Target KPI belum diatur" />;
  return (
    <Table>
      <TableHeader><TableRow>{userIds.length > 1 ? <TableHead>Anggota</TableHead> : null}<TableHead>Indikator</TableHead><TableHead>Bobot</TableHead><TableHead>Target</TableHead><TableHead>Sumber</TableHead><TableHead>Realisasi tercatat</TableHead></TableRow></TableHeader>
      <TableBody>{rows.map((k) => {
        const real = KPI_REAL.find((r) => r.indicator_id === k.id);
        return (
          <TableRow key={k.id}>
            {userIds.length > 1 ? <TableCell><MemberLink id={k.user_id} /></TableCell> : null}
            <TableCell className="font-medium">{k.name}</TableCell>
            <TableCell className="s3-tnum">{k.weight}</TableCell>
            <TableCell className="s3-tnum">{k.target.toLocaleString("id-ID")} {k.unit}</TableCell>
            <TableCell>{SOURCE[k.source]}</TableCell>
            <TableCell>{real ? <span className="s3-tnum">{real.nilai.toLocaleString("id-ID")} <Pill tone={real.status === "valid" ? "brand" : "warn"}>{real.status === "valid" ? "Valid" : "Diajukan"}</Pill></span> : <span className="text-[var(--s3-muted)]">Dihitung di Scorecard</span>}</TableCell>
          </TableRow>
        );
      })}</TableBody>
    </Table>
  );
}

function LiveKpiTable({ userIds }: { userIds: string[] }) {
  const spv = useSpvData();
  const { theme } = useAppShellTheme();
  const periodId = spv.period?.id;
  const idsKey = userIds.join(",");
  const [rows, setRows] = React.useState<KpiIndicator[]>([]);
  const [actual, setActual] = React.useState<KpiRealisasi[]>([]);
  const [error, setError] = React.useState(false);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    if (!periodId || !idsKey) { setRows([]); setActual([]); setLoading(false); return; }
    let active = true;
    setLoading(true);
    setError(false);
    const load = async () => {
      try {
        const db = createClient();
        const indicators = await db.from("kpi_indicators").select("*").eq("period_id", periodId).in("user_id", idsKey.split(",")).order("sort_order").returns<KpiIndicator[]>();
        if (indicators.error) throw indicators.error;
        const selected = indicators.data ?? [];
        const realisasi = selected.length
          ? await db.from("kpi_realisasi").select("*").in("indicator_id", selected.map(row => row.id)).returns<KpiRealisasi[]>()
          : { data: [] as KpiRealisasi[], error: null };
        if (realisasi.error) throw realisasi.error;
        if (active) { setRows(selected); setActual(realisasi.data ?? []); }
      } catch {
        if (active) setError(true);
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, [periodId, idsKey]);

  if (loading) return <p className="text-[13px] text-[var(--s3-muted)]">Memuat KPI aktual…</p>;
  if (error) return <EmptyState title="KPI belum dapat dimuat" />;
  if (!rows.length) return <EmptyState title="Target KPI belum diatur" />;
  return <div className="space-y-3">
    <div className="overflow-x-auto"><Table>
      <TableHeader><TableRow>{userIds.length > 1 && <TableHead>Anggota</TableHead>}<TableHead>Indikator</TableHead><TableHead>Bobot</TableHead><TableHead>Target</TableHead><TableHead>Sumber</TableHead><TableHead>Realisasi tercatat</TableHead></TableRow></TableHeader>
      <TableBody>{rows.map(row => {
        const result = actual.find(item => item.indicator_id === row.id && item.user_id === row.user_id);
        const member = spv.members.find(item => item.id === row.user_id);
        return <TableRow key={row.id}>
          {userIds.length > 1 && <TableCell>{member?.nickname ?? "Anggota"}</TableCell>}
          <TableCell className="font-medium">{row.name}</TableCell>
          <TableCell className="s3-tnum">{row.weight}</TableCell>
          <TableCell className="s3-tnum">{Number(row.target).toLocaleString("id-ID")} {row.unit}</TableCell>
          <TableCell>{SOURCE[row.source]}</TableCell>
          <TableCell>{result ? <span className="s3-tnum">{Number(result.nilai).toLocaleString("id-ID")} <Pill tone={result.status === "valid" ? "brand" : result.status === "ditolak" ? "bad" : "warn"}>{result.status}</Pill></span> : "—"}</TableCell>
        </TableRow>;
      })}</TableBody>
    </Table></div>
    {userIds.length === 1 && <Button asChild variant="link"><Link href={`/preview-dashboard/kpi-v3?u=${encodeURIComponent(userIds[0])}${periodId ? `&p=${encodeURIComponent(periodId)}` : ""}${theme === "dark" ? "&tema=gelap" : ""}`}>Buka KPI V3</Link></Button>}
  </div>;
}

/* ---------- Detail tim ---------- */
export function TeamDetail({ id }: { id: string }) {
  const { open } = useDetail();
  const spv = useSpvData();
  const teamSummaries = spv?.teamSummaries ?? TEAM_SUMMARY;
  const ts = teamSummaries.find((t) => t.team.id === id);
  if (!ts) return <EmptyState title="Tim tidak ditemukan" />;
  const ids = ts.stats.map((s) => s.profile.id);
  const tr = spv?.isLive
    ? spv.elapsed.map((day) => {
        const tsTodos = spv.rawTodos.filter((t) => t.date === day && ids.includes(t.user_id));
        const rsReports = spv.rawReports.filter((r) => r.date === day && ids.includes(r.user_id));
        return {
          day,
          done: tsTodos.filter((t) => t.done).length,
          total: tsTodos.length,
          reports: rsReports.length,
          onTime: rsReports.filter((r) => r.on_time).length,
          expected: ids.length,
        };
      })
    : trend(ids);
  return (
    <Tabs defaultValue="ringkasan">
      <TabsList><TabsTrigger value="ringkasan">Ringkasan</TabsTrigger><TabsTrigger value="anggota">Kontribusi anggota</TabsTrigger><TabsTrigger value="kalender">Kalender laporan</TabsTrigger><TabsTrigger value="kpi">Target KPI</TabsTrigger></TabsList>
      <TabsContent value="ringkasan">
        <Stack>
          <StatGrid items={[
            { label: "Disiplin laporan", value: `${ts.discipline}%`, sub: disciplineLabel(ts.discipline) },
            { label: "Lapor hari ini", value: `${ts.sent}/${ts.members}` },
            { label: "To-do hari ini", value: `${ts.todayDone}/${ts.todayTotal}` },
            { label: "To-do periode", value: ts.periodDone },
            { label: "Output / di-ACC", value: `${ts.outputs} / ${ts.approved}` },
            { label: "Ide baru", value: ts.ideas },
          ]} />
          <TwoCol>
            <Section title="To-do selesai per hari">
              <SmoothAreaChart ariaLabel={`To-do selesai tim ${ts.team.name} per hari`} data={tr} xKey="day" yKey="done" label="To-do selesai"
                xFormatter={(v) => dayLabel(String(v), { day: "numeric" })} tooltipLabel={(v) => dayLabel(String(v))} onPointClick={(row) => open({ kind: "day", date: String(row.day) })} />
            </Section>
            <Section title="Laporan tepat waktu per hari">
              <SmoothAreaChart ariaLabel={`Persen laporan tepat waktu tim ${ts.team.name}`} data={tr.map((d) => ({ day: d.day, pct: d.expected > 0 ? Math.round((d.onTime / d.expected) * 100) : 0 }))} xKey="day" yKey="pct" label="Tepat waktu" yMax={100}
                valueFormatter={(v) => `${v}%`} xFormatter={(v) => dayLabel(String(v), { day: "numeric" })} tooltipLabel={(v) => dayLabel(String(v))} />
            </Section>
          </TwoCol>
          <Section title="Perbandingan dengan tim lain">
            <div className="grid gap-3 md:grid-cols-2">
              {teamSummaries.map((o) => (
                <div key={o.team.id} className="s3-nested p-4">
                  <div className="flex justify-between text-[13px]"><strong>{o.team.name}</strong><span className="s3-tnum">{o.discipline}%</span></div>
                  <PercentMeter pct={o.discipline} label={`Disiplin ${o.team.name}`} detail="Rata-rata disiplin anggota tim" className="mt-2" />
                  <div className="mt-2 text-[12px] text-[var(--s3-muted)]">To-do periode {o.periodDone} · output di-ACC {o.approved}/{o.outputs}</div>
                </div>
              ))}
            </div>
          </Section>
        </Stack>
      </TabsContent>
      <TabsContent value="anggota">
        <Stack>
          <SimpleBarChart ariaLabel="To-do selesai per anggota" data={ts.stats.map((s) => ({ name: s.profile.nickname.replace("Anggota ", ""), done: s.periodDone, out: s.outputs, id: s.profile.id }))} xKey="name" height={240}
            bars={[{ key: "done", label: "To-do selesai", color: "var(--s3-brand)" }, { key: "out", label: "Output", color: "var(--s3-action)" }]}
            xFormatter={(v) => `Anggota ${v}`} tooltipLabel={(v) => `Anggota ${v}`} onBarClick={(row) => open({ kind: "member", id: String(row.id) })} />
          <Table>
            <TableHeader><TableRow><TableHead>Anggota</TableHead><TableHead>Jabatan</TableHead><TableHead>To-do hari ini</TableHead><TableHead>To-do periode</TableHead><TableHead>Output / ACC</TableHead><TableHead>Disiplin</TableHead><TableHead>Hari ini</TableHead></TableRow></TableHeader>
            <TableBody>{ts.stats.map((s) => (
              <TableRow key={s.profile.id}>
                <TableCell><MemberLink id={s.profile.id} /></TableCell>
                <TableCell>{s.profile.job_title}</TableCell>
                <TableCell className="s3-tnum">{s.todayDone}/{s.todayTotal}</TableCell>
                <TableCell className="s3-tnum">{s.periodDone}</TableCell>
                <TableCell className="s3-tnum">{s.outputs} / {s.approved}</TableCell>
                <TableCell className="s3-tnum">{s.discipline}%</TableCell>
                <TableCell><span className={reportStatus(s).cls}>{reportStatus(s).text}</span></TableCell>
              </TableRow>
            ))}</TableBody>
          </Table>
        </Stack>
      </TabsContent>
      <TabsContent value="kalender">
        <div className="mb-3"><CalendarLegend /></div>
        <ReportCalendar stats={ts.stats} onCell={(u, d) => open({ kind: "report", userId: u, date: d })} onDay={(d) => open({ kind: "day", date: d })} />
      </TabsContent>
      <TabsContent value="kpi"><KpiTable userIds={ids} /></TabsContent>
      <FixtureNote />
    </Tabs>
  );
}

/* ---------- Detail anggota ---------- */
export function MemberDetail({ id, tab }: { id: string; tab?: string }) {
  const { open } = useDetail();
  const spv = useSpvData();
  const statsList = spv?.stats ?? STATS;
  const s = statsList.find((x) => x.profile.id === id) ?? memberById(id);
  const rawTodos = spv?.rawTodos ?? TODOS;
  const rawReports = spv?.rawReports ?? REPORTS;
  const todayStr = spv?.today ?? TODAY;
  const mine = rawTodos.filter((t) => t.user_id === id && t.date <= todayStr);
  const reps = rawReports.filter((r) => r.user_id === id).slice().reverse();
  const tr = spv?.isLive
    ? spv.elapsed.map((day) => {
        const tsTodos = rawTodos.filter((t) => t.date === day && t.user_id === id);
        const rsReports = rawReports.filter((r) => r.date === day && r.user_id === id);
        return {
          day,
          done: tsTodos.filter((t) => t.done).length,
          total: tsTodos.length,
          reports: rsReports.length,
          onTime: rsReports.filter((r) => r.on_time).length,
          expected: 1,
        };
      })
    : trend([id]);
  const st = reportStatus(s);
  const problems = reps.filter((r) => r.problems);
  const myOutputs = rawTodos.filter((o) => o.user_id === id && o.output_type && o.done).slice().reverse();
  return (
    <Stack>
      <div className="flex flex-wrap items-center gap-4">
        <Avatar name={s.profile.nickname} src={s.profile.avatar_url} size={56} />
        <div className="min-w-0 flex-1">
          <div className="text-[18px] font-bold">{s.profile.nickname}</div>
          <div className="text-[13px] text-[var(--s3-muted)]">{s.profile.job_title} · Tim {s.teamName} · Anggota</div>
        </div>
        <span className={`text-[13px] font-semibold ${st.cls}`}>{st.text}{s.todayReport ? ` · ${hhmm(s.todayReport.submitted_at)}` : ""}</span>
      </div>
      <Tabs defaultValue={tab ?? "ringkasan"}>
        <TabsList>
          <TabsTrigger value="ringkasan">Ringkasan</TabsTrigger><TabsTrigger value="tugas">Tugas</TabsTrigger><TabsTrigger value="laporan">Laporan</TabsTrigger>
          <TabsTrigger value="kpi">KPI</TabsTrigger><TabsTrigger value="output">Output & QC</TabsTrigger>
        </TabsList>
        <TabsContent value="ringkasan">
          <Stack>
            <StatGrid items={[
              { label: "To-do hari ini", value: `${s.todayDone}/${s.todayTotal}` },
              { label: "To-do periode", value: s.periodDone, sub: `dari ${s.periodTotal}` },
              { label: "Disiplin laporan", value: `${s.discipline}%`, sub: `${s.onTime} tepat dari ${s.expected} hari`, tone: s.discipline < 60 ? "bad" as const : s.discipline < 80 ? "warn" as const : undefined },
              { label: "Output / di-ACC", value: `${s.outputs} / ${s.approved}` },
              { label: "Ide baru", value: s.ideas },
            ]} />
            <TwoCol>
              <Section title="To-do selesai per hari">
                <SmoothAreaChart ariaLabel={`To-do selesai ${s.profile.nickname} per hari`} data={tr} xKey="day" yKey="done" label="To-do selesai"
                  xFormatter={(v) => dayLabel(String(v), { day: "numeric" })} tooltipLabel={(v) => dayLabel(String(v))} onPointClick={(row) => open({ kind: "report", userId: id, date: String(row.day) })} />
              </Section>
              <Section title="Penyelesaian">
                <div className="flex flex-col gap-3 text-[13px]">
                  <div><div className="mb-1 flex justify-between"><span>To-do hari ini</span><strong className="s3-tnum">{s.todayDone}/{s.todayTotal}</strong></div><Meter value={s.todayDone} total={s.todayTotal} label="To-do hari ini" /></div>
                  <div><div className="mb-1 flex justify-between"><span>To-do periode</span><strong className="s3-tnum">{s.periodDone}/{s.periodTotal}</strong></div><Meter value={s.periodDone} total={s.periodTotal} label="To-do periode" /></div>
                  <div><div className="mb-1 flex justify-between"><span>Laporan tepat waktu</span><strong className="s3-tnum">{s.onTime}/{s.expected}</strong></div><Meter value={s.onTime} total={s.expected} label="Laporan tepat waktu" /></div>
                  <div><div className="mb-1 flex justify-between"><span>Output di-ACC</span><strong className="s3-tnum">{s.approved}/{s.outputs}</strong></div><Meter value={s.approved} total={s.outputs} label="Output di-ACC" /></div>
                </div>
              </Section>
            </TwoCol>
          </Stack>
        </TabsContent>
        <TabsContent value="tugas">
          <Stack>
            <Section title="To-do hari ini"><TodoTable rows={mine.filter((t) => t.date === todayStr) as unknown as FxTodo[]} /></Section>
            <Section title="Riwayat to-do periode"><TodoTable showDate rows={mine.filter((t) => t.date < todayStr).slice().reverse() as unknown as FxTodo[]} /></Section>
          </Stack>
        </TabsContent>
        <TabsContent value="laporan">
          <Stack>
            <Section title="Kalender laporan"><div className="mb-3"><CalendarLegend /></div><ReportCalendar stats={[s]} onCell={(u, d) => open({ kind: "report", userId: u, date: d })} onDay={(d) => open({ kind: "day", date: d })} /></Section>
            <Section title="Riwayat laporan">
              <Table>
                <TableHeader><TableRow><TableHead>Tanggal</TableHead><TableHead>Jam kirim</TableHead><TableHead>Status</TableHead><TableHead>To-do</TableHead><TableHead /></TableRow></TableHeader>
                <TableBody>{reps.map((r) => {
                  const todoSum = r.todo_summary && Array.isArray(r.todo_summary) ? r.todo_summary : [];
                  return (
                    <TableRow key={r.id}>
                      <TableCell>{dayLabel(r.date)}</TableCell><TableCell className="s3-tnum">{hhmm(r.submitted_at)}</TableCell>
                      <TableCell><Pill tone={r.on_time ? "brand" : "warn"}>{r.on_time ? "Tepat waktu" : `Terlambat ${minutesLate(r.submitted_at)} menit`}</Pill></TableCell>
                      <TableCell className="s3-tnum">{todoSum.filter((x) => x.done).length}/{todoSum.length}</TableCell>
                      <TableCell><Button size="sm" variant="ghost" onClick={() => open({ kind: "report", userId: id, date: r.date })}>Buka</Button></TableCell>
                    </TableRow>
                  );
                })}</TableBody>
              </Table>
            </Section>
            <Section title="Kendala dari laporan">
              {problems.length ? (
                <ul className="m-0 flex list-none flex-col gap-2 p-0">{problems.map((r) => (
                  <li key={r.id} className="s3-nested flex flex-wrap justify-between gap-2 px-4 py-3 text-[13px]"><span>{r.problems}</span><span className="text-[var(--s3-muted)]">{dayLabel(r.date)}</span></li>
                ))}</ul>
              ) : <EmptyState title="Tidak ada kendala yang dilaporkan" />}
            </Section>
          </Stack>
        </TabsContent>
        <TabsContent value="kpi"><KpiTable userIds={[id]} /><p className="mt-3 text-[12px] text-[var(--s3-muted)]">Skor KPI resmi tetap dihitung di halaman Scorecard. Angka di sini hanya target dan realisasi yang tercatat.</p></TabsContent>
        <TabsContent value="output"><OutputTable rows={myOutputs as unknown as FxTodo[]} /></TabsContent>
      </Tabs>
      <FixtureNote />
    </Stack>
  );
}

export const teamName = (id: string) => TEAMS.find((t) => t.id === id)?.name ?? "";
export { STATS };
