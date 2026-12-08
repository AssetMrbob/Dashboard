import type { Insight } from "@/components/spv3/insights";
import type { SpvMemberStat, SpvSummary } from "@/lib/spv-live-types";
import type { Team, Todo } from "@/lib/types";

/**
 * Menghasilkan wawasan operasional deterministik khusus tingkat Leader Tim.
 * Hanya bersumber dari telemetri terverifikasi, tanpa rekayasa AI.
 */
export function generateLeaderInsights(params: {
  team: Team;
  summary: SpvSummary;
  members: SpvMemberStat[];
  pending: Todo[];
  isPastDeadline: boolean;
  today: string;
  startDate: string;
}): Insight[] {
  const { team, summary, members, pending, isPastDeadline, today, startDate } = params;
  const items: Insight[] = [];
  const nowIso = new Date().toISOString();
  const coverage = {
    from: startDate,
    to: today,
    members: members.length,
    source: `Telemetri Operasional Tim ${team.name}`,
  };

  // 1. Kedisiplinan Rendah (< 80%) di Tim Ini
  const lowDiscipline = members.filter((m) => m.expected > 0 && m.discipline < 80);
  if (lowDiscipline.length > 0) {
    const names = lowDiscipline.map((m) => m.nickname).join(", ");
    items.push({
      id: `lead-disc-${team.slug}`,
      title: `${lowDiscipline.length} Anggota Kedisiplinan < 80%`,
      hint: `${names} di bawah standar 80%`,
      severity: "bad",
      generatedAt: nowIso,
      coverage,
      interpretationSource: "contoh-manual",
      category: "Kepatuhan & Laporan Harian",
      summary: `Tercatat ${lowDiscipline.length} anggota (${names}) memiliki tingkat kepatuhan pelaporan harian tepat waktu di bawah 80%.`,
      whyItMatters: "Kepatuhan pelaporan tepat waktu diperlukan agar evaluasi to-do harian berjalan transparan.",
      facts: lowDiscipline.map((s) => ({
        label: s.nickname,
        value: `${s.discipline}%`,
        sub: `${s.onTime} tepat dari ${s.expected} hari kerja`,
      })),
      affected: lowDiscipline.map((s) => s.nickname),
      patterns: ["Keterlambatan jam lapor berulang melewati pukul 16:30 WIB."],
      hypotheses: ["Pekerjaan harian selesai terlalu larut atau lupa mengisi form laporan tepat waktu."],
      actions: ["Ingatkan anggota untuk mengirim draft laporan sebelum pukul 16:30 WIB."],
      evidenceVisualization: { kind: "reporting_timeline", userIds: lowDiscipline.map((s) => s.id) },
      chart: { kind: "reports", userIds: lowDiscipline.map((s) => s.id) },
      comparison: null,
    });
  }

  // 2. Laporan Hari Ini yang Belum Terkirim
  const missingToday = members.filter((m) => !m.todayReport && !m.absentToday);
  if (missingToday.length > 0) {
    const names = missingToday.map((m) => m.nickname).join(", ");
    items.push({
      id: `lead-rep-${team.slug}`,
      title: `${missingToday.length} Laporan Belum Masuk`,
      hint: isPastDeadline ? "Telah melewati batas 16:30 WIB" : "Menunggu pengiriman sebelum 16:30 WIB",
      severity: isPastDeadline ? "bad" : "warn",
      generatedAt: nowIso,
      coverage,
      interpretationSource: "contoh-manual",
      category: "Laporan Harian",
      summary: isPastDeadline
        ? `Batas waktu 16:30 WIB telah lewat. Anggota yang belum mengirim laporan: ${names}.`
        : `Masih ada ${missingToday.length} anggota (${names}) yang belum mengirim laporan hari ini.`,
      whyItMatters: "Laporan harian menjadi rekaman resmi capaian kerja harian tim.",
      facts: [
        { label: "Terkirim", value: `${summary.sent}/${summary.members}` },
        { label: "Belum Masuk", value: String(missingToday.length) },
      ],
      affected: missingToday.map((s) => s.nickname),
      patterns: [isPastDeadline ? "Laporan belum dikirim setelah jam batas." : "Anggota masih dalam proses pengerjaan to-do."],
      hypotheses: ["Perlu konfirmasi apakah to-do hari ini sudah selesai atau ada kendala lapangan."],
      actions: ["Hubungi anggota yang bersangkutan untuk segera mengirimkan laporan."],
      evidenceVisualization: { kind: "reporting_timeline", userIds: missingToday.map((s) => s.id) },
      chart: { kind: "reports", userIds: missingToday.map((s) => s.id) },
      comparison: null,
    });
  }

  // 3. Antrean Persetujuan (Pending Approvals)
  if (pending.length > 0) {
    items.push({
      id: `lead-acc-${team.slug}`,
      title: `${pending.length} Output Menunggu ACC`,
      hint: "Perlu ditinjau oleh Leader tim",
      severity: pending.length >= 3 ? "warn" : "info",
      generatedAt: nowIso,
      coverage,
      interpretationSource: "contoh-manual",
      category: "Validasi Output",
      summary: `Terdapat ${pending.length} to-do output yang telah selesai dikerjakan anggota dan saat ini menunggu persetujuan/ACC.`,
      whyItMatters: "Output yang belum disetujui belum dapat dihitung penuh sebagai realisasi KPI valid.",
      facts: [
        { label: "Menunggu ACC", value: String(pending.length) },
        { label: "Output Disetujui", value: String(summary.approved) },
      ],
      affected: Array.from(new Set(pending.map((t) => t.user_id))),
      patterns: ["Antrean bertambah saat anggota menyelesaikan output di akhir jam kerja."],
      hypotheses: ["Leader belum sempat meninjau hasil karya atau materi yang diajukan."],
      actions: ["Buka dialog Menunggu ACC untuk memeriksa dan memberikan persetujuan atau catatan revisi."],
      evidenceVisualization: { kind: "workflow_bottleneck", metric: "approval" },
      chart: { kind: "approval" },
      comparison: null,
    });
  }

  // 4. Produktivitas & Beban Kerja Hari Ini
  const activeWithZeroDone = members.filter(
    (m) => m.todayTotal > 0 && m.todayDone === 0
  );
  if (activeWithZeroDone.length > 0) {
    items.push({
      id: `lead-workload-${team.slug}`,
      title: `${activeWithZeroDone.length} Anggota Belum Tuntas To-do`,
      hint: "To-do hari ini masih 0% selesai",
      severity: isPastDeadline ? "warn" : "info",
      generatedAt: nowIso,
      coverage,
      interpretationSource: "contoh-manual",
      category: "Beban Kerja",
      summary: `${activeWithZeroDone
        .map((m) => m.nickname)
        .join(", ")} memiliki to-do terjadwal hari ini namun belum ada yang ditandai tuntas.`,
      whyItMatters: "To-do yang tidak selesai berpotensi terbawa (carry over) atau menunda jadwal konten.",
      facts: [
        { label: "Anggota Terkendala", value: String(activeWithZeroDone.length) },
        { label: "Progres Tim Hari Ini", value: `${summary.todayDone}/${summary.todayTotal}` },
      ],
      affected: activeWithZeroDone.map((m) => m.nickname),
      patterns: ["Pekerjaan berbobot besar memerlukan waktu pengerjaan lebih dari satu hari."],
      hypotheses: ["Anggota sedang fokus pada satu tugas kompleks atau menunggu bahan dari pihak luar."],
      actions: ["Tinjau detail to-do anggota untuk melihat kendala yang dilaporkan."],
      evidenceVisualization: { kind: "line_trend", metric: "todo" },
      chart: { kind: "todo" },
      comparison: null,
    });
  }

  return items;
}
