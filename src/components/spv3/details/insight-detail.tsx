"use client";

import { Lightbulb } from "lucide-react";
import { ELAPSED, MEMBERS, REPORTS } from "../fixtures";
import { OUTPUTS, PENDING, dayLabel, trend } from "../stats";
import { INSIGHTS } from "../insights";
import { SmoothAreaChart, SimpleBarChart, DonutChart } from "../charts";
import { outputSlices } from "./overview-details";
import { Section, StatGrid, TwoCol, Stack } from "../kit";
import { useDetail } from "../detail-context";
import { MemberLink } from "./overview-details";

function parseFact(raw: string): { main: string; sub?: string } {
  const parenMatch = raw.match(/^([^(]+?)\s*\((.*?)\)$/);
  if (parenMatch) {
    return { main: parenMatch[1].trim(), sub: parenMatch[2].trim() };
  }
  const selesaiMatch = raw.match(/^(\d+)\s+selesai\s+dari\s+(\d+)$/);
  if (selesaiMatch) {
    return { main: selesaiMatch[1], sub: `dari ${selesaiMatch[2]} to-do total` };
  }
  const slashMatch = raw.match(/^(\d+\s*hari)\s*\/\s*(\d+\s*hari)$/);
  if (slashMatch) {
    return { main: `${slashMatch[1]} / ${slashMatch[2]}`, sub: "kosong / terlambat" };
  }
  return { main: raw };
}

export function InsightDetail({ id }: { id: string }) {
  const { open } = useDetail();
  const ins = INSIGHTS.find((i) => i.id === id)!;
  const t = trend();
  const chart = ins.chart.kind === "reports" ? (
    <SimpleBarChart ariaLabel="Laporan tepat waktu, terlambat, dan kosong per anggota terdampak" height={220} stacked xKey="name"
      data={ins.chart.userIds.map((u) => {
        const days = ELAPSED.filter((d) => d < ELAPSED[ELAPSED.length - 1]);
        const r = days.map((d) => REPORTS.find((x) => x.user_id === u && x.date === d));
        return { name: MEMBERS.find((m) => m.id === u)?.nickname ?? u, tepat: r.filter((x) => x?.on_time).length, telat: r.filter((x) => x && !x.on_time).length, kosong: r.filter((x) => !x).length };
      })}
      bars={[{ key: "tepat", label: "Tepat", color: "var(--s3-brand)" }, { key: "telat", label: "Terlambat", color: "var(--s3-warn-fill)" }, { key: "kosong", label: "Kosong", color: "var(--s3-bad)" }]} />
  ) : ins.chart.kind === "todo" ? (
    <SmoothAreaChart ariaLabel="To-do selesai per hari" data={t} xKey="day" yKey="done" label="To-do selesai"
      xFormatter={(v) => dayLabel(String(v), { day: "numeric" })} tooltipLabel={(v) => dayLabel(String(v))}
      target={{ value: Math.round(t.reduce((a, b) => a + b.done, 0) / t.length), label: "rata-rata" }} onPointClick={(row) => open({ kind: "day", date: String(row.day) })} />
  ) : (
    <DonutChart ariaLabel="Status persetujuan output" data={outputSlices()} size={170} onSelect={(k) => open({ kind: "output", focus: k })}
      center={<span><strong className="s3-tnum block text-[26px]">{OUTPUTS.length}</strong><span className="text-[12px] text-[var(--s3-muted)]">Output</span></span>} />
  );
  return (
    <Stack>
      <div className="s3-nested rounded-[16px] p-5">
        <div className="flex items-center justify-between gap-2 border-b border-[var(--s3-border)] pb-2.5">
          <h3 className="m-0 text-[12px] font-bold uppercase tracking-wider text-[var(--s3-muted)]">Ringkasan Analisis</h3>
          <span className="text-[12px] font-medium text-[var(--s3-muted)]">Estimasi Hipotesis</span>
        </div>
        <p className="m-0 mt-3 text-[16px] font-semibold leading-relaxed text-[var(--s3-text)]">{ins.summary}</p>
        <p className="m-0 mt-2 text-[13px] leading-relaxed text-[var(--s3-muted)]">{ins.whyItMatters}</p>
      </div>
      <Section title="Metrik & Fakta Terverifikasi">
        <StatGrid items={ins.facts.map((f) => {
          const { main, sub } = parseFact(f.value);
          return {
            label: f.label,
            value: <span className="text-[24px] font-bold tracking-tight">{main}</span>,
            sub: sub ? <span className="text-[12px] text-[var(--s3-muted)]">{sub}</span> : undefined,
          };
        })} />
      </Section>
      <TwoCol>
        <Section title="Grafik Terkait">{chart}</Section>
        <div className="flex flex-col gap-6">
          {ins.comparison ? (
            <Section title="Perbandingan Periode">
              <div className="s3-nested px-4 py-3 text-[14px]">
                <div className="text-[12px] font-semibold text-[var(--s3-muted)]">{ins.comparison.label}</div>
                <div className="mt-1 text-[var(--s3-muted)]">{ins.comparison.before}</div>
                <div className="font-semibold text-[var(--s3-text)]">{ins.comparison.after}</div>
              </div>
            </Section>
          ) : null}
          <Section title="Anggota Terdampak">
            <div className="flex flex-wrap gap-2.5">{ins.affected.map((u) => <div key={u} className="s3-nested px-3 py-2"><MemberLink id={u} /></div>)}</div>
          </Section>
          <Section title="Pola Data Terverifikasi">
            <ul className="m-0 flex flex-col gap-1.5 pl-5 text-[14px] text-[var(--s3-text)]">{ins.patterns.map((p) => <li key={p}>{p}</li>)}</ul>
          </Section>
        </div>
      </TwoCol>
      <TwoCol>
        <Section title="Dugaan Penyebab (Hipotesis)">
          <ul className="m-0 flex flex-col gap-2 pl-5 text-[14px] text-[var(--s3-text)]">{ins.hypotheses.map((h) => <li key={h} className="leading-relaxed">{h} <span className="text-[12px] text-[var(--s3-muted)]">(estimasi pengamatan)</span></li>)}</ul>
        </Section>
        <Section title="Rekomendasi Tindakan">
          <ol className="m-0 flex list-none flex-col gap-2 p-0">{ins.actions.map((a, i) => (
            <li key={a} className="s3-nested flex items-start gap-3 px-4 py-3 text-[14px]"><Lightbulb className="mt-0.5 size-4 shrink-0 text-[var(--s3-action)]" aria-hidden /><span><strong className="mr-1">{i + 1}.</strong>{a}</span></li>
          ))}</ol>
        </Section>
      </TwoCol>
      <div className="rounded-[14px] border border-[var(--s3-border)] bg-[var(--s3-nested)] p-4 text-[12px] text-[var(--s3-muted)]">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1.5 border-b border-[var(--s3-border)] pb-2.5">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
            <span><strong>Sumber Analisis:</strong> {ins.coverage.source}</span>
            <span><strong>Waktu Dianalisis:</strong> {new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(new Date(ins.generatedAt))} WIB</span>
            <span><strong>Cakupan:</strong> {dayLabel(ins.coverage.from, { day: "numeric", month: "short" })} – {dayLabel(ins.coverage.to, { day: "numeric", month: "short" })} · {ins.coverage.members} anggota</span>
            <span><strong>Antrean ACC:</strong> {PENDING.length} to-do</span>
          </div>
          <span className="rounded-full bg-[var(--s3-soft)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--s3-action)]">Simulasi Prototipe</span>
        </div>
        <p className="m-0 mt-2 text-[11.5px] leading-relaxed text-[var(--s3-muted)]">
          <strong className="text-[var(--s3-text)]">Pemberitahuan Data Contoh:</strong> Seluruh angka, metrik, dan korelasi di atas merupakan data contoh (ilustratif) untuk validasi tata letak analitis, bukan data produksi riil.
        </p>
      </div>
    </Stack>
  );
}
