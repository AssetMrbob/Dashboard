/**
 * Satu rumus pertumbuhan follower untuk Absen, Performa, dan KPI otomatis.
 *
 * Definisi KPI: followers masuk - keluar (kolom net_growth, sama seperti data Metricool).
 * Catatan otomatis (Metricool/Meta) bernilai 0 berarti rincian masuk/keluar belum dirilis
 * (Meta merilisnya 1-2 hari setelah total followers). Untuk hari itu dipakai sementara
 * selisih total dengan catatan sebelumnya; angka diganti otomatis begitu masuk/keluar tiba.
 */
export type CatatanFollower = {
  platform: string;
  recorded_date: string;
  followers_count: number;
  net_growth: number | null;
  catatan?: string | null;
};

const CATATAN_OTOMATIS = new Set(["Metricool", "Meta"]);

/** true bila net_growth catatan ini belum diketahui (null, atau 0 dari impor otomatis). */
export function belumAdaMasukKeluar(r: CatatanFollower): boolean {
  if (r.net_growth == null || !Number.isFinite(r.net_growth)) return true;
  return r.net_growth === 0 && CATATAN_OTOMATIS.has(r.catatan ?? "");
}

/**
 * Pertumbuhan per catatan untuk satu platform, urut tanggal naik.
 * net = masuk - keluar; bila belum dirilis: selisih total dengan catatan sebelumnya; null bila tidak bisa dihitung.
 */
export function pertumbuhanPerCatatan<T extends CatatanFollower>(rows: T[], platform: string): { row: T; net: number | null; perkiraan: boolean }[] {
  const list = rows
    .filter((r) => r.platform === platform)
    .sort((a, b) => (a.recorded_date < b.recorded_date ? -1 : a.recorded_date > b.recorded_date ? 1 : 0));
  return list.map((row, i) => {
    if (!belumAdaMasukKeluar(row)) return { row, net: row.net_growth as number, perkiraan: false };
    const prev = list[i - 1];
    const bisa = prev && row.followers_count > 0 && prev.followers_count > 0;
    return { row, net: bisa ? row.followers_count - prev.followers_count : null, perkiraan: true };
  });
}

/** Jumlah pertumbuhan pada rentang [start, end] (inklusif). */
export function totalPertumbuhan(rows: CatatanFollower[], platform: string, start: string, end: string): number {
  return pertumbuhanPerCatatan(rows, platform)
    .filter((x) => x.row.recorded_date >= start && x.row.recorded_date <= end)
    .reduce((s, x) => s + (x.net ?? 0), 0);
}
