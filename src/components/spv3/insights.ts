/**
 * Model Insight Performa. Siap untuk integrasi Gemini nanti:
 * - facts / patterns / comparison: dihitung dari logika deterministik (bukan AI).
 * - summary / whyItMatters / hypotheses / actions: INTERPRETASI. Di prototipe ini ditulis manual
 *   sebagai contoh dan diberi label; nanti diisi Gemini dari data terverifikasi yang sama.
 */
import { ELAPSED, MEMBERS, NOW_ISO, PERIOD, REPORTS, TODAY } from "./fixtures";
import { ALL, OUTPUTS, PENDING, STATS, TEAM_SUMMARY, dayLabel, trend } from "./stats";

export type InsightVisualizationKind =
  | "reporting_timeline"
  | "line_trend"
  | "horizontal_comparison"
  | "target_progress"
  | "workflow_bottleneck"
  | "ranked_content"
  | "evidence_table"
  | "metric_summary"
  | "none";

export type InsightEvidenceVisualization =
  | { kind: "reporting_timeline"; userIds: string[] }
  | { kind: "line_trend"; metric: "todo" }
  | { kind: "workflow_bottleneck"; metric: "approval" }
  | { kind: "horizontal_comparison"; items: { id?: string; name: string; value: number; sub: string; isBenchmark?: boolean }[]; benchmark?: number }
  | { kind: "target_progress"; current: number; target: number }
  | { kind: "ranked_content" }
  | { kind: "evidence_table" }
  | { kind: "metric_summary" }
  | { kind: "none" };

export type Insight = {
  id: string; title: string; hint: string; severity: "bad" | "warn" | "info";
  generatedAt: string; coverage: { from: string; to: string; members: number; source: string };
  interpretationSource: "contoh-manual" | "gemini";
  category: string;
  summary: string; whyItMatters: string;
  facts: { label: string; value: string; sub?: string }[];
  horizontalComparison?: { items: { id?: string; name: string; value: number; sub: string; isBenchmark?: boolean }[]; benchmark: number } | null;
  comparison: { label: string; before: string; after: string } | null;
  affected: string[];
  patterns: string[];
  hypotheses: string[];
  actions: string[];
  evidenceVisualization: InsightEvidenceVisualization;
  /** Properti lama untuk kompatibilitas */
  chart: { kind: "reports"; userIds: string[] } | { kind: "todo" } | { kind: "approval" };
};

const half = Math.floor(ELAPSED.length / 2);
const firstHalf = ELAPSED.slice(0, half), secondHalf = ELAPSED.slice(half).filter((d) => d < TODAY);
const count = (uid: string, days: string[], f: (on: boolean | null) => boolean) =>
  days.filter((d) => { const r = REPORTS.find((x) => x.user_id === uid && x.date === d); return f(r ? r.on_time : null); }).length;

const weak = STATS.filter((s) => s.discipline < 80).sort((a, b) => a.discipline - b.discipline);
const weakNames = weak.map((s) => s.profile.nickname.replace("Anggota ", "")).join(" dan ");
const closedDays = ELAPSED.filter((d) => d < TODAY);

const t = trend();
const todayDone = t[t.length - 1].done;
const prev = t.slice(0, -1);
const prevMax = prev.reduce((a, b) => (b.done > a.done ? b : a));
const avg = Math.round((t.reduce((a, b) => a + b.done, 0) / t.length) * 10) / 10;
const accRate = Math.round((ALL.approved / ALL.outputs) * 100);
const waitHours = PENDING.map((p) => Math.round((new Date(NOW_ISO).getTime() - new Date(p.done_at!).getTime()) / 36e5));
function emptyOverlapText() {
  const sets = weak.map((s) => closedDays.filter((d) => !REPORTS.some((r) => r.user_id === s.profile.id && r.date === d)));
  const shared = sets.length > 1 ? sets[0].filter((d) => sets.slice(1).every((x) => x.includes(d))) : [];
  return shared.length
    ? `Ada ${shared.length} hari kosong bersamaan: ${shared.map((d) => dayLabel(d, { day: "numeric", month: "short" })).join(", ")}.`
    : `Hari kosong ${weakNames} tidak pernah jatuh di tanggal yang sama.`;
}
const fmt = (n: number) => n.toLocaleString("id-ID");

const coverage = { from: PERIOD.start_date, to: TODAY, members: MEMBERS.length, source: "To-do, laporan harian, persetujuan (DATA CONTOH)" };

export const INSIGHTS: Insight[] = [
  {
    id: "laporan-kosong", severity: "bad", title: `Laporan ${weakNames} sering kosong`, hint: "Disiplin di bawah 80%",
    category: "Disiplin & Kepatuhan Laporan",
    generatedAt: NOW_ISO, coverage, interpretationSource: "contoh-manual",
    summary: `${weak.length} anggota menurunkan rata-rata disiplin tim. Keduanya juga belum lapor hari ini.`,
    whyItMatters: "Laporan harian adalah dasar skor disiplin dan bukti kerja di KPI. Hari tanpa laporan tidak bisa dipulihkan setelah periode ditutup.",
    facts: weak.map((s) => ({
      label: `${s.profile.nickname} · Disiplin`,
      value: `${s.discipline}%`,
      sub: `${s.onTime} tepat · ${count(s.profile.id, closedDays, (o) => o === false)} telat · ${count(s.profile.id, ELAPSED, (o) => o === null)} kosong`,
    })).concat([{
      label: "Rata-rata Disiplin Tim",
      value: `${ALL.discipline}%`,
      sub: `Benchmark ${ALL.members} anggota periode 10 Nov – 7 Des`,
    }]),
    horizontalComparison: {
      benchmark: ALL.discipline,
      items: [
        ...weak.map((s) => ({
          id: s.profile.id,
          name: s.profile.nickname,
          value: s.discipline,
          sub: `${s.onTime} tepat dari ${s.expected} hari wajib (${s.expected - s.onTime} telat/kosong)`,
          isBenchmark: false,
        })),
        {
          name: "Rata-rata Tim (Benchmark)",
          value: ALL.discipline,
          sub: `Benchmark seluruh tim Creative Marketing`,
          isBenchmark: true,
        },
      ],
    },
    comparison: {
      label: `Laporan tepat waktu ${weakNames}`,
      before: `${dayLabel(firstHalf[0], { day: "numeric", month: "short" })}–${dayLabel(firstHalf[firstHalf.length - 1], { day: "numeric", month: "short" })}: ${weak.map((s) => count(s.profile.id, firstHalf, (o) => o === true)).join(" & ")} dari ${firstHalf.length} hari`,
      after: `${dayLabel(secondHalf[0], { day: "numeric", month: "short" })}–${dayLabel(secondHalf[secondHalf.length - 1], { day: "numeric", month: "short" })}: ${weak.map((s) => count(s.profile.id, secondHalf, (o) => o === true)).join(" & ")} dari ${secondHalf.length} hari`,
    },
    affected: weak.map((s) => s.profile.id),
    patterns: [
      emptyOverlapText(),
      `Keterlambatan rata-rata terjadi pada rentang pukul 16:35 – 17:05 WIB.`,
      `Tidak ada laporan kosong yang disebabkan oleh hari libur atau cuti tercatat.`
    ],
    hypotheses: [
      "Beban kerja to-do di sore hari membuat penyusunan laporan tertunda hingga melewati batas 16:30 WIB.",
      "Belum ada pengingat pribadi terjadwal pada pukul 16:00 WIB untuk anggota dengan kepatuhan rendah.",
    ],
    actions: [
      `Lakukan 1-on-1 singkat dengan ${weakNames} minggu ini untuk mengidentifikasi hambatan teknis.`,
      "Aktifkan notifikasi pengingat otomatis pada pukul 16:00 WIB bagi anggota dengan disiplin di bawah 80%.",
      "Evaluasi kembali pola pengiriman laporan pada kalender disiplin di akhir minggu.",
    ],
    evidenceVisualization: { kind: "reporting_timeline", userIds: weak.map((s) => s.profile.id) },
    chart: { kind: "reports", userIds: weak.map((s) => s.profile.id) },
  },
  {
    id: "acc-tertahan", severity: "warn", title: "Output tertahan di ACC", hint: `${PENDING.length} to-do menunggu tinjauan`,
    category: "Alur Persetujuan & Hambatan Kerja",
    generatedAt: NOW_ISO, coverage, interpretationSource: "contoh-manual",
    summary: `${PENDING.length} output selesai belum ditinjau, terlama ${Math.max(...waitHours)} jam.`,
    whyItMatters: "Output yang belum di-ACC belum dihitung sebagai output disetujui, sehingga rasio ACC tim terlihat lebih rendah dari kerja sebenarnya.",
    facts: [
      { label: "Menunggu ACC", value: `${PENDING.length}`, sub: "to-do selesai butuh persetujuan" },
      { label: "Rentang Waktu Tunggu", value: `${Math.min(...waitHours)}–${Math.max(...waitHours)} jam`, sub: `terlama ${Math.max(...waitHours)} jam sejak pengajuan` },
      { label: "Output Disetujui", value: `${ALL.approved}`, sub: `dari ${ALL.outputs} total output selesai` },
      { label: "Rasio ACC Tim", value: `${accRate}%`, sub: `target SLA review: 24 jam` },
    ],
    horizontalComparison: null,
    comparison: null,
    affected: [...new Set(PENDING.map((p) => p.user_id))],
    patterns: [`Antrean berasal dari ${[...new Set(PENDING.map((p) => p.date))].length} hari kerja terakhir: ${[...new Set(PENDING.map((p) => dayLabel(p.date, { day: "numeric", month: "short" })))].join(", ")}.`],
    hypotheses: ["Waktu tinjau leader terpakai untuk QC konten lain di akhir periode."],
    actions: [
      "Tinjau antrean 4 karya ACC yang tertahan hari ini.",
      "Jadwalkan slot waktu tinjau persetujuan tetap setiap hari kerja pukul 15:30 WIB.",
    ],
    evidenceVisualization: { kind: "workflow_bottleneck", metric: "approval" },
    chart: { kind: "approval" },
  },
  {
    id: "rekor-todo", severity: "info", title: "Hari ini rekor to-do periode", hint: "Ulangi pola kerjanya",
    category: "Produktivitas & Tren Harian",
    generatedAt: NOW_ISO, coverage, interpretationSource: "contoh-manual",
    summary: `${todayDone} to-do selesai hari ini, tertinggi sejak periode dimulai.`,
    whyItMatters: "Hari dengan hasil tertinggi memberi petunjuk cara kerja yang bisa diulang tim.",
    facts: [
      { label: "Selesai Hari Ini", value: `${todayDone}`, sub: `dari ${t[t.length - 1].total} to-do terencana` },
      { label: "Rata-rata Periode", value: `${fmt(avg)}`, sub: "to-do selesai per hari kerja" },
      { label: "Rekor Sebelumnya", value: `${prevMax.done}`, sub: `tercatat pada ${dayLabel(prevMax.day, { day: "numeric", month: "short" })}` },
    ],
    horizontalComparison: null,
    comparison: { label: "To-do selesai", before: `Rata-rata ${fmt(avg)} per hari`, after: `Hari ini ${todayDone}` },
    affected: STATS.filter((s) => s.todayTotal && s.todayDone === s.todayTotal).map((s) => s.profile.id),
    patterns: [`${STATS.filter((s) => s.todayTotal && s.todayDone === s.todayTotal).length} anggota menuntaskan semua to-do hari ini.`],
    hypotheses: ["To-do hari ini dipecah menjadi task-task lebih kecil dan memiliki definisi selesai yang jelas."],
    actions: [
      "Tanyakan di laporan harian apa yang membuat eksekusi hari ini sangat lancar.",
      "Gunakan ukuran pembagian to-do yang sama untuk sprint besok.",
    ],
    evidenceVisualization: { kind: "line_trend", metric: "todo" },
    chart: { kind: "todo" },
  },
];

// Dihitung dari jam sekarang (bukan tanggal contoh NOW_ISO), tidak pernah minus.
export const pendingWaitHours = (doneAt: string, now: number = Date.now()) => Math.max(0, Math.round((now - new Date(doneAt).getTime()) / 36e5));
export { OUTPUTS };
