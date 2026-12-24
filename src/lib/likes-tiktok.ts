import { deretTanggal } from "@/lib/performa";

/**
 * Penambahan likes TikTok = total likes akun (semua video, termasuk yang lama) dikurangi
 * total pada catatan terakhir sebelum periode mulai. Keputusan owner 24 Des 2026.
 * Berlaku untuk periode mulai 8 Des 2026; periode lama tetap memakai jumlah likes video.
 */
export const LIKES_AKUN_MULAI = "2026-12-08";
export const pakaiLikesAkun = (start: string | null | undefined) => !!start && start >= LIKES_AKUN_MULAI;

export type CatatanLikes = { platform: string; recorded_date: string; likes_count?: number | null };
type Titik = { tanggal: string; total: number };
export type PenambahanLikes = { nilai: number; dasar: Titik; titik: Titik[]; terakhir: Titik };

/** null = belum bisa dihitung (perlu titik dasar dan minimal satu catatan sesudahnya di periode). */
export function penambahanLikes(rows: CatatanLikes[], start: string, end: string): PenambahanLikes | null {
  const list = rows
    .filter((r) => r.platform === "tiktok" && Number(r.likes_count) > 0 && r.recorded_date <= end)
    .map((r) => ({ tanggal: r.recorded_date, total: Number(r.likes_count) }))
    .sort((a, b) => a.tanggal.localeCompare(b.tanggal));
  const sebelum = list.filter((r) => r.tanggal < start).at(-1);
  const diPeriode = list.filter((r) => r.tanggal >= start);
  const dasar = sebelum ?? diPeriode[0];
  const titik = sebelum ? diPeriode : diPeriode.slice(1);
  const terakhir = titik.at(-1);
  if (!dasar || !terakhir) return null;
  return { nilai: Math.max(terakhir.total - dasar.total, 0), dasar, titik, terakhir };
}

/** Penambahan terkumpul per tanggal. Hari tanpa catatan memakai catatan terakhir; setelah catatan terakhir kosong. */
export function likesTerkumpul(p: PenambahanLikes | null, start: string, end: string): (number | null)[] {
  return deretTanggal(start, end).map((d) => {
    if (!p || d > p.terakhir.tanggal) return null;
    const t = p.titik.filter((x) => x.tanggal <= d).at(-1);
    return t ? Math.max(t.total - p.dasar.total, 0) : null;
  });
}
