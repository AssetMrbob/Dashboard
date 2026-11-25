/**
 * Hitungan murni untuk halaman Performa (grafik, ringkasan, insight).
 * Aturan: HANYA data asli. Hari tanpa data dibiarkan kosong (null), tidak ditebak.
 */
import { addDays, diffDays, formatDate } from "@/lib/date";
import type { FollowerMetric } from "@/lib/types";

export type Jaringan = "instagram" | "tiktok";

/** Satu hari angka akun dari Metricool (tabel social_daily, migrasi 0018). */
export interface SocialDaily {
  platform: Jaringan;
  metric_date: string;
  followers: number | null;
  following: number | null;
  gained: number | null;
  lost: number | null;
  views: number | null;
  reach: number | null;
  accounts_engaged: number | null;
  stories: number | null;
  fetched_at: string;
}

/** Potret penonton / hashtag (tabel social_audience, migrasi 0018). */
export interface AudienceRow {
  platform: Jaringan;
  snapshot_date: string;
  dimension: "age_gender" | "country" | "hashtag";
  label: string;
  sub_label: string;
  value: number;
  likes: number | null;
  views: number | null;
}

/** Satu konten terbit, sudah digabung dengan metriknya. */
export interface Konten {
  id: string;
  title: string;
  /** "reels", "carousel", "video", dst. */
  format: string;
  publishAt: string;
  views: number;
  reach: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  er: number;
  viral: boolean;
  watchSeconds: number | null;
  skipRate: number | null;
  dikecualikan: boolean;
  /** false bila angka metriknya belum diisi. */
  adaMetrik: boolean;
}

export interface Hari {
  date: string;
  followers: number | null;
  following: number | null;
  gained: number | null;
  lost: number | null;
  net: number | null;
  views: number | null;
  reach: number | null;
  engaged: number | null;
  stories: number | null;
  /** Dari konten yang terbit di tanggal ini. */
  posts: number;
  postViews: number;
  postReach: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
}

export const tanggalWib = (iso: string) =>
  new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });

/** Judul pendek dari caption: baris pertama yang berisi, maksimal `maks` huruf. */
export function judulDariCaption(caption: string | null | undefined, maks = 90): string | null {
  const baris = (caption ?? "")
    .split(/\r?\n/)
    .map((b) => b.replace(/\s+/g, " ").trim())
    .find((b) => b && !/^(#\S+\s*)+$/.test(b));
  if (!baris) return null;
  const huruf = Array.from(baris);
  return huruf.length > maks ? `${huruf.slice(0, maks - 1).join("").trimEnd()}…` : baris;
}

const angka = (v: number | null | undefined) => (v === null || v === undefined ? null : Number(v));

/** Deret tanggal start..end (inklusif), dibatasi 400 hari. */
export function deretTanggal(start: string, end: string): string[] {
  const out: string[] = [];
  for (let d = start; d <= end && out.length < 400; d = addDays(d, 1)) out.push(d);
  return out;
}

/**
 * Susun data harian dari `start` sampai `end`, tidak pernah melewati hari ini.
 * Angka akun: social_daily; bila kosong, memakai catatan follower_metrics (termasuk input manual).
 * Konten yang dikecualikan dari KPI tidak ikut dijumlahkan.
 */
export function susunHarian({
  platform,
  daily,
  followers,
  konten,
  start,
  end,
  today,
}: {
  platform: Jaringan;
  daily: SocialDaily[];
  followers: FollowerMetric[];
  konten: Konten[];
  start: string;
  end: string;
  today: string;
}): Hari[] {
  const akhir = end < today ? end : today;
  const dMap = new Map(daily.filter((d) => d.platform === platform).map((d) => [d.metric_date, d]));
  const fMap = new Map(followers.filter((f) => f.platform === platform).map((f) => [f.recorded_date, f]));
  const kMap = new Map<string, Konten[]>();
  for (const k of konten) {
    if (k.dikecualikan) continue;
    const t = tanggalWib(k.publishAt);
    kMap.set(t, [...(kMap.get(t) ?? []), k]);
  }

  const hari = deretTanggal(start, akhir).map((date): Hari => {
    const d = dMap.get(date);
    const f = fMap.get(date) as (FollowerMetric & { stories_count?: number | null }) | undefined;
    const ks = kMap.get(date) ?? [];
    const gained = angka(d?.gained);
    const lost = angka(d?.lost);
    const jumlah = (ambil: (k: Konten) => number) => ks.reduce((s, k) => s + ambil(k), 0);
    return {
      date,
      followers: angka(d?.followers) ?? (f && f.followers_count > 0 ? f.followers_count : null),
      following: angka(d?.following),
      gained,
      lost,
      net: gained !== null && lost !== null ? gained - lost : f && !nolTanpaData(f) ? f.net_growth : null,
      views: angka(d?.views),
      reach: angka(d?.reach),
      engaged: angka(d?.accounts_engaged),
      stories: angka(d?.stories) ?? angka(f?.stories_count),
      posts: ks.length,
      postViews: jumlah((k) => k.views),
      postReach: jumlah((k) => k.reach),
      likes: jumlah((k) => k.likes),
      comments: jumlah((k) => k.comments),
      shares: jumlah((k) => k.shares),
      saves: jumlah((k) => k.saves),
    };
  });

  // Buang hari-hari kosong di ujung kanan (belum ada data dan belum ada konten).
  let n = hari.length;
  while (n > 0 && !adaData(hari[n - 1])) n--;
  return hari.slice(0, n);
}

/** Catatan otomatis Metricool menulis 0 bila rincian masuk/keluar belum ada: itu "belum diketahui", bukan nol. */
const nolTanpaData = (f: FollowerMetric) => f.net_growth === 0 && f.catatan === "Metricool";

const adaData = (h: Hari) =>
  h.posts > 0 || [h.followers, h.gained, h.lost, h.net, h.views, h.reach, h.engaged, h.stories].some((v) => v !== null);

/** Jumlah nilai yang ada; null bila semuanya kosong. */
export function total(nilai: (number | null)[]): number | null {
  const ada = nilai.filter((v): v is number => v !== null);
  return ada.length ? ada.reduce((s, v) => s + v, 0) : null;
}

export const rataRata = (nilai: (number | null)[]): number | null => {
  const ada = nilai.filter((v): v is number => v !== null);
  return ada.length ? ada.reduce((s, v) => s + v, 0) / ada.length : null;
};

/** Hari terakhir yang kolomnya terisi. */
export function terakhir<K extends keyof Hari>(hari: Hari[], kunci: K): (Hari & Record<K, NonNullable<Hari[K]>>) | null {
  for (let i = hari.length - 1; i >= 0; i--) {
    if (hari[i][kunci] !== null) return hari[i] as Hari & Record<K, NonNullable<Hari[K]>>;
  }
  return null;
}

export interface Ringkasan {
  totalMasuk: number | null;
  totalKeluar: number | null;
  totalBersih: number | null;
  hariBersih: number;
  /** Bersih 7 hari berdata terakhir, dan 7 hari sebelumnya (null bila datanya kurang). */
  bersih7: number | null;
  bersih7Lalu: number | null;
}

export function ringkasFollower(hari: Hari[]): Ringkasan {
  const bersih = hari.filter((h) => h.net !== null);
  const jumlah = (hs: Hari[]) => hs.reduce((s, h) => s + (h.net ?? 0), 0);
  return {
    totalMasuk: total(hari.map((h) => h.gained)),
    totalKeluar: total(hari.map((h) => h.lost)),
    totalBersih: total(hari.map((h) => h.net)),
    hariBersih: bersih.length,
    bersih7: bersih.length >= 7 ? jumlah(bersih.slice(-7)) : null,
    bersih7Lalu: bersih.length >= 14 ? jumlah(bersih.slice(-14, -7)) : null,
  };
}

export const NAMA_FORMAT: Record<string, string> = {
  reels_video: "Reels / Video",
  carousel: "Carousel",
  grafis: "Grafis",
  story: "Story",
};

export interface PerFormat {
  format: string;
  nama: string;
  jumlah: number;
  views: number;
  reach: number;
  rataReach: number;
  rataViews: number;
}

export function perFormat(konten: Konten[]): PerFormat[] {
  const map = new Map<string, Konten[]>();
  for (const k of konten) {
    if (k.dikecualikan || !k.adaMetrik) continue;
    map.set(k.format, [...(map.get(k.format) ?? []), k]);
  }
  return [...map.entries()]
    .map(([format, ks]) => {
      const views = ks.reduce((s, k) => s + k.views, 0);
      const reach = ks.reduce((s, k) => s + k.reach, 0);
      return {
        format,
        nama: NAMA_FORMAT[format] ?? "Lainnya",
        jumlah: ks.length,
        views,
        reach,
        rataReach: Math.round(reach / ks.length),
        rataViews: Math.round(views / ks.length),
      };
    })
    .sort((a, b) => b.jumlah - a.jumlah);
}

export type Nada = "baik" | "peluang" | "perlu" | "pantau";
export interface Insight {
  nada: Nada;
  judul: string;
  isi: string;
}

const f = (n: number, d = 0) => new Intl.NumberFormat("id-ID", { maximumFractionDigits: d }).format(n);
const tgl = (d: string) => formatDate(d);

export const TARGET_ER = 4;
export const TARGET_STORY = 15;

/** Judul dalam kalimat insight dipendekkan supaya mudah dibaca. */
const potong = (s: string, maks = 48) => (Array.from(s).length > maks ? `${Array.from(s).slice(0, maks - 1).join("").trimEnd()}…` : s);

/** Insight dihitung dari data yang tampil. Tidak ada kalimat saran yang tidak punya angka pendukung. */
export function buatInsight({
  platform,
  hari,
  konten,
  followerBersihKpi,
  targetFollower,
  periodeEnd,
  today,
}: {
  platform: Jaringan;
  hari: Hari[];
  konten: Konten[];
  /** Pertumbuhan yang dihitung KPI (follower_metrics). null = belum ada catatan. */
  followerBersihKpi: number | null;
  targetFollower: number;
  periodeEnd: string;
  today: string;
}): Insight[] {
  const out: Insight[] = [];
  const dipakai = konten.filter((k) => !k.dikecualikan && k.adaMetrik);

  // 1. Laju follower dibanding target.
  if (followerBersihKpi !== null) {
    const kurang = targetFollower - followerBersihKpi;
    const sisaHari = Math.max(0, diffDays(today, periodeEnd) + 1);
    const bersih = hari.filter((h) => h.net !== null).slice(-7);
    const laju = bersih.length ? bersih.reduce((s, h) => s + (h.net ?? 0), 0) / bersih.length : null;
    if (kurang <= 0) {
      out.push({ nada: "baik", judul: "Target follower periode ini sudah tercapai", isi: `Tercatat +${f(followerBersihKpi)} dari target +${f(targetFollower)}.` });
    } else if (sisaHari > 0 && laju !== null) {
      const perlu = Math.ceil(kurang / sisaHari);
      const aman = laju >= perlu;
      out.push({
        nada: aman ? "baik" : "perlu",
        judul: aman ? "Laju follower cukup untuk mencapai target" : "Laju follower belum cukup untuk target",
        isi: `Rata-rata ${f(laju)} per hari (${bersih.length} hari data terakhir), butuh ${f(perlu)} per hari sampai ${tgl(periodeEnd)}. Kurang ${f(kurang)}.`,
      });
    }
  }

  // 2. Format dengan jangkauan (atau views) tertinggi.
  const fm = perFormat(konten).filter((x) => x.jumlah >= 2);
  if (fm.length >= 2) {
    const pakaiReach = fm.every((x) => x.reach > 0);
    const nilai = (x: PerFormat) => (pakaiReach ? x.rataReach : x.rataViews);
    const urut = [...fm].sort((a, b) => nilai(b) - nilai(a));
    const [a, b] = [urut[0], urut[urut.length - 1]];
    if (nilai(b) > 0 && nilai(a) / nilai(b) >= 1.2) {
      out.push({
        nada: "peluang",
        judul: `${a.nama} ${pakaiReach ? "menjangkau" : "ditonton"} ${f(nilai(a) / nilai(b), 1)}× ${b.nama}`,
        isi: `Rata-rata ${pakaiReach ? "reach" : "views"} ${f(nilai(a))} (${a.jumlah} konten) dibanding ${f(nilai(b))} (${b.jumlah} konten).`,
      });
    }
  }

  // 3. Story harian (khusus Instagram, KPI min 15/hari). Hari ini belum selesai, jadi tidak dinilai.
  if (platform === "instagram") {
    const st = hari.filter((h) => h.stories !== null && h.date < today).slice(-7);
    if (st.length) {
      const capai = st.filter((h) => (h.stories ?? 0) >= TARGET_STORY).length;
      const rendah = st.reduce((m, h) => ((h.stories ?? 0) < (m.stories ?? 0) ? h : m));
      out.push({
        nada: capai === st.length ? "baik" : "perlu",
        judul: `Story ${TARGET_STORY} per hari tercapai ${capai} dari ${st.length} hari`,
        isi: capai === st.length
          ? `Konsisten dari ${tgl(st[0].date)} sampai ${tgl(st[st.length - 1].date)}.`
          : `Terendah ${tgl(rendah.date)} (${f(rendah.stories ?? 0)} story).`,
      });
    }
  }

  // 4. ER.
  if (dipakai.length) {
    const lolos = dipakai.filter((k) => k.er >= TARGET_ER).length;
    const urut = [...dipakai].sort((a, b) => b.er - a.er);
    const atas = urut[0];
    const bawah = urut[urut.length - 1];
    out.push({
      nada: lolos / dipakai.length >= 0.5 ? "baik" : "pantau",
      judul: `${lolos} dari ${dipakai.length} konten mencapai ER ${TARGET_ER}%`,
      isi: dipakai.length > 1
        ? `Tertinggi “${potong(atas.title)}” ${f(atas.er, 2)}%. Terendah “${potong(bawah.title)}” ${f(bawah.er, 2)}%.`
        : `“${potong(atas.title)}” ${f(atas.er, 2)}%.`,
    });
  }

  // 5. Views besar tetapi hampir tanpa interaksi (sering terjadi pada video iklan).
  const janggal = dipakai.filter((k) => k.views >= 10000 && (k.likes + k.comments + k.shares + k.saves) / k.views < 0.002);
  if (janggal.length) {
    const v = janggal.reduce((s, k) => s + k.views, 0);
    out.push({
      nada: "perlu",
      judul: `${janggal.length} konten ber-views tinggi hampir tanpa interaksi`,
      isi: `Total ${f(v)} views dengan interaksi di bawah 0,2%. Kalau ini iklan, tekan “Kecualikan” supaya tidak ikut KPI.`,
    });
  }

  return out;
}

/** Langkah sumbu yang bulat (1, 2, 2.5, 5 x 10^n). */
export function skala(min: number, max: number, garis = 4) {
  if (max <= min) max = min + 1;
  const kasar = (max - min) / garis;
  const pangkat = Math.pow(10, Math.floor(Math.log10(kasar)));
  const langkah = [1, 2, 2.5, 5, 10].map((m) => m * pangkat).find((s) => s >= kasar) ?? 10 * pangkat;
  const bawah = Math.floor(min / langkah) * langkah;
  const atas = Math.ceil(max / langkah) * langkah;
  const tanda: number[] = [];
  for (let v = bawah; v <= atas + langkah / 2; v += langkah) tanda.push(Number(v.toFixed(6)));
  return { min: bawah, max: tanda[tanda.length - 1], tanda };
}
