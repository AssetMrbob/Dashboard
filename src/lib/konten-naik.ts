export type TrenPostingan = {
  post_key: string;
  tanggal_awal: string;
  tanggal_akhir: string;
  views_awal: number;
  views_akhir: number;
  selisih_views: number;
  per_hari: number;
};

export type KontenNaik = {
  postKey: string;
  judul: string;
  url: string | null;
  terbit: string | null;
  umurHari: number | null;
  selisih: number;
  perHari: number;
  hari: number;
  /** Konten lama (>30 hari) yang naik lagi: kandidat dicoba ulang. */
  bangkit: boolean;
};

type PostRingkas = { post_key: string; caption: string | null; post_url: string | null; published_at: string | null };

const MS_HARI = 86_400_000;
const selisihHari = (a: string, b: string) => Math.max(1, Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / MS_HARI));

/** Gabungkan tren views dengan info postingan; ambil yang benar-benar naik, urut dari kenaikan per hari terbesar. */
export function susunKontenNaik(tren: TrenPostingan[], posts: PostRingkas[], today: string, batas = 8): KontenNaik[] {
  const peta = new Map(posts.map((p) => [p.post_key, p]));
  return tren
    .filter((t) => Number(t.selisih_views) >= 100 && peta.has(t.post_key))
    .map((t): KontenNaik => {
      const p = peta.get(t.post_key)!;
      const terbit = p.published_at ? p.published_at.slice(0, 10) : null;
      const umur = terbit ? Math.max(0, Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${terbit}T00:00:00Z`)) / MS_HARI)) : null;
      const judul = (p.caption ?? "").split("\n")[0].trim().slice(0, 90) || "Tanpa judul";
      return {
        postKey: t.post_key, judul, url: p.post_url, terbit, umurHari: umur,
        selisih: Number(t.selisih_views), perHari: Number(t.per_hari), hari: selisihHari(t.tanggal_awal, t.tanggal_akhir),
        bangkit: umur !== null && umur > 30,
      };
    })
    .sort((a, b) => b.perHari - a.perHari)
    .slice(0, batas);
}
