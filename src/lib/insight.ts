import type { Project, Todo } from "@/lib/types";
import { diffDays } from "@/lib/date";
import { ketepatanWaktu } from "@/lib/skor";

/**
 * Insight & angka ringkas untuk strip KPI di atas halaman.
 * Semua fungsi murni (tanpa akses database) supaya mudah diuji.
 * Kalimat insight sengaja pendek dan menyebut angkanya, bukan hanya warna.
 */
export type Tone = "good" | "info" | "warn" | "bad";
export type Insight = { tone: Tone; text: string };
export type Tile = {
  label: string;
  value: string;
  sub?: string;
  /** 0-100, untuk batang kemajuan. Kosong = tanpa batang. */
  pct?: number;
  /** Teks target, mis. "target 100%". */
  target?: string;
  tone: Tone;
  /** Kata status yang menyertai warna (warna saja tidak cukup). */
  status: string;
};

const ORDER: Record<Tone, number> = { bad: 0, warn: 1, info: 2, good: 3 };
export const sortInsights = (xs: Insight[], max = 5) =>
  [...xs].sort((a, b) => ORDER[a.tone] - ORDER[b.tone]).slice(0, max);

export const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);
export const names = (xs: string[], max = 3) =>
  xs.length <= max ? xs.join(", ") : `${xs.slice(0, max).join(", ")} dan ${xs.length - max} lainnya`;

/** Tanggal WIB (YYYY-MM-DD) dari cap waktu ISO. */
export const wibDay = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });

/** Nada menurut persen capaian terhadap target (default target 100). */
export function toneByPct(p: number, target = 100): Tone {
  const r = target > 0 ? (p / target) * 100 : 0;
  return r >= 100 ? "good" : r >= 80 ? "info" : r >= 60 ? "warn" : "bad";
}
export const STATUS_WORD: Record<Tone, string> = {
  good: "Sesuai target", info: "Hampir sesuai", warn: "Perlu dijaga", bad: "Di bawah target",
};

/** Isian laporan yang benar-benar melaporkan masalah (bukan "tidak ada"). */
export function hasProblem(text: string | null | undefined) {
  const t = (text ?? "").trim().toLowerCase().replace(/[.!\s]+$/g, "");
  return t.length > 0 && !/^(-|–|—|0|nihil|tidak( ada)?( masalah| kendala)?|tidak ada problem|aman|none|no|n\/a)$/.test(t);
}

/* ------------------------------------------------------------------ */
/* To-do (satu hari, satu orang)                                       */
/* ------------------------------------------------------------------ */
export function todoSummary(todos: Pick<Todo, "done" | "progress" | "deadline" | "output_type" | "approval" | "carried_from">[], today: string) {
  const total = todos.length;
  const done = todos.filter((t) => t.done).length;
  const overdue = todos.filter((t) => !t.done && t.deadline && diffDays(today, t.deadline) < 0).length;
  const dueSoon = todos.filter((t) => !t.done && t.deadline && diffDays(today, t.deadline) >= 0 && diffDays(today, t.deadline) <= 1).length;
  const outputs = todos.filter((t) => t.output_type);
  const outputsDone = outputs.filter((t) => t.done).length;
  const carried = todos.filter((t) => t.carried_from && !t.done).length;
  const avgProgress = total ? Math.round(todos.reduce((s, t) => s + (t.done ? 100 : t.progress), 0) / total) : 0;
  return { total, done, overdue, dueSoon, outputs: outputs.length, outputsDone, carried, avgProgress };
}

export function todoTiles(s: ReturnType<typeof todoSummary>, pendingAcc?: number): Tile[] {
  const donePct = pct(s.done, s.total);
  const doneTone: Tone = s.total === 0 ? "info" : toneByPct(donePct);
  const tiles: Tile[] = [
    {
      label: "To-do selesai", value: `${s.done}/${s.total}`, pct: donePct, target: "target: semua selesai",
      sub: s.total ? `${donePct}% selesai` : "Belum ada to-do", tone: doneTone, status: s.total ? STATUS_WORD[doneTone] : "Belum ada data",
    },
    {
      label: "Rata-rata progress", value: `${s.avgProgress}%`, pct: s.avgProgress, sub: "Yang selesai dihitung 100%",
      tone: s.total ? toneByPct(s.avgProgress, 100) : "info", status: s.total ? STATUS_WORD[toneByPct(s.avgProgress, 100)] : "Belum ada data",
    },
    {
      label: "Output KPI", value: `${s.outputsDone}/${s.outputs}`, pct: s.outputs ? pct(s.outputsDone, s.outputs) : undefined,
      sub: s.outputs ? "To-do bertanda jenis output" : "Belum ada to-do output",
      tone: s.outputs ? toneByPct(pct(s.outputsDone, s.outputs)) : "info", status: s.outputs ? STATUS_WORD[toneByPct(pct(s.outputsDone, s.outputs))] : "Belum ada data",
    },
    {
      label: "Lewat deadline", value: String(s.overdue), sub: s.dueSoon ? `${s.dueSoon} lagi jatuh tempo ≤ 1 hari` : "Tidak ada yang jatuh tempo dekat",
      tone: s.overdue ? "bad" : s.dueSoon ? "warn" : "good", status: s.overdue ? "Perlu tindakan" : s.dueSoon ? "Perlu dijaga" : "Aman",
    },
  ];
  if (pendingAcc !== undefined) {
    tiles.push({
      label: "Menunggu ACC", value: String(pendingAcc), sub: "Output selesai yang belum disetujui",
      tone: pendingAcc ? "warn" : "good", status: pendingAcc ? "Perlu dijaga" : "Aman",
    });
  }
  return tiles;
}

export function todoInsights(s: ReturnType<typeof todoSummary>, opts: { isOwn: boolean; name: string; isToday: boolean; pendingAcc?: number }): Insight[] {
  const who = opts.isOwn ? "Kamu" : opts.name;
  const out: Insight[] = [];
  if (s.total === 0) {
    out.push({ tone: "info", text: opts.isToday ? `${who} belum menulis to-do hari ini. Mulai dengan 3 hal yang paling penting.` : "Belum ada to-do di tanggal ini." });
  } else if (s.done === s.total) {
    out.push({ tone: "good", text: `Semua ${s.total} to-do selesai.` });
  } else {
    out.push({ tone: s.done / s.total >= 0.5 ? "info" : "warn", text: `${s.done} dari ${s.total} to-do selesai. Sisa ${s.total - s.done}.` });
  }
  if (s.overdue) out.push({ tone: "bad", text: `${s.overdue} to-do sudah lewat deadline. Selesaikan atau ubah deadline-nya.` });
  else if (s.dueSoon) out.push({ tone: "warn", text: `${s.dueSoon} to-do jatuh tempo hari ini atau besok.` });
  if (s.carried >= 3) out.push({ tone: "warn", text: `${s.carried} to-do dipindah dari hari sebelumnya. Cek apakah masih relevan.` });
  if (s.outputs > s.outputsDone) out.push({ tone: "info", text: `${s.outputs - s.outputsDone} output KPI belum selesai. Hanya yang dicentang dihitung ke KPI.` });
  if (opts.pendingAcc) out.push({ tone: "warn", text: `${opts.pendingAcc} output menunggu ACC kamu.` });
  return sortInsights(out, 4);
}

/* ------------------------------------------------------------------ */
/* Target Mingguan (project)                                           */
/* ------------------------------------------------------------------ */
type P = Pick<Project, "status" | "deadline" | "archived" | "progress" | "completed_at" | "target_value" | "actual_value" | "title">;

export function projectSummary(all: P[], today: string) {
  const active = all.filter((p) => !p.archived);
  const open = active.filter((p) => p.status !== "selesai");
  const selesai = active.filter((p) => p.status === "selesai");
  const berjalan = active.filter((p) => p.status === "berjalan" || p.status === "revisi");
  const telat = open.filter((p) => p.deadline && diffDays(today, p.deadline) < 0);
  const mepet = open.filter((p) => p.deadline && diffDays(today, p.deadline) >= 0 && diffDays(today, p.deadline) <= 2);
  const tanpaDeadline = open.filter((p) => !p.deadline);
  const belumMulaiDekat = active.filter((p) => p.status === "belum_mulai" && p.deadline && diffDays(today, p.deadline) >= 0 && diffDays(today, p.deadline) <= 7);
  // Kedisiplinan (aturan BLUEPRINT bagian 4): selesai >= 2 hari sebelum deadline = 1, H-1 = 0,5, H-0 atau lewat = 0.
  const berDeadline = selesai.filter((p) => p.deadline && p.completed_at);
  const nilai = berDeadline.map((p) => ketepatanWaktu(p.deadline!, wibDay(p.completed_at!)));
  const tepat = nilai.filter((n) => n === 1);
  const kedisiplinan = berDeadline.length ? Math.round((nilai.reduce<number>((a, b) => a + b, 0) / berDeadline.length) * 100) : null;
  const withTarget = active.filter((p) => p.target_value != null && Number(p.target_value) > 0);
  const targetSum = withTarget.reduce((s, p) => s + Number(p.target_value), 0);
  const actualSum = withTarget.reduce((s, p) => s + Number(p.actual_value ?? 0), 0);
  const avgProgress = active.length ? Math.round(active.reduce((s, p) => s + p.progress, 0) / active.length) : 0;
  return {
    active: active.length, open: open.length, selesai: selesai.length, berjalan: berjalan.length,
    telat, mepet, tanpaDeadline, belumMulaiDekat,
    berDeadline: berDeadline.length, tepat: tepat.length, kedisiplinan,
    targetCount: withTarget.length, targetSum, actualSum, targetPct: targetSum ? pct(actualSum, targetSum) : null,
    avgProgress, donePct: pct(selesai.length, active.length),
  };
}

export function projectTiles(s: ReturnType<typeof projectSummary>): Tile[] {
  const none = s.active === 0;
  const doneTone = none ? "info" : toneByPct(s.donePct, 100);
  const tiles: Tile[] = [
    {
      label: "Target selesai", value: `${s.selesai}/${s.active}`, pct: s.donePct, target: "target: semua selesai",
      sub: none ? "Belum ada target aktif" : `${s.berjalan} sedang berjalan`, tone: doneTone, status: none ? "Belum ada data" : STATUS_WORD[doneTone],
    },
    {
      label: "Rata-rata progress", value: `${s.avgProgress}%`, pct: s.avgProgress, sub: "Semua target aktif",
      tone: none ? "info" : toneByPct(s.avgProgress), status: none ? "Belum ada data" : STATUS_WORD[toneByPct(s.avgProgress)],
    },
    {
      label: "Lewat deadline", value: String(s.telat.length),
      sub: s.mepet.length ? `${s.mepet.length} lagi jatuh tempo ≤ 2 hari` : "Tidak ada yang jatuh tempo dekat",
      tone: s.telat.length ? "bad" : s.mepet.length ? "warn" : "good", status: s.telat.length ? "Perlu tindakan" : s.mepet.length ? "Perlu dijaga" : "Aman",
    },
  ];
  if (s.kedisiplinan !== null) {
    tiles.push({
      label: "Kedisiplinan project", value: `${s.kedisiplinan}%`, pct: s.kedisiplinan, target: "target KPI: 100%",
      sub: `${s.tepat} dari ${s.berDeadline} selesai ≥ 2 hari sebelum deadline`, tone: toneByPct(s.kedisiplinan), status: STATUS_WORD[toneByPct(s.kedisiplinan)],
    });
  } else if (s.targetPct !== null) {
    tiles.push({
      label: "Capaian angka target", value: `${s.targetPct}%`, pct: Math.min(100, s.targetPct), target: "target: 100%",
      sub: `${s.actualSum} dari ${s.targetSum} (${s.targetCount} target berangka)`, tone: toneByPct(s.targetPct), status: STATUS_WORD[toneByPct(s.targetPct)],
    });
  } else {
    tiles.push({ label: "Kedisiplinan project", value: "-", sub: "Muncul setelah ada target selesai yang punya deadline", tone: "info", status: "Belum ada data" });
  }
  return tiles;
}

export function projectInsights(s: ReturnType<typeof projectSummary>, ownerNote = ""): Insight[] {
  const out: Insight[] = [];
  const t = ownerNote ? ` ${ownerNote}` : "";
  if (s.active === 0) return [{ tone: "info", text: `Belum ada target aktif${t}. Tekan "Baru" untuk menambah.` }];
  if (s.telat.length) out.push({ tone: "bad", text: `${s.telat.length} target lewat deadline: ${names(s.telat.map((p) => p.title || "Tanpa judul"))}.` });
  if (s.mepet.length) out.push({ tone: "warn", text: `${s.mepet.length} target jatuh tempo dalam 2 hari.` });
  if (s.belumMulaiDekat.length) out.push({ tone: "warn", text: `${s.belumMulaiDekat.length} target belum dimulai padahal deadline ≤ 7 hari.` });
  if (s.tanpaDeadline.length) out.push({ tone: "info", text: `${s.tanpaDeadline.length} target belum punya deadline.` });
  if (s.kedisiplinan !== null) {
    out.push({ tone: s.kedisiplinan >= 100 ? "good" : s.kedisiplinan >= 80 ? "info" : "warn", text: `Kedisiplinan ${s.kedisiplinan}%: ${s.tepat} dari ${s.berDeadline} target selesai ≥ 2 hari sebelum deadline.` });
  }
  if (s.targetPct !== null) out.push({ tone: s.targetPct >= 100 ? "good" : "info", text: `Capaian angka target ${s.targetPct}% (${s.actualSum} dari ${s.targetSum}).` });
  if (!out.length) out.push({ tone: "good", text: `${s.selesai} dari ${s.active} target selesai. Tidak ada yang terlambat.` });
  return sortInsights(out, 4);
}

/* ------------------------------------------------------------------ */
/* Laporan Tim                                                         */
/* ------------------------------------------------------------------ */
export type LaporanMember = {
  id: string; nickname: string;
  todayReported: boolean; discipline: number; periodDone: number; periodTotal: number;
  /** Hari kerja yang sudah lewat, terbaru dulu: true = ada laporan. */
  recent: boolean[];
  problemCount: number;
};

export function laporanInsights(input: {
  members: LaporanMember[]; today: string; isWorkday: boolean; pastDone: boolean; trendNow: number; trendBefore: number;
}): Insight[] {
  const { members: m, isWorkday, pastDone } = input;
  const out: Insight[] = [];
  if (!m.length) return [{ tone: "info", text: "Belum ada anggota yang wajib lapor." }];

  if (isWorkday) {
    const belum = m.filter((x) => !x.todayReported).map((x) => x.nickname);
    if (!belum.length) out.push({ tone: "good", text: "Semua anggota sudah lapor hari ini." });
    else if (pastDone) out.push({ tone: "bad", text: `${belum.length} orang belum lapor dan batas 16.30 sudah lewat: ${names(belum)}.` });
    else out.push({ tone: "info", text: `${belum.length} orang belum lapor hari ini (batas 16.30): ${names(belum)}.` });
  }

  const berturut = m.filter((x) => x.recent.length >= 2 && !x.recent[0] && !x.recent[1]).map((x) => x.nickname);
  if (berturut.length) out.push({ tone: "bad", text: `Tidak lapor 2 hari kerja berturut-turut: ${names(berturut)}.` });

  const rendah = m.filter((x) => x.discipline < 60).map((x) => `${x.nickname} (${x.discipline}%)`);
  if (rendah.length) out.push({ tone: "warn", text: `Disiplin laporan periode ini di bawah 60%: ${names(rendah)}.` });

  const rutin = m.filter((x) => x.problemCount >= 2).map((x) => `${x.nickname} (${x.problemCount}x)`);
  if (rutin.length) out.push({ tone: "warn", text: `Sering melaporkan problem dalam 14 hari: ${names(rutin)}. Layak ditanyakan langsung.` });

  const lambat = m.filter((x) => x.periodTotal >= 5).map((x) => ({ x, p: pct(x.periodDone, x.periodTotal) })).sort((a, b) => a.p - b.p)[0];
  if (lambat && lambat.p < 60) out.push({ tone: "info", text: `${lambat.x.nickname} baru menyelesaikan ${lambat.p}% to-do periode ini, terendah di tim.` });

  const { trendNow: now, trendBefore: before } = input;
  if (before >= 5 && now >= 0) {
    const change = Math.round(((now - before) / before) * 100);
    if (change <= -20) out.push({ tone: "warn", text: `To-do selesai 5 hari terakhir turun ${-change}% dibanding 5 hari sebelumnya (${now} vs ${before}).` });
    else if (change >= 20) out.push({ tone: "good", text: `To-do selesai 5 hari terakhir naik ${change}% dibanding 5 hari sebelumnya (${now} vs ${before}).` });
  }
  if (!out.length) out.push({ tone: "good", text: "Tidak ada yang perlu ditindaklanjuti sekarang." });
  return sortInsights(out, 5);
}

/* ------------------------------------------------------------------ */
/* Target KPI (indikator satu orang, satu periode)                     */
/* ------------------------------------------------------------------ */
type Ind = { name: string; weight: number; target: number; direction: "max" | "min"; source: "otomatis" | "semi_otomatis" | "manual" | "dikosongkan" };

export function kpiTargetSummary(rows: Ind[], period: { start_date: string; end_date: string } | null, today: string, workdays: (a: string, b: string) => string[]) {
  const n = rows.length;
  const totalWeight = Math.round(rows.reduce((s, r) => s + Number(r.weight || 0), 0) * 100) / 100;
  const auto = rows.filter((r) => r.source === "otomatis" || r.source === "semi_otomatis");
  const manual = rows.filter((r) => r.source === "manual");
  const kosong = rows.filter((r) => r.source === "dikosongkan");
  const autoWeight = auto.reduce((s, r) => s + Number(r.weight || 0), 0);
  const noTarget = rows.filter((r) => r.source !== "dikosongkan" && r.direction === "max" && !(Number(r.target) > 0));
  let total = 0, left = 0;
  if (period) {
    total = workdays(period.start_date, period.end_date).length;
    left = today > period.end_date ? 0 : workdays(today < period.start_date ? period.start_date : today, period.end_date).length;
  }
  return { n, totalWeight, auto: auto.length, manual: manual.length, kosong: kosong.length, autoPct: pct(autoWeight, totalWeight), noTarget, total, left };
}

export function kpiTargetTiles(s: ReturnType<typeof kpiTargetSummary>): Tile[] {
  const wTone: Tone = s.n === 0 ? "info" : Math.abs(s.totalWeight - 100) < 0.01 ? "good" : "bad";
  const pTone: Tone = s.total === 0 ? "info" : s.left <= 3 ? "warn" : "info";
  return [
    {
      label: "Total bobot", value: String(s.totalWeight), pct: Math.min(100, s.totalWeight), target: "target: 100",
      sub: s.n ? `${s.n} indikator` : "Belum ada indikator", tone: wTone,
      status: s.n === 0 ? "Belum ada data" : wTone === "good" ? "Pas 100" : s.totalWeight > 100 ? `Lebih ${Math.round((s.totalWeight - 100) * 100) / 100}` : `Kurang ${Math.round((100 - s.totalWeight) * 100) / 100}`,
    },
    {
      label: "Dihitung otomatis", value: `${s.autoPct}%`, pct: s.autoPct, sub: `${s.auto} otomatis, ${s.manual} manual${s.kosong ? `, ${s.kosong} dikosongkan` : ""}`,
      tone: s.n === 0 ? "info" : s.manual === 0 ? "good" : "info", status: s.n === 0 ? "Belum ada data" : s.manual === 0 ? "Tanpa input manual" : `${s.manual} perlu diisi manual`,
    },
    {
      label: "Sisa hari kerja", value: s.total ? String(s.left) : "-", pct: s.total ? pct(s.total - s.left, s.total) : undefined,
      sub: s.total ? `dari ${s.total} hari kerja periode` : "Periode belum dipilih", tone: pTone,
      status: s.total === 0 ? "Belum ada data" : s.left === 0 ? "Periode berakhir" : s.left <= 3 ? "Segera berakhir" : "Berjalan",
    },
  ];
}

export function kpiTargetInsights(s: ReturnType<typeof kpiTargetSummary>, name: string): Insight[] {
  const out: Insight[] = [];
  if (s.n === 0) return [{ tone: "info", text: `${name} belum punya indikator di periode ini.` }];
  if (Math.abs(s.totalWeight - 100) >= 0.01) out.push({ tone: "bad", text: `Total bobot ${s.totalWeight}, seharusnya 100. Skor tidak bisa dibandingkan sebelum bobot pas.` });
  else out.push({ tone: "good", text: "Total bobot pas 100." });
  if (s.noTarget.length) out.push({ tone: "warn", text: `${s.noTarget.length} indikator belum punya target: ${names(s.noTarget.map((r) => r.name))}.` });
  if (s.manual) out.push({ tone: "info", text: `${s.manual} indikator dihitung manual (${s.n - s.manual - s.kosong} lainnya otomatis atau semi-otomatis).` });
  if (s.total && s.left > 0 && s.left <= 3) out.push({ tone: "warn", text: `Periode berakhir dalam ${s.left} hari kerja.` });
  return sortInsights(out, 4);
}
