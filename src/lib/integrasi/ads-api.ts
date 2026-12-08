// Logika murni (tanpa jaringan) untuk data iklan dari API Google Ads & TikTok Ads
// dan laporan YouTube Analytics. Dipakai server dan diuji di tests/ads-api.test.ts.

export type AdsPlatform = "google" | "tiktok";
export const ADS_PLATFORMS: AdsPlatform[] = ["google", "tiktok"];

/** Akun Google Ads per advertiser (tim Ads). Wahib sengaja tidak ditarik: aturan lama Creative Iklan. */
export const GOOGLE_ADS_ADVERTISER: Record<string, string> = {
  "4682459621": "Ryant",
  "3188631056": "Khabib",
  "7152649624": "Wahib",
};

export const PRODUK_DIKENAL = ["HOLIDAY", "ROMBONGAN", "3 BULAN", "2 BULAN", "1 BULAN", "2 MINGGU", "REGULER"] as const;

export type ApiAdDaily = {
  platform: AdsPlatform;
  adId: string;
  adName: string;
  campaign: string;
  advertiser: string;
  date: string; // YYYY-MM-DD
  impressions: number;
  clicks: number;
  spend: number;
  conversions: number;
  videoPlays: number | null;
  watched2s: number | null;
  watched6s: number | null;
};

export type AdLabel = {
  platform: AdsPlatform;
  ad_id: string;
  produk: string | null;
  creator_id: string | null;
  editor_id: string | null;
  catatan: string | null;
};

export type ApiAdRow = {
  platform: AdsPlatform;
  adId: string;
  adName: string;
  campaign: string;
  advertiser: string;
  produk: string | null;
  produkDariLabel: boolean;
  firstDate: string;
  lastDate: string;
  days: number;
  impressions: number;
  clicks: number;
  spend: number;
  conversions: number;
  videoPlays: number | null;
  watched2s: number | null;
  watched6s: number | null;
  ctr: number | null; // %
  cpm: number | null;
  cpc: number | null;
  cpa: number | null;
  hook2: number | null; // % tayangan yang ditonton >= 2 dtk (TikTok)
  hold6: number | null; // % dari penonton 2 dtk yang bertahan sampai 6 dtk (TikTok)
};

const num = (v: unknown): number => {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
  return Number.isFinite(n) && n >= 0 ? n : 0;
};
const numOrNull = (v: unknown): number | null => {
  if (v === undefined || v === null || v === "" || v === "-") return null;
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
  return Number.isFinite(n) && n >= 0 ? n : null;
};
const str = (v: unknown, max = 200): string => (typeof v === "string" ? v.trim().slice(0, max) : typeof v === "number" ? String(v) : "");
const rec = (v: unknown): Record<string, unknown> =>
  v !== null && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);
const isId = (s: string) => /^\d{1,30}$/.test(s);

/** Tebak produk dari nama campaign/iklan; label manual selalu menang. */
export function tebakProduk(...teks: string[]): string | null {
  const t = teks.join(" ").toUpperCase().replace(/\s+/g, " ");
  if (t.includes("HOLIDAY")) return "HOLIDAY";
  if (t.includes("ROMBONGAN")) return "ROMBONGAN";
  for (const p of ["3 BULAN", "2 BULAN", "1 BULAN", "2 MINGGU"]) {
    if (t.includes(p) || t.includes(p.replace(" ", ""))) return p;
  }
  if (t.includes("REGULER") || t.includes("REGULAR")) return "REGULER";
  return null;
}

/** Aturan lama Creative Iklan: semua iklan Ryant + iklan Khabib produk HOLIDAY. TikTok: satu akun perusahaan, tampil semua. */
export function iklanMarketing(platform: AdsPlatform, advertiser: string, produk: string | null): boolean {
  if (platform === "tiktok") return true;
  const a = advertiser.trim().toUpperCase();
  return a === "RYANT" || (a === "KHABIB" && (produk ?? "").toUpperCase() === "HOLIDAY");
}

/** Respons googleAds:search (JSON REST, camelCase) → baris harian. */
export function parseGoogleAds(response: unknown, advertiser: string): ApiAdDaily[] {
  const results = rec(response).results;
  if (results === undefined) return [];
  if (!Array.isArray(results)) throw new Error("Format respons Google Ads tidak dikenal.");
  const out: ApiAdDaily[] = [];
  for (const item of results) {
    const r = rec(item);
    const ad = rec(rec(r.adGroupAd).ad);
    const adId = str(ad.id);
    const date = str(rec(r.segments).date);
    if (!isId(adId) || !isDate(date)) continue;
    const m = rec(r.metrics);
    out.push({
      platform: "google",
      adId,
      adName: str(ad.name) || str(rec(r.adGroup).name) || `Iklan ${adId}`,
      campaign: str(rec(r.campaign).name),
      advertiser,
      date,
      impressions: num(m.impressions),
      clicks: num(m.clicks),
      spend: num(m.costMicros) / 1_000_000,
      conversions: num(m.conversions),
      videoPlays: null,
      watched2s: null,
      watched6s: null,
    });
  }
  return out;
}

/** Respons report/integrated/get (data_level AUCTION_AD, dimensi ad_id + stat_time_day) → baris harian. */
export function parseTikTokAds(response: unknown): { rows: ApiAdDaily[]; totalPage: number } {
  const r = rec(response);
  if (r.code !== 0) throw new Error(`TikTok menjawab kode ${String(r.code ?? "?")}.`);
  const data = rec(r.data);
  const list = data.list;
  if (!Array.isArray(list)) throw new Error("Format respons TikTok tidak dikenal.");
  const rows: ApiAdDaily[] = [];
  for (const item of list) {
    const d = rec(rec(item).dimensions);
    const m = rec(rec(item).metrics);
    const adId = str(d.ad_id);
    const date = str(d.stat_time_day).slice(0, 10);
    if (!isId(adId) || !isDate(date)) continue;
    rows.push({
      platform: "tiktok",
      adId,
      adName: str(m.ad_name) || `Iklan ${adId}`,
      campaign: str(m.campaign_name),
      advertiser: "TikTok",
      date,
      impressions: num(m.impressions),
      clicks: num(m.clicks),
      spend: num(m.spend),
      conversions: num(m.conversion),
      videoPlays: numOrNull(m.video_play_actions),
      watched2s: numOrNull(m.video_watched_2s),
      watched6s: numOrNull(m.video_watched_6s),
    });
  }
  const totalPage = Math.max(1, Math.min(50, num(rec(data.page_info).total_page) || 1));
  return { rows, totalPage };
}

const pct = (a: number, b: number) => (b > 0 ? (a / b) * 100 : null);
const div = (a: number, b: number) => (b > 0 ? a / b : null);
const sumNullable = (a: number | null, b: number | null) => (a === null && b === null ? null : (a ?? 0) + (b ?? 0));

/** Gabungkan baris harian per iklan, pasang label, lalu terapkan aturan Marketing. */
export function ringkasIklan(daily: ApiAdDaily[], labels: AdLabel[] = []): ApiAdRow[] {
  const labelMap = new Map(labels.map((l) => [`${l.platform}:${l.ad_id}`, l]));
  const grup = new Map<string, ApiAdRow>();
  for (const d of daily) {
    const key = `${d.platform}:${d.adId}`;
    const g = grup.get(key);
    if (!g) {
      grup.set(key, {
        platform: d.platform, adId: d.adId, adName: d.adName, campaign: d.campaign, advertiser: d.advertiser,
        produk: null, produkDariLabel: false, firstDate: d.date, lastDate: d.date, days: 1,
        impressions: d.impressions, clicks: d.clicks, spend: d.spend, conversions: d.conversions,
        videoPlays: d.videoPlays, watched2s: d.watched2s, watched6s: d.watched6s,
        ctr: null, cpm: null, cpc: null, cpa: null, hook2: null, hold6: null,
      });
      continue;
    }
    if (d.date < g.firstDate) g.firstDate = d.date;
    if (d.date > g.lastDate) { g.lastDate = d.date; if (d.adName) g.adName = d.adName; if (d.campaign) g.campaign = d.campaign; }
    g.days += 1;
    g.impressions += d.impressions;
    g.clicks += d.clicks;
    g.spend += d.spend;
    g.conversions += d.conversions;
    g.videoPlays = sumNullable(g.videoPlays, d.videoPlays);
    g.watched2s = sumNullable(g.watched2s, d.watched2s);
    g.watched6s = sumNullable(g.watched6s, d.watched6s);
  }
  const out: ApiAdRow[] = [];
  for (const g of grup.values()) {
    const label = labelMap.get(`${g.platform}:${g.adId}`);
    g.produk = label?.produk?.trim() ? label.produk.trim().toUpperCase() : tebakProduk(g.campaign, g.adName);
    g.produkDariLabel = Boolean(label?.produk?.trim());
    g.ctr = pct(g.clicks, g.impressions);
    g.cpm = g.impressions > 0 ? (g.spend / g.impressions) * 1000 : null;
    g.cpc = div(g.spend, g.clicks);
    g.cpa = div(g.spend, g.conversions);
    g.hook2 = g.watched2s === null ? null : pct(g.watched2s, g.impressions);
    g.hold6 = g.watched2s === null || g.watched6s === null ? null : pct(g.watched6s, g.watched2s);
    out.push(g);
  }
  return out.sort((a, b) => b.spend - a.spend || b.impressions - a.impressions);
}

export function pisahMarketing(rows: ApiAdRow[]) {
  const tampil: ApiAdRow[] = [];
  const tersembunyi: ApiAdRow[] = [];
  for (const r of rows) (iklanMarketing(r.platform, r.advertiser, r.produk) ? tampil : tersembunyi).push(r);
  return { tampil, tersembunyi };
}

export function totalIklan(rows: ApiAdRow[]) {
  const t = rows.reduce(
    (s, r) => ({ impressions: s.impressions + r.impressions, clicks: s.clicks + r.clicks, spend: s.spend + r.spend, conversions: s.conversions + r.conversions }),
    { impressions: 0, clicks: 0, spend: 0, conversions: 0 },
  );
  return { ...t, ads: rows.length, ctr: pct(t.clicks, t.impressions), cpa: div(t.spend, t.conversions) };
}

/** Rentang tanggal laporan: N hari berakhir kemarin (WIB). */
export const PILIHAN_HARI = [7, 14, 28] as const;
export function rentangHari(hari: number, todayWibStr: string): { start: string; end: string; hari: number } {
  const h = (PILIHAN_HARI as readonly number[]).includes(hari) ? hari : 7;
  const t = new Date(`${todayWibStr}T00:00:00Z`);
  const end = new Date(t.getTime() - 86_400_000);
  const start = new Date(end.getTime() - (h - 1) * 86_400_000);
  const f = (d: Date) => d.toISOString().slice(0, 10);
  return { start: f(start), end: f(end), hari: h };
}

// ---------------- YouTube Analytics ----------------
export type YtTable = Record<string, string | number>[];

/** Respons reports.query ({columnHeaders, rows}) → array objek per baris. */
export function parseYtReport(response: unknown): YtTable {
  const r = rec(response);
  const headers = Array.isArray(r.columnHeaders) ? r.columnHeaders.map((h) => str(rec(h).name, 60)) : [];
  if (!headers.length) throw new Error("Format respons YouTube Analytics tidak dikenal.");
  const rows = Array.isArray(r.rows) ? r.rows : [];
  return rows
    .filter(Array.isArray)
    .map((row) => Object.fromEntries(headers.map((h, i) => [h, typeof row[i] === "number" ? row[i] : str(row[i], 120)])));
}

export type YtHarian = {
  day: string; views: number; minutes: number; avgViewPct: number | null; avgDurationSec: number | null;
  subsGained: number; subsLost: number; likes: number; comments: number; shares: number;
};

export function ytHarian(table: YtTable): YtHarian[] {
  return table
    .filter((r) => isDate(str(r.day)))
    .map((r) => ({
      day: str(r.day), views: num(r.views), minutes: num(r.estimatedMinutesWatched),
      avgViewPct: numOrNull(r.averageViewPercentage), avgDurationSec: numOrNull(r.averageViewDuration),
      subsGained: num(r.subscribersGained), subsLost: num(r.subscribersLost),
      likes: num(r.likes), comments: num(r.comments), shares: num(r.shares),
    }))
    .sort((a, b) => a.day.localeCompare(b.day));
}

export function ytRingkas(hari: YtHarian[]) {
  const views = hari.reduce((s, h) => s + h.views, 0);
  const minutes = hari.reduce((s, h) => s + h.minutes, 0);
  // Rata-rata tertimbang views supaya hari sepi tidak menarik angka.
  const berbobot = hari.filter((h) => h.avgViewPct !== null && h.views > 0);
  const bobot = berbobot.reduce((s, h) => s + h.views, 0);
  const avgViewPct = bobot > 0 ? berbobot.reduce((s, h) => s + (h.avgViewPct ?? 0) * h.views, 0) / bobot : null;
  const gained = hari.reduce((s, h) => s + h.subsGained, 0);
  const lost = hari.reduce((s, h) => s + h.subsLost, 0);
  return { views, minutes, avgViewPct, gained, lost, netSubs: gained - lost };
}

/** Nama iklan yang enak dibaca: buang ekstensi video, kode acak unggahan, dan garis bawah. */
export function namaRapi(nama: string): string {
  const bersih = nama
    .replace(/_[A-Za-z0-9]{8}\.(mp4|mov)/gi, " ")
    .replace(/SnapSave_App_\d+_\d+p\b/gi, "")
    .replace(/\.(mp4|mov)\b/gi, " ")
    .replace(/_+/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
  return bersih || nama.trim();
}

/** Target CTR tim Marketing (persen). */
export const TARGET_CTR_IKLAN = 1;
export const lolosCtr = (ctr: number | null) => ctr !== null && ctr > TARGET_CTR_IKLAN;

/** Format angka Indonesia (1.234,5) yang aman dipakai di server maupun browser. */
export const angkaId = (n: number, d = 0) => new Intl.NumberFormat("id-ID", { maximumFractionDigits: d }).format(n);
