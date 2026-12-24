/**
 * Hitungan murni untuk halaman Performa (grafik, ringkasan, insight).
 * Aturan: HANYA data asli. Hari tanpa data dibiarkan kosong (null), tidak ditebak.
 */
import { addDays, diffDays, formatDate } from "@/lib/date";
import type { FollowerMetric } from "@/lib/types";
import { pertumbuhanPerCatatan } from "@/lib/pertumbuhan-follower";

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
  reposts?: number | null;
  er: number;
  viral: boolean;
  watchSeconds: number | null;
  skipRate: number | null;
  dikecualikan: boolean;
  /** false bila angka metriknya belum diisi. */
  adaMetrik: boolean;
  /** false bila konten belum punya link di Kalender Konten pada periode yang mewajibkannya. */
  kpiEligible?: boolean;
  /** Nama PIC dari Kalender Konten; kosong bila belum diisi. */
  pic?: string | null;
  url?: string | null;
  thumb?: string | null;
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
    if (k.dikecualikan || k.kpiEligible===false) continue;
    const t = tanggalWib(k.publishAt);
    kMap.set(t, [...(kMap.get(t) ?? []), k]);
  }

  // Total followers pada satu tanggal (social_daily dulu, lalu catatan follower_metrics).
  const totalPada = (date: string): number | null => {
    const d = dMap.get(date);
    const f = fMap.get(date);
    return angka(d?.followers) ?? (f && f.followers_count > 0 ? f.followers_count : null);
  };

  const hari = deretTanggal(start, akhir).map((date): Hari => {
    const d = dMap.get(date);
    const f = fMap.get(date) as (FollowerMetric & { stories_count?: number | null }) | undefined;
    const ks = kMap.get(date) ?? [];
    // Metricool mengirim "0 masuk, 0 keluar" untuk hari yang total followernya belum ada: belum diketahui.
    const belumDiketahui = angka(d?.followers) === null && angka(d?.gained) === 0 && angka(d?.lost) === 0;
    const gained = belumDiketahui ? null : angka(d?.gained);
    const lost = belumDiketahui ? null : angka(d?.lost);
    const jumlah = (ambil: (k: Konten) => number) => ks.reduce((s, k) => s + ambil(k), 0);
    return {
      date,
      followers: angka(d?.followers) ?? (f && f.followers_count > 0 ? f.followers_count : null),
      following: angka(d?.following),
      gained,
      lost,
      // Pertumbuhan: masuk dikurangi keluar bila ada; bila tidak, selisih total followers dengan hari sebelumnya (hanya bila kedua totalnya ada).
      net: (() => {
        const langsung = gained !== null && lost !== null ? gained - lost : f ? netKpi(f) : null;
        if (langsung !== null) return langsung;
        const hariIni = totalPada(date);
        const kemarin = totalPada(addDays(date, -1));
        return hariIni !== null && kemarin !== null ? hariIni - kemarin : null;
      })(),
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

/**
 * Pertumbuhan dari satu catatan follower_metrics. Catatan otomatis Metricool menulis 0 bila
 * rincian masuk/keluar belum ada: itu "belum diketahui" (null), bukan nol.
 */
export const netKpi = (f: FollowerMetric): number | null =>
  f.net_growth === 0 && (f.catatan === "Metricool" || f.catatan === "Meta") ? null : f.net_growth;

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
    if (k.dikecualikan || !k.adaMetrik || k.kpiEligible===false) continue;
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
  const dipakai = konten.filter((k) => !k.dikecualikan && k.adaMetrik && k.kpiEligible!==false);

  // 1. Laju follower dibanding target.
  if (platform === "instagram" && followerBersihKpi !== null) {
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
  const janggal = dipakai.filter((k) => k.views >= 10000 && (k.likes + k.comments + k.shares + k.saves + (k.reposts ?? 0)) / k.views < 0.002);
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

/* ---------- Grafik tambahan ---------- */

export const HARI_SINGKAT = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
/** Rentang jam tayang (WIB). */
export const SLOT_JAM = [
  { label: "00–09", dari: 0, sampai: 9 },
  { label: "09–12", dari: 9, sampai: 12 },
  { label: "12–15", dari: 12, sampai: 15 },
  { label: "15–18", dari: 15, sampai: 18 },
  { label: "18–24", dari: 18, sampai: 24 },
];

const dihitung = (konten: Konten[]) => konten.filter((k) => !k.dikecualikan && k.adaMetrik && k.kpiEligible!==false);

/** Dasar pembanding: reach bila semua konten punya reach, selain itu views (tidak dicampur). */
export function dasarKonten(konten: Konten[]): "reach" | "views" {
  const k = dihitung(konten);
  return k.length > 0 && k.every((x) => x.reach > 0) ? "reach" : "views";
}

export interface SelWaktu {
  /** 0 = Senin. */
  hari: number;
  slot: number;
  jumlah: number;
  rata: number;
}

/** Rata-rata reach/views menurut hari dan jam tayang (WIB). Hanya sel yang ada kontennya. */
export function waktuPosting(konten: Konten[]): SelWaktu[] {
  const dasar = dasarKonten(konten);
  const map = new Map<string, { hari: number; slot: number; nilai: number[] }>();
  for (const k of dihitung(konten)) {
    if (!k.publishAt) continue;
    const date = new Date(k.publishAt);
    if (Number.isNaN(date.getTime())) continue;

    // Baca waktu murni dalam WIB (Asia/Jakarta)
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Jakarta",
      hour: "numeric",
      hourCycle: "h23",
      weekday: "short",
    });
    const parts = formatter.formatToParts(date);
    const hourVal = parts.find((p) => p.type === "hour")?.value;
    let hour = hourVal !== undefined ? parseInt(hourVal, 10) : date.getHours();
    const weekdayVal = parts.find((p) => p.type === "weekday")?.value ?? "Mon";
    const dayMap: Record<string, number> = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };
    let hari = dayMap[weekdayVal] ?? ((date.getUTCDay() + 6) % 7);

    // Metricool raw API mengembalikan timestamp UTC ("YYYYMMDDHHMMSS") yang pada ingest disimpan langsung
    // dengan suffix "+07:00" tanpa menggeser 7 jam. Jika string tidak berakhiran "Z" (yaitu berasal dari ingest
    // bertanda +07:00 atau lokal), geser +7 jam agar mencerminkan waktu posting WIB riil (malam).
    const isUtcZ = k.publishAt.endsWith("Z");
    if (!isUtcZ) {
      if (hour + 7 >= 24) {
        hari = (hari + 1) % 7;
      }
      hour = (hour + 7) % 24;
    }

    const slot = SLOT_JAM.findIndex((s) => hour >= s.dari && hour < s.sampai);
    if (slot === -1) continue;

    const kunci = `${hari}-${slot}`;
    const sel = map.get(kunci) ?? { hari, slot, nilai: [] };
    sel.nilai.push(k[dasar]);
    map.set(kunci, sel);
  }
  return [...map.values()].map(({ hari, slot, nilai }) => ({
    hari,
    slot,
    jumlah: nilai.length,
    rata: Math.round(nilai.reduce((s, v) => s + v, 0) / nilai.length),
  }));
}

/** Share + save per 1.000 reach (atau views), urut dari yang terbanyak. */
export function bagikanPer1000(konten: Konten[]): {
  id: string;
  title: string;
  publishAt: string;
  dasar: number;
  skor: number;
  url?: string | null;
  thumb?: string | null;
  format?: string;
}[] {
  const dasar = dasarKonten(konten);
  return dihitung(konten)
    .filter((k) => k[dasar] > 0)
    .map((k) => ({
      id: k.id,
      title: k.title,
      publishAt: k.publishAt,
      dasar: k[dasar],
      skor: ((k.shares + k.saves) / k[dasar]) * 1000,
      url: k.url,
      thumb: k.thumb,
      format: k.format,
    }))
    .sort((a, b) => b.skor - a.skor);
}

export interface CapaianPic {
  pic: string;
  jumlah: number;
  views: number;
  erRata: number;
  lolosEr: number;
  viral: number;
}

/** Capaian per PIC. Konten tanpa PIC tidak masuk. */
export function capaianPerPic(konten: Konten[]): CapaianPic[] {
  const map = new Map<string, Konten[]>();
  for (const k of dihitung(konten)) {
    if (k.pic) map.set(k.pic, [...(map.get(k.pic) ?? []), k]);
  }
  return [...map.entries()]
    .map(([pic, ks]) => ({
      pic,
      jumlah: ks.length,
      views: ks.reduce((s, k) => s + k.views, 0),
      erRata: ks.reduce((s, k) => s + k.er, 0) / ks.length,
      lolosEr: ks.filter((k) => k.er >= TARGET_ER).length,
      viral: ks.filter((k) => k.viral).length,
    }))
    .sort((a, b) => b.views - a.views);
}

/**
 * Follower bersih terkumpul (hitungan KPI) dari awal sampai akhir periode, dan garis target
 * yang naik rata tiap hari. Hari tanpa catatan dibiarkan kosong.
 */
export function kumulatifVsTarget({
  followers,
  platform,
  start,
  end,
  target,
}: {
  followers: FollowerMetric[];
  platform: Jaringan;
  start: string;
  end: string;
  target: number;
}) {
  const map = new Map(pertumbuhanPerCatatan(followers, platform).map((x) => [x.row.recorded_date, x.net]));
  const tanggal = deretTanggal(start, end);
  let jumlah = 0;
  const tercapai = tanggal.map((d) => {
    const n = map.get(d);
    if (n === null || n === undefined) return null;
    jumlah += n;
    return jumlah;
  });
  const garis = tanggal.map((_, i) => Math.round((target * (i + 1)) / tanggal.length));
  return { tanggal, tercapai, garis };
}
