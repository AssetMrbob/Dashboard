import { addDays } from "@/lib/date";

/**
 * Rentang konten untuk indikator performa per konten (views, ER, viral, save+share, hook).
 * Keputusan Owner 25 Nov 2026 (cara A): konten dinilai minimal setelah berumur 7 hari,
 * jadi rentangnya digeser mundur 7 hari dari periode KPI.
 *   Periode 10 Nov – 7 Des 2026 (transisi): konten 10 Nov – 30 Nov
 *   Periode 8 Des – 4 Jan 2027             : konten 1 Des – 28 Des
 * Konten sebelum 10 Nov 2026 sudah dihitung di rapor lama (sheet), jadi awal rentang
 * tidak pernah lebih awal dari tanggal itu. Follower, story, dan indikator lain TIDAK digeser.
 */
export const GESER_KONTEN_HARI = 7;
export const ATURAN_GESER_MULAI = "2026-11-10";

export function rentangKonten(start: string, end: string): { start: string; end: string } {
  if (end < ATURAN_GESER_MULAI) return { start, end }; // periode lama: tanpa geser
  const s = addDays(start, -GESER_KONTEN_HARI);
  return {
    start: s < ATURAN_GESER_MULAI ? ATURAN_GESER_MULAI : s,
    end: addDays(end, -GESER_KONTEN_HARI),
  };
}
