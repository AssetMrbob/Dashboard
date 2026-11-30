/**
 * Model Insight Performa. Siap untuk integrasi Gemini nanti:
 * - facts / patterns / comparison: dihitung dari logika deterministik (bukan AI).
 * - summary / whyItMatters / hypotheses / actions: INTERPRETASI. Di prototipe ini ditulis manual
 *   sebagai contoh dan diberi label; nanti diisi Gemini dari data terverifikasi yang sama.
 */
import { ELAPSED, MEMBERS, NOW_ISO, PERIOD, REPORTS, TODAY } from "./fixtures";
import { ALL, OUTPUTS, PENDING, STATS, TEAM_SUMMARY, dayLabel, trend } from "./stats";

export type Insight = {
  id: string; title: string; hint: string; severity: "bad" | "warn" | "info";
  generatedAt: string; coverage: { from: string; to: string; members: number; source: string };
  interpretationSource: "contoh-manual" | "gemini";
  summary: string; whyItMatters: string;
  facts: { label: string; value: string }[];
  comparison: { label: string; before: string; after: string } | null;
  affected: string[];
  patterns: string[];
  hypotheses: string[];
  actions: string[];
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
    generatedAt: NOW_ISO, coverage, interpretationSource: "contoh-manual",
    summary: `${weak.length} anggota menurunkan rata-rata disiplin tim. Keduanya juga belum lapor hari ini.`,
    whyItMatters: "Laporan harian adalah dasar skor disiplin dan bukti kerja di KPI. Hari tanpa laporan tidak bisa dipulihkan setelah periode ditutup.",
    facts: weak.flatMap((s) => [
      { label: `${s.profile.nickname} · disiplin`, value: `${s.discipline}% (${s.onTime} tepat dari ${s.expected} hari wajib)` },
      { label: `${s.profile.nickname} · kosong / terlambat`, value: `${count(s.profile.id, closedDays, (o) => o === null)} hari / ${count(s.profile.id, closedDays, (o) => o === false)} hari` },
    ]).concat([{ label: "Rata-rata disiplin tim", value: `${ALL.discipline}%` }]),
    comparison: {
      label: `Laporan tepat waktu ${weakNames}`,
      before: `${dayLabel(firstHalf[0], { day: "numeric", month: "short" })}–${dayLabel(firstHalf[firstHalf.length - 1], { day: "numeric", month: "short" })}: ${weak.map((s) => count(s.profile.id, firstHalf, (o) => o === true)).join(" & ")} dari ${firstHalf.length} hari`,
      after: `${dayLabel(secondHalf[0], { day: "numeric", month: "short" })}–${dayLabel(secondHalf[secondHalf.length - 1], { day: "numeric", month: "short" })}: ${weak.map((s) => count(s.profile.id, secondHalf, (o) => o === true)).join(" & ")} dari ${secondHalf.length} hari`,
    },
    affected: weak.map((s) => s.profile.id),
    patterns: [emptyOverlapText()],
    hypotheses: [
      "Beban to-do sore hari membuat laporan tertunda lalu terlupa.",
      "Belum ada pengingat pribadi sebelum batas 16.30.",
    ],
    actions: [
      `Bicara singkat dengan ${weakNames} minggu ini untuk mencari kendalanya.`,
      "Pasang pengingat pukul 16.00 untuk anggota dengan disiplin di bawah 80%.",
      "Pantau kembali di kalender disiplin pada akhir minggu.",
    ],
    chart: { kind: "reports", userIds: weak.map((s) => s.profile.id) },
  },
  {
    id: "acc-tertahan", severity: "warn", title: "Output tertahan di ACC", hint: `${PENDING.length} to-do menunggu tinjauan`,
    generatedAt: NOW_ISO, coverage, interpretationSource: "contoh-manual",
    summary: `${PENDING.length} output selesai belum ditinjau, terlama ${Math.max(...waitHours)} jam.`,
    whyItMatters: "Output yang belum di-ACC belum dihitung sebagai output disetujui, sehingga rasio ACC tim terlihat lebih rendah dari kerja sebenarnya.",
    facts: [
      { label: "Menunggu ACC", value: `${PENDING.length} to-do` },
      { label: "Lama menunggu", value: waitHours.map((h) => `${h} jam`).join(", ") },
      { label: "Output periode ini", value: `${ALL.outputs} (di-ACC ${ALL.approved})` },
      { label: "Rasio ACC", value: `${accRate}%` },
      ...TEAM_SUMMARY.map((ts) => ({ label: `Rasio ACC ${ts.team.name}`, value: `${ts.outputs ? Math.round((ts.approved / ts.outputs) * 100) : 0}% (${ts.approved}/${ts.outputs})` })),
    ],
    comparison: null,
    affected: [...new Set(PENDING.map((p) => p.user_id))],
    patterns: [`Antrean berasal dari ${[...new Set(PENDING.map((p) => p.date))].length} hari kerja terakhir: ${[...new Set(PENDING.map((p) => dayLabel(p.date, { day: "numeric", month: "short" })))].join(", ")}.`],
    hypotheses: ["Waktu tinjau leader terpakai untuk QC konten lain di akhir periode."],
    actions: ["Tinjau antrean ACC hari ini.", "Sisihkan waktu tinjau tetap setiap sore."],
    chart: { kind: "approval" },
  },
  {
    id: "rekor-todo", severity: "info", title: "Hari ini rekor to-do periode", hint: "Ulangi pola kerjanya",
    generatedAt: NOW_ISO, coverage, interpretationSource: "contoh-manual",
    summary: `${todayDone} to-do selesai hari ini, tertinggi sejak periode dimulai.`,
    whyItMatters: "Hari dengan hasil tertinggi memberi petunjuk cara kerja yang bisa diulang tim.",
    facts: [
      { label: "Hari ini", value: `${todayDone} selesai dari ${t[t.length - 1].total}` },
      { label: "Rata-rata harian periode", value: `${fmt(avg)}` },
      { label: "Tertinggi sebelumnya", value: `${prevMax.done} (${dayLabel(prevMax.day, { day: "numeric", month: "short" })})` },
    ],
    comparison: { label: "To-do selesai", before: `Rata-rata ${fmt(avg)} per hari`, after: `Hari ini ${todayDone}` },
    affected: STATS.filter((s) => s.todayTotal && s.todayDone === s.todayTotal).map((s) => s.profile.id),
    patterns: [`${STATS.filter((s) => s.todayTotal && s.todayDone === s.todayTotal).length} anggota menuntaskan semua to-do hari ini.`],
    hypotheses: ["To-do hari ini lebih kecil dan jelas ukurannya."],
    actions: ["Tanyakan di laporan apa yang membuat hari ini lancar.", "Pakai pola pembagian to-do yang sama besok."],
    chart: { kind: "todo" },
  },
];

export const pendingWaitHours = (doneAt: string) => Math.round((new Date(NOW_ISO).getTime() - new Date(doneAt).getTime()) / 36e5);
export { OUTPUTS };
