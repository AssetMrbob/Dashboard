/**
 * Kartu sosmed di Absen Leader: pertumbuhan periode dibanding target.
 * Instagram: pertumbuhan followers. TikTok: penambahan likes akun.
 * Bila tidak ada data otomatis, tim mengisi total sekarang; pertumbuhan hari itu
 * = total hari itu - catatan terakhir sebelumnya.
 */
export type CatatanAkun = {
  platform: string;
  recorded_date: string;
  followers_count: number;
  net_growth: number | null;
  sumber: string;
  catatan: string;
  likes_count?: number | null;
};

export type RingkasAkun = {
  /** Total terakhir (followers / likes) sampai tanggal dipilih. */
  total: number | null;
  /** Pertumbuhan pada tanggal dipilih; null = belum ada catatan hari itu. */
  hariIni: number | null;
  /** Pertumbuhan sejak awal periode sampai tanggal dipilih. */
  periode: number;
  asOf: string | null;
  sumber: "api" | "manual" | "video" | null;
};

const urutTurun = (a: CatatanAkun, b: CatatanAkun) => (a.recorded_date < b.recorded_date ? 1 : a.recorded_date > b.recorded_date ? -1 : 0);

/** Pertumbuhan bersih satu catatan followers. Catatan Metricool bernilai 0 dihitung dari selisih total. */
function netFollower(r: CatatanAkun, prev: CatatanAkun | undefined): number | null {
  const kosongMetricool = r.net_growth === 0 && (r.catatan === "Metricool" || r.catatan === "Meta");
  if (r.net_growth != null && !kosongMetricool) return r.net_growth;
  return prev ? r.followers_count - prev.followers_count : null;
}

export function ringkasFollowers(rows: CatatanAkun[], platform: string, tanggal: string, mulai: string): RingkasAkun {
  const list = rows.filter((r) => r.platform === platform && r.recorded_date <= tanggal).sort(urutTurun);
  if (!list.length) return { total: null, hariIni: null, periode: 0, asOf: null, sumber: null };
  const net = list.map((r, i) => netFollower(r, list[i + 1]));
  let periode = 0;
  list.forEach((r, i) => { if (r.recorded_date >= mulai) periode += net[i] ?? 0; });
  return {
    total: list[0].followers_count,
    hariIni: list[0].recorded_date === tanggal ? net[0] : null,
    periode,
    asOf: list[0].recorded_date,
    sumber: list[0].sumber === "api" ? "api" : "manual",
  };
}

/**
 * Likes akun dari catatan total likes. Dasar periode = catatan terakhir sebelum periode mulai;
 * bila belum ada, dihitung dari catatan pertama di periode.
 * Tanpa catatan sama sekali: pakai jumlah likes video yang tayang di periode (likesVideo).
 */
export function ringkasLikes(rows: CatatanAkun[], platform: string, tanggal: string, mulai: string, likesVideo: number): RingkasAkun {
  const list = rows.filter((r) => r.platform === platform && r.likes_count != null && r.recorded_date <= tanggal).sort(urutTurun);
  if (!list.length) return { total: null, hariIni: null, periode: likesVideo, asOf: null, sumber: likesVideo ? "video" : null };
  const total = list[0].likes_count as number;
  const sebelum = list.find((r) => r.recorded_date < mulai);
  const pertamaPeriode = [...list].reverse().find((r) => r.recorded_date >= mulai);
  const dasar = sebelum ?? pertamaPeriode;
  return {
    total,
    hariIni: list[0].recorded_date === tanggal && list[1] ? total - (list[1].likes_count as number) : null,
    periode: dasar ? Math.max(total - (dasar.likes_count as number), 0) : 0,
    asOf: list[0].recorded_date,
    sumber: list[0].sumber === "api" ? "api" : "manual",
  };
}

/** Selisih total baru terhadap catatan terakhir sebelum tanggal itu (untuk disimpan sebagai net_growth). */
export function selisihSebelumnya(rows: CatatanAkun[], platform: string, tanggal: string, total: number, kunci: "followers_count" | "likes_count"): number {
  const prev = rows.filter((r) => r.platform === platform && r.recorded_date < tanggal && r[kunci] != null).sort(urutTurun)[0];
  return prev ? total - (prev[kunci] as number) : 0;
}
