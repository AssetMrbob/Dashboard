import type { Insight, InsightEvidenceVisualization } from "@/components/spv3/insights";
import type { Period, Todo } from "@/lib/types";
import type { SpvMemberStat, SpvSummary, SpvTeamSummary, SpvDayPoint } from "@/lib/spv-live-types";
import { dayLabel } from "@/components/spv3/stats";

export function generateDeterministicInsights({
  stats,
  summary,
  teamSummaries,
  trend,
  pendingTodos,
  today,
  nowTimeText,
  isPastDeadline,
  period,
}: {
  stats: SpvMemberStat[];
  summary: SpvSummary;
  teamSummaries: SpvTeamSummary[];
  trend: SpvDayPoint[];
  pendingTodos: Todo[];
  today: string;
  nowTimeText: string;
  isPastDeadline: boolean;
  period: Period | null;
}): Insight[] {
  const insights: Insight[] = [];
  const nowIso = new Date().toISOString();
  const periodStart = period?.start_date ?? today;
  const coverage = {
    from: periodStart,
    to: today,
    members: stats.length,
    source: "Data telemetri operasional Supabase (live)",
  };

  // 1. Insight: Anggota dengan Disiplin di bawah 80%
  const lowDiscipline = stats.filter((s) => s.expected > 0 && s.discipline < 80);
  if (lowDiscipline.length > 0) {
    const names = lowDiscipline.map((s) => s.nickname).join(", ");
    insights.push({
      id: "insight-disiplin-rendah",
      severity: "bad",
      title: `Disiplin ${names} perlu perhatian`,
      hint: `Terdapat ${lowDiscipline.length} anggota dengan kedisiplinan < 80%`,
      category: "Kepatuhan & Laporan Harian",
      generatedAt: nowIso,
      coverage,
      interpretationSource: "contoh-manual",
      summary: `Tercatat ${lowDiscipline.length} anggota memiliki tingkat kepatuhan laporan harian tepat waktu di bawah ambang batas standar (80%).`,
      whyItMatters:
        "Keterlambatan atau ketiadaan laporan menghambat monitoring to-do harian dan evaluasi KPI berkala.",
      facts: lowDiscipline.map((s) => ({
        label: s.nickname,
        value: `${s.discipline}%`,
        sub: `${s.onTime} tepat dari ${s.expected} hari kerja`,
      })),
      affected: lowDiscipline.map((s) => s.nickname),
      patterns: [
        "Keterlambatan terjadi berulang pada hari-hari kerja tertentu.",
        "Pelaporan sering dikirim setelah batas toleransi 16:30 WIB.",
      ],
      hypotheses: [
        "Beban kerja di sore hari padat sehingga terlambat menyelesaikan to-do summary.",
        "Perlu pengingat otomatis pada pukul 16:00 WIB.",
      ],
      actions: [
        "Lakukan konfirmasi kendala operasional langsung kepada anggota terkait.",
        "Pastikan to-do telah diperbarui sebelum jam 16:00 WIB.",
      ],
      evidenceVisualization: {
        kind: "reporting_timeline",
        userIds: lowDiscipline.map((s) => s.id),
      },
      chart: { kind: "reports", userIds: lowDiscipline.map((s) => s.id) },
      comparison: null,
    });
  }

  // 2. Insight: Status Laporan Hari Ini (Belum Lapor / Terlambat)
  if (summary.missingToday > 0) {
    const unsubmitted = stats.filter((s) => !s.todayReport && !s.absentToday);
    const unsubmittedNames = unsubmitted.map((s) => s.nickname).join(", ");
    // Tercatat sakit/izin/cuti: tidak dihitung belum lapor, disebut terpisah.
    const absentNames = stats.filter((s) => !s.todayReport && s.absentToday).map((s) => s.nickname);
    insights.push({
      id: "insight-laporan-hari-ini",
      severity: isPastDeadline ? "bad" : "warn",
      title: isPastDeadline
        ? `${summary.missingToday} anggota belum melapor (lewat 16:30 WIB)`
        : `${summary.missingToday} anggota belum mengirim laporan`,
      hint: isPastDeadline ? "Batas 16:30 WIB telah terlewati" : "Waktu tersisa sebelum batas 16:30 WIB",
      category: "Monitoring Harian",
      generatedAt: nowIso,
      coverage,
      interpretationSource: "contoh-manual",
      summary: isPastDeadline
        ? `Hingga ${nowTimeText}, ${summary.missingToday} anggota belum mengirimkan laporan harian (${unsubmittedNames}).`
        : `Terdapat ${summary.missingToday} anggota yang belum mengirimkan laporan (${unsubmittedNames}).`,
      whyItMatters:
        "Laporan yang tidak terkirim tepat waktu akan mempengaruhi skor kedisiplinan harian.",
      facts: [
        { label: "Belum lapor", value: `${summary.missingToday} orang` },
        { label: "Sudah lapor", value: `${summary.sent} orang` },
        { label: "Tepat waktu", value: `${summary.onTimeToday} orang` },
        ...(absentNames.length ? [{ label: "Tidak masuk", value: `${absentNames.length} orang` }] : []),
      ],
      affected: unsubmitted.map((s) => s.nickname),
      patterns: [
        `Waktu pemantauan saat ini: ${nowTimeText}.`,
        isPastDeadline ? "Melewati batas toleransi resmi 16:30 WIB." : "Masih dalam rentang waktu toleransi.",
      ],
      hypotheses: ["Pekerjaan hari ini belum selesai atau lupa menekan tombol kirim laporan."],
      actions: ["Kirimkan pemberitahuan pengingat cepat kepada anggota yang belum lapor."],
      evidenceVisualization: {
        kind: "reporting_timeline",
        userIds: unsubmitted.map((s) => s.id),
      },
      chart: { kind: "reports", userIds: unsubmitted.map((s) => s.id) },
      comparison: null,
    });
  }

  // 3. Insight: Antrean Persetujuan (Menunggu ACC)
  if (pendingTodos.length > 0) {
    insights.push({
      id: "insight-antrean-acc",
      severity: pendingTodos.length >= 5 ? "bad" : "warn",
      title: `${pendingTodos.length} to-do menunggu persetujuan (ACC)`,
      hint: "Perlu verifikasi dari SPV/Leader",
      category: "Alur Persetujuan & Output",
      generatedAt: nowIso,
      coverage,
      interpretationSource: "contoh-manual",
      summary: `Terdapat ${pendingTodos.length} item pekerjaan yang telah diselesaikan oleh anggota dan saat ini menunggu verifikasi persetujuan (ACC).`,
      whyItMatters:
        "Output yang belum di-ACC belum dapat diakui secara resmi dalam realisasi target KPI mingguan/bulanan.",
      facts: [
        { label: "Total menunggu ACC", value: `${pendingTodos.length} tugas` },
        { label: "Total output periode", value: `${summary.outputs} tugas` },
        { label: "Telah di-ACC", value: `${summary.approved} tugas` },
      ],
      affected: [...new Set(pendingTodos.map((p) => p.user_id))],
      patterns: ["Antrean bertambah saat anggota menyelesaikan output di akhir jam kerja."],
      hypotheses: ["SPV/Leader belum sempat meninjau hasil pekerjaan yang dikirimkan."],
      actions: ["Buka menu atau modal ACC untuk memeriksa dan menyetujui output anggota."],
      evidenceVisualization: { kind: "workflow_bottleneck", metric: "approval" },
      chart: { kind: "approval" },
      comparison: null,
    });
  }

  // 4. Insight: Perbandingan Disiplin Antara Tim
  if (teamSummaries.length >= 2) {
    const compItems = teamSummaries.map((ts) => ({
      id: ts.team.id,
      name: ts.team.name,
      value: ts.summary.discipline,
      sub: `${ts.summary.members} anggota`,
    }));
    const benchmark = Math.round(summary.discipline);
    const sorted = [...compItems].sort((a, b) => b.value - a.value);
    const top = sorted[0];
    const btm = sorted[sorted.length - 1];
    const diff = top.value - btm.value;

    if (diff > 5) {
      insights.push({
        id: "insight-perbandingan-tim",
        severity: "info",
        title: `Selisih disiplin antar tim sebesar ${diff} pp`,
        hint: `${top.name} unggul (${top.value}% vs ${btm.value}%)`,
        category: "Perbandingan Tim",
        generatedAt: nowIso,
        coverage,
        interpretationSource: "contoh-manual",
        summary: `Terdapat selisih ${diff} poin persentase kedisiplinan antara ${top.name} (${top.value}%) dan ${btm.name} (${btm.value}%).`,
        whyItMatters: "Konsistensi antar divisi mencerminkan efektivitas pembagian ritme kerja tim.",
        facts: [
          { label: top.name, value: `${top.value}%`, sub: "Skor disiplin" },
          { label: btm.name, value: `${btm.value}%`, sub: "Skor disiplin" },
          { label: "Benchmark gabungan", value: `${benchmark}%`, sub: "Rata-rata tim" },
        ],
        horizontalComparison: { items: compItems, benchmark },
        affected: [top.name, btm.name],
        patterns: [`${top.name} memiliki kepatuhan lebih tinggi dalam pelaporan tepat waktu.`],
        hypotheses: ["Jadwal jam kerja atau dinamika operasional divisi mempengaruhi waktu pengiriman laporan."],
        actions: ["Terapkan praktik baik dari tim unggulan ke tim yang memerlukan peningkatan."],
        evidenceVisualization: {
          kind: "horizontal_comparison",
          items: compItems,
          benchmark,
        },
        chart: { kind: "todo" },
        comparison: null,
      });
    }
  }

  // 5. Default Fallback Insight jika semua metrik sangat baik
  if (insights.length === 0) {
    insights.push({
      id: "insight-kinerja-optimal",
      severity: "info",
      title: "Kinerja tim berjalan optimal",
      hint: "Kepatuhan laporan & to-do memenuhi standar",
      category: "Kinerja Umum",
      generatedAt: nowIso,
      coverage,
      interpretationSource: "contoh-manual",
      summary: "Seluruh metrik kedisiplinan dan pelaporan harian berada dalam kondisi baik dan memenuhi target.",
      whyItMatters: "Stabilitas operasional mendukung ketercapaian target KPI periode berjalan.",
      facts: [
        { label: "Disiplin tim", value: `${summary.discipline}%` },
        { label: "Laporan terkirim", value: `${summary.sent}/${summary.members}` },
        { label: "Output selesai", value: `${summary.outputs}` },
      ],
      affected: [],
      patterns: ["Anggota mengirim laporan tepat waktu secara konsisten."],
      hypotheses: ["Alur kerja dan manajemen waktu tim terkoordinasi dengan sangat baik."],
      actions: ["Pertahankan ritme kerja dan berikan apresiasi kepada anggota tim."],
      evidenceVisualization: { kind: "none" },
      chart: { kind: "todo" },
      comparison: null,
    });
  }

  return insights;
}
