/**
 * DATA CONTOH (fixture) untuk prototipe SPV v3.
 * Bentuk datanya mengikuti model data aplikasi (Profile, Todo, DailyReport, KpiIndicator, KpiRealisasi, QC).
 * Tidak ada data asli, tidak ada panggilan database. Semua angka dihasilkan tetap (deterministik).
 */
import type { DailyReport, KpiIndicator, KpiRealisasi, Profile, Team, Todo } from "@/lib/types";
import type { QcJenis, QcStatus } from "@/lib/qc";
import { workdaysBetween } from "@/lib/date";

export const FIXTURE_LABEL = "DATA CONTOH";
export const TODAY = "2026-11-30";
export const NOW_ISO = "2026-11-30T16:45:00+07:00";
export const PERIOD = { id: "periode-contoh", start_date: "2026-11-10", end_date: "2026-12-07", status: "berjalan" as const };
export const WORKDAYS = workdaysBetween(PERIOD.start_date, PERIOD.end_date);
export const ELAPSED = WORKDAYS.filter((d) => d <= TODAY);
export const DEADLINE_HHMM = "16:30";

export const TEAMS: Team[] = [
  { id: "tim-sosmed", slug: "sosmed", name: "Sosmed", leader_id: "m-a" },
  { id: "tim-marketing", slug: "marketing", name: "Marketing", leader_id: "m-f" },
];

const P = (id: string, nick: string, job: string, team: string): Profile => ({
  id, full_name: `${nick} (contoh)`, nickname: nick, email: `${id}@contoh.invalid`, job_title: job,
  role: "member", team_id: team, fills_daily: true, active: true, avatar_url: null,
});
export const MEMBERS: Profile[] = [
  P("m-a", "Anggota A", "Content Creator", "tim-sosmed"),
  P("m-b", "Anggota B", "Video Editor", "tim-sosmed"),
  P("m-c", "Anggota C", "Desainer Grafis", "tim-sosmed"),
  P("m-d", "Anggota D", "Copywriter", "tim-sosmed"),
  P("m-e", "Anggota E", "Social Media Specialist", "tim-sosmed"),
  P("m-f", "Anggota F", "Marketing Specialist", "tim-marketing"),
  P("m-g", "Anggota G", "Ads Specialist", "tim-marketing"),
  P("m-h", "Anggota H", "Content Planner", "tim-marketing"),
];
export const SPV = { nickname: "Bayu", role: "super_admin" as const };

/* Pola laporan per hari kerja berjalan (15 hari). T tepat, L lambat, K kosong, N belum lapor hari ini. */
const PATTERN: Record<string, string> = {
  "m-a": "TTTTTTTTTTTTTTT", "m-b": "TTTTTTTTLTTTTTT", "m-c": "TTTTTTTTTTTTTTT", "m-d": "TTLTTTKTTLTTKTN",
  "m-e": "TTTTTTTTTKTTTTL", "m-f": "TTTTTTTTTTTTTTT", "m-g": "TTTTTTTTTTLTTTT", "m-h": "TLTTKLTKTTKLTKN",
};

/* Pengacak tetap supaya data selalu sama di setiap muat. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pad = (n: number) => String(n).padStart(2, "0");
const iso = (day: string, min: number) => `${day}T${pad(Math.floor(min / 60))}:${pad(min % 60)}:00+07:00`;

const TITLES: Record<string, string[]> = {
  "m-a": ["Script Reels tips grammar", "Take video Daily English", "Riset tren audio", "Brief konten carousel", "Upload Reels pagi"],
  "m-b": ["Edit Reels testimoni", "Color grading vlog kelas", "Subtitle video Speaking", "Edit teaser program", "Render konten TikTok"],
  "m-c": ["Desain carousel vocabulary", "Thumbnail YouTube", "Desain feed promo", "Banner program Desember", "Revisi desain story"],
  "m-d": ["Naskah Reels pronunciation", "Caption feed minggu ini", "Copy iklan program", "Naskah podcast pendek", "Hook 5 konten TikTok"],
  "m-e": ["Jadwal posting mingguan", "Balas komentar dan DM", "Rekap insight Instagram", "Kolaborasi akun alumni", "Story Q&A peserta"],
  "m-f": ["Brosur program Januari", "Follow up mitra sekolah", "Materi presentasi roadshow", "Copy landing page", "Rekap leads mingguan"],
  "m-g": ["Setup iklan Meta", "Optimasi audiens iklan", "Laporan biaya per lead", "Variasi materi iklan", "Uji A/B judul iklan"],
  "m-h": ["Kalender konten Desember", "Brief kampanye liburan", "Riset kompetitor", "Rencana konten event", "Rapat koordinasi konten"],
};
const OUTPUT_TYPE: Record<string, string> = { "m-a": "Video", "m-b": "Video", "m-c": "Desain", "m-d": "Naskah", "m-e": "Konten", "m-f": "Materi", "m-g": "Iklan", "m-h": "Rencana" };
const QC_TYPE: Record<string, "desain" | "video" | "naskah" | null> = { Video: "video", Desain: "desain", Naskah: "naskah" };

/* To-do selesai per hari (kecuali hari ini) dibagi ke anggota dengan bobot. Hari ini ditetapkan. */
const DAY_DONE = [14, 18, 16, 12, 19, 17, 15, 13, 12, 14, 16, 13, 17, 15];
const WEIGHT = [5, 4, 6, 3, 4, 4, 3, 2];
const TODAY_COUNTS: [number, number][] = [[4, 5], [3, 4], [5, 5], [2, 4], [3, 4], [3, 3], [2, 3], [1, 3]];

function allocate(total: number, weights: number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  const raw = weights.map((w) => (w / sum) * total);
  const base = raw.map(Math.floor);
  let left = total - base.reduce((a, b) => a + b, 0);
  const order = raw.map((r, i) => [r - Math.floor(r), i] as const).sort((a, b) => b[0] - a[0]);
  for (const [, i] of order) { if (left-- <= 0) break; base[i]++; }
  return base;
}

export type FxQc = { status: QcStatus; jenis: QcJenis | null } | null;
export type FxTodo = Todo & { qc: FxQc };

export const TODOS: FxTodo[] = [];
export const REPORTS: DailyReport[] = [];

const NOTES = [
  "Semua to-do utama selesai. Besok lanjut revisi dan jadwal posting.",
  "Fokus produksi konten minggu ini. Rencana besok: rapikan draft dan kirim ke leader.",
  "Sebagian to-do dipindah ke besok karena menunggu bahan dari tim lain.",
  "Hari ini banyak koordinasi. Besok target menyelesaikan dua output tertunda.",
];
const PROBLEMS = ["", "", "", "Bahan foto dari kelas belum dikirim.", "Laptop editing sempat lambat saat render.", "Menunggu ACC revisi dari leader.", "Jadwal shooting bentrok dengan kelas."];

(() => {
  const r = rng(20261130);
  let id = 0;
  ELAPSED.forEach((day, di) => {
    const isToday = day === TODAY;
    const doneAlloc = isToday ? TODAY_COUNTS.map((c) => c[0]) : allocate(DAY_DONE[di], WEIGHT);
    MEMBERS.forEach((m, mi) => {
      const done = doneAlloc[mi];
      const total = isToday ? TODAY_COUNTS[mi][1] : done + Math.floor(r() * 2);
      const titles = TITLES[m.id];
      const dayTodos: FxTodo[] = [];
      for (let k = 0; k < total; k++) {
        const isDone = k < done;
        const doneMin = 9 * 60 + Math.floor(r() * 400);
        const deadlineRoll = r();
        dayTodos.push({
          id: `todo-${++id}`, user_id: m.id, team_id: m.team_id, date: day,
          title: titles[(di + k) % titles.length], notes: "", progress: isDone ? 100 : [0, 30, 60][Math.floor(r() * 3)],
          done: isDone, done_at: isDone ? iso(day, doneMin) : null,
          deadline: deadlineRoll < 0.45 ? day : deadlineRoll < 0.75 ? WORKDAYS[Math.min(WORKDAYS.length - 1, di + 2)] : null,
          output_type: null, category: null, is_idea: false, approval: "tidak_perlu", approved_by: null,
          carried_from: null, start_time: null, sort_order: k, qc: null,
        });
      }
      TODOS.push(...dayTodos);
      const ch = PATTERN[m.id][di];
      if (ch === "T" || ch === "L") {
        const min = isToday && m.id === "m-e" ? 16 * 60 + 41 : ch === "T" ? 15 * 60 + 10 + Math.floor(r() * 79) : 16 * 60 + 31 + Math.floor(r() * 74);
        REPORTS.push({
          id: `lap-${m.id}-${day}`, user_id: m.id, date: day, submitted_at: iso(day, min), on_time: ch === "T",
          notes: NOTES[Math.floor(r() * NOTES.length)], problems: PROBLEMS[Math.floor(r() * PROBLEMS.length)],
          todo_summary: dayTodos.map((t) => ({ title: t.title, done: t.done, progress: t.progress, output_type: t.output_type })),
          extras: {},
        });
      }
    });
  });

  /* 65 to-do selesai jadi output, 9 to-do jadi ide (terpisah dari output). */
  const doneTodos = TODOS.filter((t) => t.done);
  const outputs = doneTodos.filter((_, i) => Math.floor(((i + 1) * 65) / doneTodos.length) > Math.floor((i * 65) / doneTodos.length));
  const recent = outputs.filter((t) => t.date >= ELAPSED[ELAPSED.length - 2]).slice(-4);
  let acc = 0, tolak = 0;
  outputs.forEach((t, i) => {
    t.output_type = OUTPUT_TYPE[t.user_id];
    if (recent.includes(t)) t.approval = "menunggu";
    else if (tolak < 2 && i % 17 === 9) { t.approval = "ditolak"; tolak++; }
    else if (acc < 48) { t.approval = "disetujui"; t.approved_by = "spv"; acc++; }
    else t.approval = "tidak_perlu";
    const qt = QC_TYPE[t.output_type];
    if (qt) {
      t.qc = t.approval === "disetujui" ? { status: "acc", jenis: i % 5 === 0 ? "major" : i % 3 === 0 ? "minor" : "no_revisi" }
        : t.approval === "menunggu" ? { status: "menunggu", jenis: null }
        : t.approval === "ditolak" ? { status: "ditolak", jenis: null } : null;
    }
  });
  TODOS.filter((t) => !t.output_type).filter((_, i) => i % 23 === 4).slice(0, 9).forEach((t) => { t.is_idea = true; t.title = `Ide: ${t.title}`; });
  for (const rep of REPORTS) {
    rep.todo_summary = TODOS.filter((t) => t.user_id === rep.user_id && t.date === rep.date).map((t) => ({ title: t.title, done: t.done, progress: t.progress, output_type: t.output_type }));
  }
})();

/* Target KPI per anggota (contoh) beserta realisasi yang sudah diajukan. */
export const KPI: KpiIndicator[] = MEMBERS.flatMap((m, i) => [
  { id: `kpi-${m.id}-1`, user_id: m.id, period_id: PERIOD.id, sort_order: 1, name: `${OUTPUT_TYPE[m.id]} selesai`, weight: 40, target: 20 + i, unit: "output", direction: "max" as const, source: "otomatis" as const, rule: "" },
  { id: `kpi-${m.id}-2`, user_id: m.id, period_id: PERIOD.id, sort_order: 2, name: "Laporan tepat waktu", weight: 30, target: 95, unit: "%", direction: "max" as const, source: "otomatis" as const, rule: "" },
  { id: `kpi-${m.id}-3`, user_id: m.id, period_id: PERIOD.id, sort_order: 3, name: m.team_id === "tim-sosmed" ? "Penambahan followers" : "Leads masuk", weight: 30, target: m.team_id === "tim-sosmed" ? 200 : 120, unit: "orang", direction: "max" as const, source: "manual" as const, rule: "" },
]);
export const KPI_REAL: KpiRealisasi[] = MEMBERS.map((m, i) => ({
  id: `real-${m.id}`, indicator_id: `kpi-${m.id}-3`, user_id: m.id, nilai: [142, 118, 160, 75, 131, 96, 88, 54][i],
  bukti_url: null, catatan: "", status: i % 3 === 2 ? "diajukan" : "valid", catatan_validasi: "", divalidasi_at: null,
}));
