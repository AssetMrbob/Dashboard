import type { StaffInsight, StaffKpiProgress, StaffPersonalSummary } from "./staff-types";
import type { DailyReport, Todo } from "@/lib/types";

/**
 * Menghasilkan wawasan personal deterministik untuk staf/anggota tim.
 * Hanya bersumber dari data tugas, target, dan laporan terverifikasi.
 */
export function generateStaffInsights(params: {
  today: string;
  nowTime: string;
  isPastDeadline: boolean;
  todayReport: DailyReport | null;
  /** Tercatat sakit/izin/cuti hari ini: tidak diingatkan soal laporan. */
  absentToday?: string | null;
  summary: StaffPersonalSummary;
  todayTodos: Todo[];
  upcomingDeadlines: Todo[];
  pendingOutputs: Todo[];
  kpiProgress: StaffKpiProgress[];
}): StaffInsight[] {
  const {
    today,
    isPastDeadline,
    todayReport,
    absentToday,
    summary,
    todayTodos,
    upcomingDeadlines,
    pendingOutputs,
    kpiProgress,
  } = params;

  const items: StaffInsight[] = [];

  // 1. Status Laporan Harian & Batas Waktu
  if (!todayReport && !absentToday) {
    if (isPastDeadline) {
      items.push({
        id: "staff-report-late",
        title: "Laporan Hari Ini Belum Terkirim",
        desc: "Waktu telah melewati batas toleransi resmi 16:30 WIB. Segera kirim laporan agar tidak tercatat sebagai hari kosong.",
        severity: "bad",
        tag: "Disiplin Laporan",
        actionHref: "/laporan",
        actionLabel: "Buka Laporan Harian",
      });
    } else {
      items.push({
        id: "staff-report-pending",
        title: "Ingat Kirim Laporan Sebelum 16:30 WIB",
        desc: `${summary.todayDone} dari ${summary.todayTotal} to-do telah tuntas. Pastikan mengirim laporan tepat waktu sore ini.`,
        severity: "info",
        metric: `${summary.todayDone}/${summary.todayTotal} Selesai`,
        tag: "Jadwal Kerja",
        actionHref: "/laporan",
        actionLabel: "Buka Laporan Harian",
      });
    }
  }

  // 2. Output Perlu Revisi / Ditolak
  const rejected = pendingOutputs.filter((t) => t.approval === "ditolak");
  if (rejected.length > 0) {
    items.push({
      id: "staff-rejected-output",
      title: `${rejected.length} Output Perlu Revisi`,
      desc: `Terdapat ${rejected.length} karya atau to-do output yang ditolak oleh Leader dan memerlukan revisi segera.`,
      severity: "bad",
      metric: `${rejected.length} Revisi`,
      tag: "Kualitas Output",
      actionHref: "/todo",
      actionLabel: "Lihat To-do",
    });
  }

  // 3. Sisa Target KPI yang Masih Berjalan
  const laggingKpi = kpiProgress.filter(
    (k) => k.status === "kurang" || (k.status === "berjalan" && k.remaining > 0)
  );
  if (laggingKpi.length > 0) {
    const topLag = laggingKpi[0];
    items.push({
      id: `staff-kpi-gap-${topLag.indicatorId}`,
      title: `Sisa Target: ${topLag.name}`,
      desc: `Masih memerlukan ${new Intl.NumberFormat("id-ID").format(topLag.remaining)} ${topLag.unit} lagi untuk mencapai target ${new Intl.NumberFormat("id-ID").format(topLag.target)} ${topLag.unit}.`,
      severity: "warn",
      metric: `${topLag.progressPct}% tercapai`,
      tag: "Target KPI",
      actionHref: "/target-kpi",
      actionLabel: "Detail Target",
    });
  }

  // 4. Tenggat Waktu Mendekat (Upcoming Deadlines)
  const urgentDeadlines = upcomingDeadlines.filter(
    (t) => !t.done && t.deadline && (t.deadline === today || t.deadline <= today)
  );
  if (urgentDeadlines.length > 0) {
    items.push({
      id: "staff-urgent-deadlines",
      title: `${urgentDeadlines.length} Tugas Jatuh Tempo Hari Ini`,
      desc: `Tugas "${urgentDeadlines[0].title}"${urgentDeadlines.length > 1 ? ` dan ${urgentDeadlines.length - 1} tugas lainnya` : ""} memiliki batas tenggat hari ini.`,
      severity: "warn",
      metric: `${urgentDeadlines.length} Jatuh Tempo`,
      tag: "Tenggat Waktu",
      actionHref: "/todo",
      actionLabel: "Buka To-do",
    });
  }

  // 5. Output Menunggu Persetujuan (Pending Approvals)
  const waitingApproval = pendingOutputs.filter((t) => t.approval === "menunggu");
  if (waitingApproval.length > 0) {
    items.push({
      id: "staff-waiting-acc",
      title: `${waitingApproval.length} Output Menunggu Review Leader`,
      desc: "Tugas telah diselesaikan dan sedang dalam antrean persetujuan/ACC oleh Leader.",
      severity: "info",
      metric: `${waitingApproval.length} Menunggu`,
      tag: "Proses ACC",
    });
  }

  return items;
}
