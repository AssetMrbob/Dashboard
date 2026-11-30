"use client";

import { BadgeCheck, Lightbulb, Sparkles } from "lucide-react";
import { ELAPSED, MEMBERS, REPORTS } from "../fixtures";
import { OUTPUTS, PENDING, dayLabel, trend } from "../stats";
import { INSIGHTS } from "../insights";
import { SmoothAreaChart, SimpleBarChart, DonutChart } from "../charts";
import { outputSlices } from "./overview-details";
import { Section, StatGrid, TwoCol, Stack } from "../kit";
import { useDetail } from "../detail-context";
import { MemberLink } from "./overview-details";

function Tag({ kind }: { kind: "fakta" | "ai" }) {
  return kind === "fakta"
    ? <span className="inline-flex items-center gap-1 rounded-md bg-[var(--s3-soft)] px-2 py-0.5 text-[11px] font-bold text-[var(--s3-action)]"><BadgeCheck className="size-3.5" aria-hidden />Fakta terverifikasi</span>
    : <span className="inline-flex items-center gap-1 rounded-md bg-[var(--s3-warn-soft)] px-2 py-0.5 text-[11px] font-bold text-[var(--s3-warn)]"><Sparkles className="size-3.5" aria-hidden />Interpretasi (contoh, belum Gemini)</span>;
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
      <div className="s3-nested flex flex-col gap-2 px-5 py-4">
        <Tag kind="ai" />
        <p className="m-0 text-[16px] font-semibold leading-relaxed">{ins.summary}</p>
      </div>
      <Section title="Kenapa penting"><div className="flex flex-col gap-2"><Tag kind="ai" /><p className="m-0 text-[14px] leading-relaxed">{ins.whyItMatters}</p></div></Section>
      <Section title="Metrik pendukung" action={<Tag kind="fakta" />}>
        <StatGrid items={ins.facts.map((f) => ({ label: f.label, value: <span className="text-[16px]">{f.value}</span> }))} />
      </Section>
      <TwoCol>
        <Section title="Grafik terkait" action={<Tag kind="fakta" />}>{chart}</Section>
        <div className="flex flex-col gap-6">
          {ins.comparison ? (
            <Section title="Perbandingan periode" action={<Tag kind="fakta" />}>
              <div className="s3-nested px-4 py-3 text-[14px]"><div className="text-[12px] font-semibold text-[var(--s3-muted)]">{ins.comparison.label}</div><div className="mt-1">{ins.comparison.before}</div><div className="font-semibold">{ins.comparison.after}</div></div>
            </Section>
          ) : null}
          <Section title="Anggota terdampak">
            <div className="flex flex-wrap gap-3">{ins.affected.map((u) => <div key={u} className="s3-nested px-3 py-2"><MemberLink id={u} /></div>)}</div>
          </Section>
          <Section title="Pola yang ditemukan" action={<Tag kind="fakta" />}>
            <ul className="m-0 flex flex-col gap-1.5 pl-5 text-[14px]">{ins.patterns.map((p) => <li key={p}>{p}</li>)}</ul>
          </Section>
        </div>
      </TwoCol>
      <TwoCol>
        <Section title="Dugaan penyebab" action={<Tag kind="ai" />}>
          <ul className="m-0 flex flex-col gap-1.5 pl-5 text-[14px]">{ins.hypotheses.map((h) => <li key={h}>{h} <span className="text-[var(--s3-muted)]">(belum terbukti)</span></li>)}</ul>
        </Section>
        <Section title="Tindakan yang disarankan" action={<Tag kind="ai" />}>
          <ol className="m-0 flex list-none flex-col gap-2 p-0">{ins.actions.map((a, i) => (
            <li key={a} className="s3-nested flex items-start gap-3 px-4 py-3 text-[14px]"><Lightbulb className="mt-0.5 size-4 shrink-0 text-[var(--s3-action)]" aria-hidden /><span><strong className="mr-1">{i + 1}.</strong>{a}</span></li>
          ))}</ol>
        </Section>
      </TwoCol>
      <div className="flex flex-wrap gap-x-6 gap-y-1 border-t border-[var(--s3-border)] pt-4 text-[12px] text-[var(--s3-muted)]">
        <span>Dianalisis: {new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(new Date(ins.generatedAt))} WIB</span>
        <span>Cakupan: {dayLabel(ins.coverage.from, { day: "numeric", month: "short" })} – {dayLabel(ins.coverage.to, { day: "numeric", month: "short" })} · {ins.coverage.members} anggota</span>
        <span>Sumber: {ins.coverage.source}</span>
        <span>Antrean ACC saat ini: {PENDING.length}</span>
      </div>
    </Stack>
  );
}
