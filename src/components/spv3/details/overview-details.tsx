"use client";

import * as React from "react";
import { Check, ChevronDown, Circle, X } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { MEMBERS, REPORTS, TEAMS, TODAY, TODOS, type FxTodo } from "../fixtures";
import { ALL, IDEAS, PENDING, STATS, TEAM_SUMMARY, dayLabel, hhmm, minutesLate, trend } from "../stats";
import { OUTPUT_SEGMENTS, outputSlices } from "../output-slices";
import { pendingWaitHours } from "../insights";
import { SmoothAreaChart, SimpleBarChart, DonutChart } from "../charts";
import { CircularProgress } from "../circular-progress";
import { Meter } from "../meter";
import { OptionSelect, MemberPicker } from "../filters";
import { EmptyState } from "../states";
import { Section, StatGrid, Pill, TwoCol, Stack, FixtureNote } from "../kit";
import { useDetail } from "../detail-context";

const nick = (id: string) => MEMBERS.find((m) => m.id === id)?.nickname ?? "?";
const teamOf = (id: string) => TEAMS.find((t) => t.id === MEMBERS.find((m) => m.id === id)?.team_id)?.name ?? "-";
const short = (d: string) => dayLabel(d, { day: "numeric", month: "short" });

import { useSpvData } from "../data-context";

export function MemberLink({ id }: { id: string }) {
  const { open } = useDetail();
  const spv = useSpvData();
  const m = spv?.members.find((x) => x.id === id);
  const name = m?.nickname ?? "?";
  return (
    <button type="button" onClick={() => open({ kind: "member", id })} className="s3-focus flex cursor-pointer items-center gap-2 rounded-lg text-left font-semibold hover:text-[var(--s3-action-text)]">
      <Avatar name={name} src={m?.avatar_url} size={26} />{name}
    </button>
  );
}

function TodoStatus({ t }: { t: FxTodo }) {
  if (t.done) return <span className="flex items-center gap-1.5"><Check className="size-4 text-[var(--s3-action-text)]" aria-hidden />Selesai</span>;
  if (t.progress > 0) return <span className="flex items-center gap-1.5"><Circle className="size-4 text-[var(--s3-brand)]" aria-hidden />Berjalan</span>;
  return <span className="flex items-center gap-1.5 text-[var(--s3-muted)]"><Circle className="size-4" aria-hidden />Belum mulai</span>;
}

export function TodoTable({ rows, showDate = false, hidePic = false }: { rows: FxTodo[]; showDate?: boolean; hidePic?: boolean }) {
  if (!rows.length) return <EmptyState title="Tidak ada to-do" body="Ubah filter untuk melihat to-do lain." />;
  return (
    <Table>
      <TableHeader><TableRow><TableHead>To-do</TableHead>{hidePic ? null : <TableHead>PIC</TableHead>}{showDate ? <TableHead>Tanggal</TableHead> : null}<TableHead>Progres</TableHead><TableHead>Deadline</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
      <TableBody>
        {rows.map((t) => (
          <TableRow key={t.id}>
            <TableCell className="font-medium">{t.title}{t.output_type ? <span className="ml-2"><Pill>{t.output_type}</Pill></span> : null}</TableCell>
            {hidePic ? null : <TableCell><MemberLink id={t.user_id} /></TableCell>}
            {showDate ? <TableCell className="s3-tnum whitespace-nowrap">{short(t.date)}</TableCell> : null}
            <TableCell className="w-[140px]"><div className="flex items-center gap-2"><Progress value={t.progress} className="h-1.5" aria-label={`Progres ${t.progress}%`} /><span className="s3-tnum w-9 text-right">{t.progress}%</span></div></TableCell>
            <TableCell className="s3-tnum whitespace-nowrap">{t.deadline ? short(t.deadline) : <span className="text-[var(--s3-muted)]">-</span>}</TableCell>
            <TableCell className="whitespace-nowrap"><TodoStatus t={t} /></TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

/* ---------- To-do hari ini: dikelompokkan per anggota, yang belum mengisi di paling atas ---------- */
export function TodayTodoDetail() {
  const spv = useSpvData();
  const summary = spv?.summary ?? ALL;
  const teamSummaries = spv?.teamSummaries ?? TEAM_SUMMARY;
  const teamsList = spv?.teams ?? TEAMS;
  const todayStr = spv?.today ?? TODAY;
  const rawTodos = spv?.rawTodos ?? TODOS;
  const statsList = spv?.stats ?? STATS;

  const [team, setTeam] = React.useState<"all" | string>("all");
  const [status, setStatus] = React.useState<"all" | "done" | "open">("all");
  const [who, setWho] = React.useState<string | null>(null);
  const todayRows = rawTodos.filter((t) => t.date === todayStr);
  // Anggota yang tampil di dashboard (bukan hanya yang sudah punya to-do), sesuai filter tim/anggota.
  const people = statsList
    .map((s) => s.profile)
    .filter((p) => team === "all" || p.team_id === team)
    .filter((p) => !who || p.id === who);
  const groups = people.map((p) => {
    const mine = todayRows.filter((t) => t.user_id === p.id);
    const shown = mine
      .filter((t) => status === "all" || (status === "done" ? t.done : !t.done))
      .sort((a, b) => Number(a.done) - Number(b.done));
    return { p, total: mine.length, done: mine.filter((t) => t.done).length, shown };
  });
  const empty = groups.filter((g) => g.total === 0);
  const filled = groups.filter((g) => g.total > 0)
    .sort((a, b) => a.done / a.total - b.done / b.total || a.p.nickname.localeCompare(b.p.nickname));
  return (
    <Stack>
      <StatGrid items={[
        { label: "Selesai", value: `${summary.todayDone}/${summary.todayTotal}`, sub: `${summary.todayTotal > 0 ? Math.round((summary.todayDone / summary.todayTotal) * 100) : 0}%` },
        { label: "Belum mengisi to-do", value: empty.length, tone: empty.length ? "bad" as const : undefined },
        ...teamSummaries.map((t) => ({ label: `Tim ${t.team.name}`, value: `${t.todayDone}/${t.todayTotal}` })),
      ]} />
      <div className="flex flex-wrap gap-2">
        <OptionSelect label="Tim" value={team} onChange={setTeam} options={[{ value: "all", label: "Semua tim" }, ...teamsList.map((t) => ({ value: t.id, label: t.name }))]} />
        <OptionSelect label="Status" value={status} onChange={setStatus} options={[{ value: "all", label: "Semua status" }, { value: "done", label: "Selesai" }, { value: "open", label: "Belum selesai" }]} />
        <MemberPicker value={who} onChange={setWho} />
      </div>
      <Section title={`Belum mengisi to-do hari ini (${empty.length})`}>
        {empty.length ? (
          <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
            {empty.map((g) => (
              <li key={g.p.id} className="rounded-xl border border-dashed border-[var(--s3-bad)] px-2.5 py-1.5 text-[13px]"><MemberLink id={g.p.id} /></li>
            ))}
          </ul>
        ) : <p className="text-[13px] text-[var(--s3-muted)]">Semua anggota sudah mengisi to-do hari ini.</p>}
      </Section>
      {filled.map((g) => (
        <section key={g.p.id} aria-label={`To-do ${g.p.nickname}`} className="min-w-0">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <MemberLink id={g.p.id} />
            <span className="s3-tnum text-[12px] text-[var(--s3-muted)]">{g.done}/{g.total} selesai</span>
          </div>
          {g.shown.length ? <TodoTable rows={g.shown as FxTodo[]} hidePic /> : <p className="text-[13px] text-[var(--s3-muted)]">Tidak ada to-do dengan status ini.</p>}
        </section>
      ))}
      <FixtureNote />
    </Stack>
  );
}

/* ---------- To-do periode ---------- */
export function PeriodTodoDetail() {
  const { open } = useDetail();
  const spv = useSpvData();
  const summary = spv?.summary ?? ALL;
  const t = spv?.trend ?? trend();
  const statsList = spv?.stats ?? STATS;
  const todayStr = spv?.today ?? TODAY;
  const rawTodos = spv?.rawTodos ?? TODOS;
  const all = rawTodos.filter((x) => x.date <= todayStr);
  const totalDays = t.length || 1;
  const lastActive = [...t].reverse().find((d) => d.done > 0 || d.total > 0)?.day ?? t.at(-1)?.day ?? null;
  const [picked, setPicked] = React.useState<string | null>(lastActive);
  const [showTable, setShowTable] = React.useState(false);
  const day = t.find((d) => d.day === picked) ?? null;
  const open_ = summary.periodTotal - summary.periodDone;
  const per = statsList
    .map((s) => ({ name: s.profile.nickname.replace("Anggota ", ""), done: s.periodDone, total: s.periodTotal, id: s.profile.id }))
    .sort((a, b) => b.done - a.done || b.total - a.total);
  const aktif = per.filter((p) => p.total > 0);
  const kosong = per.filter((p) => p.total === 0);
  return (
    <Stack>
      <StatGrid items={[
        { label: "To-do selesai", value: `${summary.periodDone} dari ${summary.periodTotal}`, sub: `${(summary.periodDone / totalDays).toLocaleString("id-ID", { maximumFractionDigits: 1 })} per hari kerja · ${totalDays} hari kerja` },
        { label: "Belum selesai", value: open_, sub: open_ === 0 ? "Semua beres" : "masih berjalan", tone: open_ > 0 ? "warn" : undefined },
      ]} />
      <Section title="Aktivitas per hari kerja">
        <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${Math.min(t.length || 1, 10)}, minmax(0, 1fr))` }}>
          {t.map((d) => {
            const on = d.done > 0;
            const sel = d.day === picked;
            return (
              <button key={d.day} type="button" aria-pressed={sel} aria-label={`${dayLabel(d.day)}: ${d.done} selesai dari ${d.total}`} onClick={() => setPicked(d.day)}
                className={`s3-focus flex h-11 flex-col items-center justify-center rounded-lg text-[12px] font-bold transition-colors ${on ? "bg-[var(--s3-brand)] text-[var(--s3-on-action)]" : "bg-[var(--s3-nested)] text-[var(--s3-muted)] hover:bg-[var(--s3-soft)]"} ${sel ? "ring-2 ring-[var(--s3-text)] ring-offset-2 ring-offset-[var(--s3-card)]" : ""}`}>
                <span className="s3-tnum">{dayLabel(d.day, { day: "numeric" })}</span>
                {on ? <span className="s3-tnum text-[10px] font-semibold">{d.done}</span> : null}
              </button>
            );
          })}
        </div>
        <div className="s3-nested mt-2 flex flex-wrap items-center gap-2 px-3 py-2 text-[13px]">
          {day ? <>
            <strong>{dayLabel(day.day)}</strong>
            <Pill tone="neutral">{day.done} selesai</Pill>
            <Pill tone="neutral">{day.total} dibuat</Pill>
            <Pill tone="neutral">Laporan {day.reports}/{day.expected}</Pill>
          </> : <span className="text-[var(--s3-muted)]">Pilih hari untuk rincian.</span>}
          <Button variant="link" size="sm" className="ml-auto" aria-expanded={showTable} onClick={() => setShowTable((v) => !v)}>{showTable ? "Tutup tabel" : `Tabel ${t.length} hari`}</Button>
        </div>
        {showTable ? (
          <div className="mt-2 max-h-64 overflow-y-auto">
            <Table>
              <TableHeader><TableRow><TableHead>Tanggal</TableHead><TableHead>Selesai</TableHead><TableHead>Dibuat</TableHead><TableHead>Laporan</TableHead></TableRow></TableHeader>
              <TableBody>{[...t].reverse().map((d) => (
                <TableRow key={d.day} className={d.total === 0 ? "text-[var(--s3-muted)]" : undefined}><TableCell>{dayLabel(d.day)}</TableCell><TableCell className="s3-tnum font-semibold">{d.done}</TableCell><TableCell className="s3-tnum">{d.total}</TableCell><TableCell className="s3-tnum">{d.reports}/{d.expected}</TableCell></TableRow>
              ))}</TableBody>
            </Table>
          </div>
        ) : null}
      </Section>
      <Section title="Per anggota">
        <div className="flex flex-col gap-1">
          {aktif.map((p) => (
            <button key={p.id} type="button" onClick={() => open({ kind: "member", id: p.id })} className="s3-focus grid min-h-10 grid-cols-[96px_minmax(0,1fr)_76px] items-center gap-3 rounded-lg px-2 text-left text-[13px] hover:bg-[var(--s3-soft)]">
              <span className="truncate font-semibold">{p.name}</span>
              <Meter value={p.done} total={p.total} label={`To-do ${p.name}`} />
              <span className="s3-tnum text-right text-[var(--s3-muted)]">{p.done} dari {p.total}</span>
            </button>
          ))}
          {kosong.length ? (
            <details className="group px-2 pt-1 text-[13px]">
              <summary className="s3-focus flex min-h-10 cursor-pointer list-none items-center gap-2 text-[var(--s3-muted)] [&::-webkit-details-marker]:hidden">
                <ChevronDown className="size-4 -rotate-90 transition-transform group-open:rotate-0" aria-hidden />
                {kosong.length} anggota belum ada to-do
              </summary>
              <div className="flex flex-wrap gap-1.5 pb-1">{kosong.map((p) => <Pill key={p.id} tone="neutral">{p.name}</Pill>)}</div>
            </details>
          ) : null}
          {!aktif.length && !kosong.length ? <p className="text-[13px] text-[var(--s3-muted)]">Belum ada anggota.</p> : null}
        </div>
      </Section>
      <Section title="Daftar to-do periode">
        <Tabs defaultValue="done">
          <TabsList><TabsTrigger value="done">Selesai ({all.filter((x) => x.done).length})</TabsTrigger><TabsTrigger value="open">Belum selesai ({all.filter((x) => !x.done).length})</TabsTrigger></TabsList>
          <TabsContent value="done"><TodoTable showDate rows={all.filter((x) => x.done).slice().reverse().slice(0, 40) as FxTodo[]} /><p className="mt-2 text-[12px] text-[var(--s3-muted)]">Menampilkan 40 terbaru.</p></TabsContent>
          <TabsContent value="open"><TodoTable showDate rows={all.filter((x) => !x.done).slice().reverse() as FxTodo[]} /></TabsContent>
        </Tabs>
      </Section>
      <FixtureNote />
    </Stack>
  );
}

/* ---------- Disiplin laporan ---------- */
export function DisciplineDetail() {
  const { open } = useDetail();
  const spv = useSpvData();
  const summary = spv?.summary ?? ALL;
  const teamSummaries = spv?.teamSummaries ?? TEAM_SUMMARY;
  const t = spv?.trend ?? trend();
  const statsList = spv?.stats ?? STATS;
  const rawReports = spv?.rawReports ?? REPORTS;
  const today = spv?.today ?? TODAY;

  // Hanya hari yang sudah berjalan; hari depan bukan 0%. Anggota tanpa hari wajib lapor belum punya nilai.
  const trendData = t.filter((d) => d.day <= today && d.expected > 0).map((d) => ({ day: d.day, pct: Math.round((d.onTime / d.expected) * 100) }));
  const rated = statsList.filter((s) => s.expected > 0);
  const hasData = rated.length > 0;
  const pct = (v: number) => (hasData ? `${v}%` : "–");
  const cmp = [...rated].sort((a, b) => b.discipline - a.discipline).map((s) => ({ name: s.profile.nickname.replace("Anggota ", ""), pct: s.discipline, id: s.profile.id }));
  const issues = rawReports.filter((r) => !r.on_time).map((r) => ({ user: r.user_id, date: r.date, kind: "Terlambat", time: hhmm(r.submitted_at), late: minutesLate(r.submitted_at) }))
    .concat(statsList.flatMap((s) => Object.entries(s.days).filter(([, v]) => v === "kosong" || v === "hari-ini").map(([d, v]) => ({ user: s.profile.id, date: d, kind: v === "hari-ini" ? "Belum lapor" : "Kosong", time: "–", late: 0 }))))
    .sort((a, b) => (a.date < b.date ? 1 : -1));
  return (
    <Stack>
      <StatGrid items={[
        { label: "Rata-rata tim", value: pct(summary.discipline), sub: hasData ? undefined : "Dihitung mulai besok" },
        ...teamSummaries.map((x) => ({ label: `Tim ${x.team.name}`, value: pct(x.discipline) })),
        { label: "Terlambat", value: rawReports.filter((r) => !r.on_time).length, tone: "warn" as const },
        { label: "Hari kosong", value: issues.filter((i) => i.kind === "Kosong").length, tone: "bad" as const },
      ]} />
      {hasData ? (
        <TwoCol>
          <Section title="Tepat waktu per hari">
            <SmoothAreaChart ariaLabel="Persen laporan tepat waktu per hari" data={trendData} xKey="day" yKey="pct" label="Tepat waktu" yMax={100}
              xFormatter={(v) => dayLabel(String(v), { day: "numeric" })} tooltipLabel={(v) => dayLabel(String(v))} valueFormatter={(v) => `${v}%`}
              onPointClick={(row) => open({ kind: "day", date: String(row.day) })} />
          </Section>
          <Section title="Per anggota">
            <SimpleBarChart ariaLabel="Disiplin laporan per anggota" data={cmp} xKey="name" horizontal yMax={100} height={Math.max(160, cmp.length * 30)}
              bars={[{ key: "pct", label: "Disiplin", color: "var(--s3-brand)" }]} valueFormatter={(v) => `${v}%`}
              onBarClick={(row) => open({ kind: "member", id: String(row.id), tab: "laporan" })} />
          </Section>
        </TwoCol>
      ) : <EmptyState title="Periode baru dimulai hari ini" body="Grafik muncul setelah hari kerja pertama selesai." />}
      <Section title="Terlambat & belum lapor">
        {issues.length ? (
          <Table>
            <TableHeader><TableRow><TableHead>Tanggal</TableHead><TableHead>Anggota</TableHead><TableHead>Status</TableHead><TableHead>Jam kirim</TableHead><TableHead /></TableRow></TableHeader>
            <TableBody>{issues.map((i) => (
              <TableRow key={i.user + i.date}>
                <TableCell className="whitespace-nowrap">{dayLabel(i.date)}</TableCell>
                <TableCell><MemberLink id={i.user} /></TableCell>
                <TableCell><Pill tone={i.kind === "Terlambat" ? "warn" : "bad"}>{i.kind}{i.late ? ` · ${i.late} mnt` : ""}</Pill></TableCell>
                <TableCell className="s3-tnum">{i.time}</TableCell>
                <TableCell className="text-right"><Button size="sm" variant="ghost" onClick={() => open({ kind: "report", userId: i.user, date: i.date })}>Lihat</Button></TableCell>
              </TableRow>
            ))}</TableBody>
          </Table>
        ) : <EmptyState title="Semua laporan tepat waktu" />}
      </Section>
      <FixtureNote />
    </Stack>
  );
}

/* ---------- Komposisi output ---------- */
const QC_LABEL: Record<string, string> = { acc: "QC ACC", revisi: "Revisi", menunggu: "Menunggu QC", ditolak: "Ditolak QC" };
const JENIS: Record<string, string> = { no_revisi: "tanpa revisi", minor: "revisi minor", major: "revisi mayor" };

export function OutputTable({ rows }: { rows: FxTodo[] }) {
  if (!rows.length) return <EmptyState title="Tidak ada output" />;
  return (
    <Table>
      <TableHeader><TableRow><TableHead>Output</TableHead><TableHead>Jenis</TableHead><TableHead>PIC</TableHead><TableHead>Selesai</TableHead><TableHead>ACC</TableHead><TableHead>QC</TableHead></TableRow></TableHeader>
      <TableBody>{rows.map((o) => (
        <TableRow key={o.id}>
          <TableCell className="font-medium">{o.title}</TableCell>
          <TableCell>{o.output_type}</TableCell>
          <TableCell><MemberLink id={o.user_id} /></TableCell>
          <TableCell className="s3-tnum whitespace-nowrap">{short(o.date)}</TableCell>
          <TableCell><Pill tone={o.approval === "disetujui" ? "brand" : o.approval === "menunggu" ? "warn" : o.approval === "ditolak" ? "bad" : "neutral"}>{OUTPUT_SEGMENTS.find((s) => s.key === o.approval)?.label}</Pill></TableCell>
          <TableCell className="whitespace-nowrap">{o.qc ? <>{QC_LABEL[o.qc.status]}{o.qc.jenis ? <span className="text-[var(--s3-muted)]"> · {JENIS[o.qc.jenis]}</span> : null}</> : <span className="text-[var(--s3-muted)]">Tidak lewat QC</span>}</TableCell>
        </TableRow>
      ))}</TableBody>
    </Table>
  );
}

export function OutputDetail({ focus }: { focus?: string }) {
  const spv = useSpvData();
  const summary = spv?.summary ?? ALL;
  const rawTodos = spv?.rawTodos ?? TODOS;
  const outputs = rawTodos.filter((o) => o.output_type && o.done);
  const pendingTodos = spv?.pendingTodos ?? PENDING;
  const ideas = rawTodos.filter((t) => t.output_type === "Ide Konten" || t.title.toLowerCase().startsWith("ide"));

  const [tab, setTab] = React.useState(focus ?? "disetujui");
  const slices = spv?.outputSlices ?? outputSlices();
  const byType = [...new Set(outputs.map((o) => o.output_type!))].map((type) => ({
    type,
    total: outputs.filter((o) => o.output_type === type).length,
    acc: outputs.filter((o) => o.output_type === type && o.approval === "disetujui").length,
  }));
  const qc = outputs.map((o) => o as unknown as FxTodo).filter((o) => o.qc);

  return (
    <Stack>
      <StatGrid items={[
        { label: "Total output", value: summary.outputs, sub: "To-do selesai yang punya jenis output" },
        { label: "Di-ACC", value: summary.approved, sub: `${summary.outputs > 0 ? Math.round((summary.approved / summary.outputs) * 100) : 0}% dari total` },
        { label: "Menunggu ACC", value: pendingTodos.length, tone: pendingTodos.length ? "warn" as const : undefined },
        { label: "Ide baru", value: ideas.length, sub: "Terpisah, tidak masuk total output" },
      ]} />
      <TwoCol>
        <Section title="Komposisi">
          <DonutChart ariaLabel={`Komposisi ${summary.outputs} output`} data={slices} size={180} onSelect={setTab}
            center={<span><strong className="s3-tnum block text-[28px]">{summary.outputs}</strong><span className="text-[12px] text-[var(--s3-muted)]">Output</span></span>} />
        </Section>
        <Section title="Per jenis output">
          <SimpleBarChart ariaLabel="Output per jenis" data={byType} xKey="type" height={220}
            bars={[{ key: "total", label: "Total", color: "var(--s3-brand-3)" }, { key: "acc", label: "Di-ACC", color: "var(--s3-action)" }]} />
        </Section>
      </TwoCol>
      <Section title="Status QC" action={<span className="text-[12px] text-[var(--s3-muted)]">{qc.length} output desain, video, dan naskah</span>}>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {(["no_revisi", "minor", "major"] as const).map((j) => (
            <div key={j} className="s3-nested px-4 py-3"><div className="text-[12px] text-[var(--s3-muted)]">ACC {JENIS[j]}</div><strong className="s3-tnum text-[22px]">{qc.filter((o) => o.qc?.status === "acc" && o.qc.jenis === j).length}</strong></div>
          ))}
          <div className="s3-nested px-4 py-3"><div className="text-[12px] text-[var(--s3-muted)]">Menunggu / ditolak</div><strong className="s3-tnum text-[22px]">{qc.filter((o) => o.qc?.status !== "acc").length}</strong></div>
        </div>
      </Section>
      <Section title="Daftar output">
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            {slices.map((s) => <TabsTrigger key={s.key} value={s.key}>{s.label} ({s.value})</TabsTrigger>)}
            <TabsTrigger value="ide">Ide baru ({ideas.length})</TabsTrigger>
          </TabsList>
          {slices.map((s) => <TabsContent key={s.key} value={s.key}><OutputTable rows={outputs.filter((o) => o.approval === s.key).slice().reverse() as FxTodo[]} /></TabsContent>)}
          <TabsContent value="ide"><TodoTable showDate rows={ideas as FxTodo[]} /></TabsContent>
        </Tabs>
      </Section>
      <FixtureNote />
    </Stack>
  );
}

/* ---------- Antrean ACC ---------- */
export function PendingDetail() {
  const spv = useSpvData();
  const summary = spv?.summary ?? ALL;
  const rows = spv?.pendingTodos ?? PENDING;
  const teamsList = spv?.teams ?? TEAMS;
  const membersList = spv?.members ?? MEMBERS;

  const [decided, setDecided] = React.useState<Record<string, "disetujui" | "ditolak">>({});
  const left = rows.filter((r) => !decided[r.id]).length;
  const waitTimes = rows.map((r) => r.done_at ? pendingWaitHours(r.done_at) : 0);
  const maxWait = waitTimes.length ? Math.max(...waitTimes) : 0;

  return (
    <Stack>
      <StatGrid items={[
        { label: "Menunggu ACC", value: left, tone: left ? "warn" as const : undefined },
        { label: "Menunggu terlama", value: `${maxWait} jam` },
        { label: "Di-ACC periode ini", value: summary.approved },
      ]} />
      <Section
        title="Antrean persetujuan"
        action={
          <span className="text-[12px] text-[var(--s3-muted)]">
            {spv?.isLive
              ? "Persetujuan dilakukan di halaman To-do"
              : "Tombol tampil untuk Leader dan SPV · contoh, tidak tersimpan"}
          </span>
        }
      >
        <Table>
          <TableHeader><TableRow><TableHead>To-do</TableHead><TableHead>PIC</TableHead><TableHead>Tim</TableHead><TableHead>Selesai</TableHead><TableHead>Menunggu</TableHead><TableHead>Aksi / Status</TableHead></TableRow></TableHeader>
          <TableBody>{rows.map((r) => {
            const m = membersList.find((x) => x.id === r.user_id);
            const tm = teamsList.find((t) => t.id === m?.team_id)?.name ?? "-";
            const waitH = r.done_at ? pendingWaitHours(r.done_at) : 0;
            return (
              <TableRow key={r.id}>
                <TableCell className="font-medium">{r.title}<span className="ml-2"><Pill>{r.output_type}</Pill></span></TableCell>
                <TableCell><MemberLink id={r.user_id} /></TableCell>
                <TableCell>{tm}</TableCell>
                <TableCell className="s3-tnum whitespace-nowrap">{short(r.date)} · {r.done_at ? hhmm(r.done_at) : "-"}</TableCell>
                <TableCell className="s3-tnum">{waitH} jam</TableCell>
                <TableCell>
                  {spv?.isLive ? (
                    <Pill tone="warn">Menunggu ACC</Pill>
                  ) : decided[r.id] ? (
                    <Pill tone={decided[r.id] === "disetujui" ? "brand" : "bad"}>{decided[r.id] === "disetujui" ? "Disetujui" : "Ditolak"}</Pill>
                  ) : (
                    <div className="flex gap-1.5">
                      <Button size="sm" onClick={() => setDecided((d) => ({ ...d, [r.id]: "disetujui" }))}><Check className="size-4" aria-hidden />Setujui</Button>
                      <Button size="sm" variant="danger" onClick={() => setDecided((d) => ({ ...d, [r.id]: "ditolak" }))}><X className="size-4" aria-hidden />Tolak</Button>
                    </div>
                  )}
                </TableCell>
              </TableRow>
            );
          })}</TableBody>
        </Table>
      </Section>
      <FixtureNote />
    </Stack>
  );
}

/* ---------- Laporan hari ini (dari cincin) ---------- */
export function ReportsTodayDetail() {
  const { open } = useDetail();
  const spv = useSpvData();
  const summary = spv?.summary ?? ALL;
  const todayStr = spv?.today ?? TODAY;

  return (
    <Stack>
      <div className="flex flex-wrap items-center gap-8">
        <CircularProgress value={summary.sent} total={summary.members} size={160} stroke={11} label="Laporan terkirim"
          center={<span><strong className="s3-tnum block text-[34px]">{summary.sent}/{summary.members}</strong><span className="text-[12px] text-[var(--s3-muted)]">Terkirim</span></span>} />
        <div className="min-w-[240px] flex-1"><StatGrid items={[
          { label: "Tepat waktu", value: summary.onTimeToday },
          { label: "Terlambat", value: summary.lateToday, tone: summary.lateToday ? "warn" as const : undefined },
          { label: "Belum lapor", value: summary.missingToday, tone: summary.missingToday ? "bad" as const : undefined },
        ]} /></div>
      </div>
      <Section title={`Laporan ${dayLabel(todayStr, { weekday: "long", day: "numeric", month: "long" })}`}>
        <DayReportsTable date={todayStr} onOpen={(u) => open({ kind: "report", userId: u, date: todayStr })} />
      </Section>
      <FixtureNote />
    </Stack>
  );
}

export function DayReportsTable({ date, onOpen }: { date: string; onOpen: (userId: string) => void }) {
  const spv = useSpvData();
  const statsList = spv?.stats ?? STATS;
  const rawReports = spv?.rawReports ?? REPORTS;
  const todayStr = spv?.today ?? TODAY;

  const rows = statsList.map((s) => ({ s, r: rawReports.find((x) => x.user_id === s.profile.id && x.date === date) ?? null }))
    .sort((a, b) => (a.r ? a.r.submitted_at : "z").localeCompare(b.r ? b.r.submitted_at : "z"));
  return (
    <Table>
      <TableHeader><TableRow><TableHead>Anggota</TableHead><TableHead>Tim</TableHead><TableHead>Jam kirim</TableHead><TableHead>Status</TableHead><TableHead>To-do</TableHead><TableHead>Kendala</TableHead><TableHead /></TableRow></TableHeader>
      <TableBody>{rows.map(({ s, r }) => {
        const todoSum = r?.todo_summary && Array.isArray(r.todo_summary) ? r.todo_summary : [];
        return (
          <TableRow key={s.profile.id}>
            <TableCell><MemberLink id={s.profile.id} /></TableCell>
            <TableCell>{s.teamName}</TableCell>
            <TableCell className="s3-tnum">{r ? hhmm(r.submitted_at) : "–"}</TableCell>
            <TableCell>{r ? <Pill tone={r.on_time ? "brand" : "warn"}>{r.on_time ? "Tepat waktu" : `Terlambat ${minutesLate(r.submitted_at)} menit`}</Pill> : <Pill tone="bad">{date === todayStr ? "Belum lapor" : "Kosong"}</Pill>}</TableCell>
            <TableCell className="s3-tnum">{r ? `${todoSum.filter((x) => x.done).length}/${todoSum.length}` : "-"}</TableCell>
            <TableCell className="max-w-[260px] truncate text-[var(--s3-muted)]">{r?.problems || "-"}</TableCell>
            <TableCell><Button size="sm" variant="ghost" onClick={() => onOpen(s.profile.id)}>Buka</Button></TableCell>
          </TableRow>
        );
      })}</TableBody>
    </Table>
  );
}
