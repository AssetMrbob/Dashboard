"use client";

import { Lightbulb } from "lucide-react";
import { OUTPUTS, dayLabel, trend } from "../stats";
import { INSIGHTS } from "../insights";
import { SmoothAreaChart, DonutChart } from "../charts";
import { outputSlices } from "../output-slices";
import { Section, StatGrid, TwoCol, Stack } from "../kit";
import { useDetail } from "../detail-context";
import { ReportingTimeline } from "../reporting-timeline";
import { DisciplineComparison } from "../discipline-comparison";
import { useSpvData } from "../data-context";
import { EmptyState } from "../states";

export function InsightDetail({ id }: { id: string }) {
  const { open } = useDetail();
  const spv = useSpvData();
  const ins = (spv?.insights ?? INSIGHTS).find((i) => i.id === id) ?? INSIGHTS.find((i) => i.id === id);
  const t = spv?.trend ?? trend();

  if (!ins) return <EmptyState title="Insight tidak ditemukan" />;

  const outputCount = spv?.isLive ? spv.rawTodos.filter((x) => x.output_type && x.done).length : OUTPUTS.length;
  const currentSlices = spv?.outputSlices ?? outputSlices();

  // Rendering visualisasi bukti analitis berdasarkan tipe registri
  const renderEvidenceVisualization = () => {
    if (ins.evidenceVisualization.kind === "reporting_timeline") {
      return (
        <Section
          title="Pola Laporan Harian (Timeline)"
          action={
            <span className="text-[12px] text-[var(--s3-muted)]">
              {spv?.elapsed.length ?? 15} hari kerja berjalan · Klik sel bertanggal untuk laporan
            </span>
          }
        >
          <ReportingTimeline
            userIds={ins.evidenceVisualization.userIds}
            membersData={spv?.members}
            dates={spv?.elapsed}
            reports={spv?.rawReports}
            today={spv?.today}
            absences={spv?.absences}
            onSelectReport={(userId, date) => open({ kind: "report", userId, date })}
            onSelectDate={(date) => open({ kind: "day", date })}
          />
        </Section>
      );
    }

    if (ins.evidenceVisualization.kind === "line_trend") {
      return (
        <Section title="Grafik Tren Produktivitas Harian">
          <SmoothAreaChart
            ariaLabel="To-do selesai per hari"
            data={t}
            xKey="day"
            yKey="done"
            label="To-do selesai"
            height={240}
            xFormatter={(v) => dayLabel(String(v), { day: "numeric" })}
            tooltipLabel={(v) => dayLabel(String(v))}
            target={{ value: t.length > 0 ? Math.round(t.reduce((a, b) => a + b.done, 0) / t.length) : 0, label: "rata-rata" }}
            onPointClick={(row) => open({ kind: "day", date: String(row.day) })}
          />
        </Section>
      );
    }

    if (ins.evidenceVisualization.kind === "workflow_bottleneck") {
      return (
        <Section title="Distribusi Status Output">
          <div className="flex flex-col items-center justify-center p-4">
            <DonutChart
              ariaLabel="Status persetujuan output"
              data={currentSlices}
              size={180}
              onSelect={(k) => open({ kind: "output", focus: k })}
              center={
                <span>
                  <strong className="s3-tnum block text-[28px] font-bold">{outputCount}</strong>
                  <span className="text-[12px] text-[var(--s3-muted)]">Output</span>
                </span>
              }
            />
          </div>
        </Section>
      );
    }

    return null;
  };

  const isLive = spv?.isLive ?? false;

  return (
    <Stack>
      {/* 1. Header Informasi & Metadata Analisis */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--s3-border)] pb-3.5">
        <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-[var(--s3-muted)]">
          <span className="rounded-md bg-[var(--s3-soft)] px-2.5 py-0.5 text-[11.5px] font-bold uppercase tracking-wider text-[var(--s3-action-text)]">
            {ins.category}
          </span>
          <span>·</span>
          <span>
            Periode {dayLabel(ins.coverage.from, { day: "numeric", month: "short" })} – {dayLabel(ins.coverage.to, { day: "numeric", month: "short", year: "numeric" })}
          </span>
          <span>·</span>
          <span>{ins.coverage.members} anggota dianalisis</span>
        </div>
        <div className="flex items-center gap-2">
          <span className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-medium ${isLive ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-semibold" : "bg-[var(--s3-nested)] text-[var(--s3-muted)]"}`}>
            {isLive ? "Data Riil (Terverifikasi)" : "Data Contoh (Simulasi)"}
          </span>
        </div>
      </div>

      {/* 2. Ringkasan Analisis */}
      <div className="s3-nested rounded-[16px] p-5">
        <h3 className="m-0 text-[12px] font-bold uppercase tracking-wider text-[var(--s3-muted)]">Ringkasan Analisis</h3>
        <p className="m-0 mt-2.5 text-[15.5px] font-semibold leading-relaxed text-[var(--s3-text)]">{ins.summary}</p>
        <p className="m-0 mt-2 text-[13px] leading-relaxed text-[var(--s3-muted)]">{ins.whyItMatters}</p>
      </div>

      {/* 3. Metrik Pendukung */}
      <Section title="Metrik Pendukung">
        <StatGrid
          items={ins.facts.map((f) => ({
            label: f.label,
            value: <span className="text-[24px] font-bold tracking-tight">{f.value}</span>,
            sub: f.sub ? <span className="text-[12px] text-[var(--s3-muted)]">{f.sub}</span> : undefined,
          }))}
        />
      </Section>

      {/* 4. Pola Laporan / Visualisasi Bukti Utama */}
      {renderEvidenceVisualization()}

      {/* 5. Perbandingan Performa (Opsional jika tersedia) */}
      {ins.horizontalComparison ? (
        <Section title="Perbandingan Performa">
          <DisciplineComparison
            items={ins.horizontalComparison.items}
            benchmark={ins.horizontalComparison.benchmark}
            onSelectMember={(id) => open({ kind: "member", id })}
          />
        </Section>
      ) : null}

      {/* 6. Temuan Utama & Analisis Penyebab */}
      <TwoCol>
        <Section title="Temuan Utama">
          <ul className="m-0 flex flex-col gap-2 pl-5 text-[13.5px] text-[var(--s3-text)]">
            {ins.patterns.map((p) => (
              <li key={p} className="leading-relaxed">{p}</li>
            ))}
          </ul>
        </Section>
        <Section title="Analisis Penyebab (Hipotesis)">
          <ul className="m-0 flex flex-col gap-2 pl-5 text-[13.5px] text-[var(--s3-text)]">
            {ins.hypotheses.map((h) => (
              <li key={h} className="leading-relaxed">
                {h} <span className="text-[11.5px] text-[var(--s3-muted)]">(estimasi observasi)</span>
              </li>
            ))}
          </ul>
        </Section>
      </TwoCol>

      {/* 7. Rekomendasi Tindakan */}
      <Section title="Rekomendasi Tindakan">
        <ol className="m-0 flex list-none flex-col gap-2.5 p-0">
          {ins.actions.map((a, i) => (
            <li key={a} className="s3-nested flex items-start gap-3.5 px-4 py-3 text-[13.5px]">
              <Lightbulb className="mt-0.5 size-4 shrink-0 text-[var(--s3-action-text)]" aria-hidden />
              <span><strong className="mr-1.5">{i + 1}.</strong>{a}</span>
            </li>
          ))}
        </ol>
      </Section>

      {/* 8. Metadata Footer */}
      <div className="rounded-[14px] border border-[var(--s3-border)] bg-[var(--s3-nested)] p-4 text-[12px] text-[var(--s3-muted)]">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1.5 border-b border-[var(--s3-border)] pb-2.5">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
            <span><strong>Sumber Analisis:</strong> {ins.coverage.source}</span>
            <span><strong>Waktu Dianalisis:</strong> {new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(new Date(ins.generatedAt))} WIB</span>
            <span><strong>Cakupan:</strong> {dayLabel(ins.coverage.from, { day: "numeric", month: "short" })} – {dayLabel(ins.coverage.to, { day: "numeric", month: "short" })} · {ins.coverage.members} anggota</span>
          </div>
          <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${isLive ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" : "bg-[var(--s3-soft)] text-[var(--s3-action-text)]"}`}>
            {isLive ? "Data Riil Terverifikasi" : "Simulasi Prototipe"}
          </span>
        </div>
        <p className="m-0 mt-2 text-[11.5px] leading-relaxed text-[var(--s3-muted)]">
          {isLive ? (
            <>
              <strong className="text-[var(--s3-text)]">Pemberitahuan Data Riil:</strong> Data dan bukti telemetri analitis bersumber langsung dari basis data operasional terverifikasi tanpa rekayasa data.
            </>
          ) : (
            <>
              <strong className="text-[var(--s3-text)]">Pemberitahuan Data Contoh:</strong> Data yang ditampilkan pada modal analitis ini bersifat ilustratif (fixture data) untuk pengujian tata letak analitis sistem desain, bukan data produksi riil.
            </>
          )}
        </p>
      </div>
    </Stack>
  );
}
