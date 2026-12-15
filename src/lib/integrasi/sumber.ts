import "server-only";
import { unstable_cache } from "next/cache";
import {
  GOOGLE_ADS_ADVERTISER, parseGoogleAds, parseTikTokAds, parseYtReport, ytHarian,
  type ApiAdDaily, type YtHarian, type YtTable,
} from "./ads-api";

// Semua panggilan hanya MEMBACA. Kunci rahasia hanya dibaca dari environment server
// dan tidak pernah dikirim ke browser maupun ikut tersimpan di cache.

const TIMEOUT_MS = 20_000;
const REVALIDATE_DETIK = 3600; // data API disegarkan paling lambat tiap 1 jam

export type HasilSumber<T> =
  | { ok: true; data: T; diambil: string }
  | { ok: false; alasan: string; kurang?: string[] };

class IntegrasiError extends Error {
  constructor(message: string, readonly kurang?: string[]) { super(message); }
}

function wajib(names: string[]): Record<string, string> {
  const nilai: Record<string, string> = {};
  const kurang: string[] = [];
  for (const n of names) {
    const v = process.env[n]?.trim();
    if (v) nilai[n] = v; else kurang.push(n);
  }
  if (kurang.length) throw new IntegrasiError("Variabel lingkungan belum diisi di Vercel.", kurang);
  return nilai;
}

async function ambilJson(sumber: string, url: string, init: RequestInit): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch {
    throw new IntegrasiError(`${sumber} tidak menjawab (jaringan/timeout).`);
  }
  const text = await res.text();
  if (!res.ok) {
    // Detail hanya ke log server (tanpa header/kunci); pesan ke layar dibuat umum.
    console.error(`[integrasi] ${sumber} HTTP ${res.status}: ${text.slice(0, 500)}`);
    if (res.status === 401 || res.status === 403) throw new IntegrasiError(`${sumber} menolak akses (izin/token). Cek token di Vercel.`);
    if (res.status === 429) throw new IntegrasiError(`Kuota ${sumber} habis untuk sementara. Coba lagi nanti.`);
    throw new IntegrasiError(`${sumber} gagal dibaca (HTTP ${res.status}).`);
  }
  try { return JSON.parse(text); } catch { throw new IntegrasiError(`${sumber} mengirim data yang tidak bisa dibaca.`); }
}

// ---------------- Google OAuth (dipakai Google Ads + YouTube) ----------------
let tokenCache: { token: string; habis: number } | null = null;

async function googleAccessToken(): Promise<string> {
  if (tokenCache && tokenCache.habis - 60_000 > Date.now()) return tokenCache.token;
  const env = wajib(["GOOGLE_OAUTH_CLIENT_ID", "GOOGLE_OAUTH_CLIENT_SECRET", "GOOGLE_OAUTH_REFRESH_TOKEN"]);
  let res: Response;
  try {
    res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: env.GOOGLE_OAUTH_CLIENT_ID,
        client_secret: env.GOOGLE_OAUTH_CLIENT_SECRET,
        refresh_token: env.GOOGLE_OAUTH_REFRESH_TOKEN,
        grant_type: "refresh_token",
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new IntegrasiError("Login Google tidak menjawab (jaringan/timeout).");
  }
  const body = (await res.json().catch(() => ({}))) as { access_token?: string; expires_in?: number; error?: string };
  if (!res.ok || !body.access_token) {
    console.error(`[integrasi] Google OAuth HTTP ${res.status}: ${body.error ?? "-"}`);
    if (body.error === "invalid_grant") {
      throw new IntegrasiError("Refresh token Google ditolak (kedaluwarsa atau dicabut). Minta tim Ads membuat ulang token, dan pastikan OAuth consent screen berstatus In production.");
    }
    throw new IntegrasiError("Login Google gagal. Cek client ID/secret di Vercel.");
  }
  tokenCache = { token: body.access_token, habis: Date.now() + (body.expires_in ?? 3600) * 1000 };
  return body.access_token;
}

// ---------------- Google Ads ----------------
const GAQL = (start: string, end: string) => `
  SELECT segments.date, campaign.name, ad_group.name, ad_group_ad.ad.id, ad_group_ad.ad.name,
         metrics.impressions, metrics.clicks, metrics.cost_micros, metrics.conversions
  FROM ad_group_ad
  WHERE segments.date BETWEEN '${start}' AND '${end}' AND metrics.impressions > 0`;

/** Hanya akun yang lolos aturan Marketing (Ryant, Khabib). Wahib tidak ditarik. */
const ADVERTISER_DITARIK = new Set(["Ryant", "Khabib"]);

async function googleAdsHarian(start: string, end: string): Promise<ApiAdDaily[]> {
  const env = wajib(["GOOGLE_ADS_LOGIN_CUSTOMER_ID", "GOOGLE_ADS_CUSTOMER_IDS"]);
  const versi = /^v\d{2}$/.test(process.env.GOOGLE_ADS_API_VERSION ?? "") ? process.env.GOOGLE_ADS_API_VERSION! : "v26";
  const login = env.GOOGLE_ADS_LOGIN_CUSTOMER_ID.replace(/\D/g, "");
  const akun = env.GOOGLE_ADS_CUSTOMER_IDS.split(",").map((s) => s.replace(/\D/g, "")).filter((id) => ADVERTISER_DITARIK.has(GOOGLE_ADS_ADVERTISER[id] ?? ""));
  if (!akun.length) throw new IntegrasiError("Tidak ada akun Google Ads Ryant/Khabib di GOOGLE_ADS_CUSTOMER_IDS.");
  const token = await googleAccessToken();
  const semua: ApiAdDaily[] = [];
  for (const cid of akun) {
    let pageToken: string | undefined;
    for (let halaman = 0; halaman < 20; halaman++) {
      const resp = await ambilJson("Google Ads", `https://googleads.googleapis.com/${versi}/customers/${cid}/googleAds:search`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "login-customer-id": login, "Content-Type": "application/json" },
        body: JSON.stringify({ query: GAQL(start, end), ...(pageToken ? { pageToken } : {}) }),
      });
      semua.push(...parseGoogleAds(resp, GOOGLE_ADS_ADVERTISER[cid]));
      const next = (resp as { nextPageToken?: unknown }).nextPageToken;
      if (typeof next !== "string" || !next) break;
      pageToken = next;
    }
  }
  return semua;
}

// ---------------- TikTok Ads ----------------
const TIKTOK_METRICS = ["ad_name", "campaign_name", "spend", "impressions", "clicks", "conversion",
  "video_play_actions", "video_watched_2s", "video_watched_6s"];

async function tiktokAdsHarian(start: string, end: string): Promise<ApiAdDaily[]> {
  const env = wajib(["TIKTOK_ACCESS_TOKEN", "TIKTOK_ADVERTISER_ID"]);
  const semua: ApiAdDaily[] = [];
  let total = 1;
  for (let page = 1; page <= total; page++) {
    const q = new URLSearchParams({
      advertiser_id: env.TIKTOK_ADVERTISER_ID.replace(/\D/g, ""),
      report_type: "BASIC",
      data_level: "AUCTION_AD",
      dimensions: JSON.stringify(["ad_id", "stat_time_day"]),
      metrics: JSON.stringify(TIKTOK_METRICS),
      start_date: start,
      end_date: end,
      page: String(page),
      page_size: "1000",
    });
    const resp = await ambilJson("TikTok Ads", `https://business-api.tiktok.com/open_api/v1.3/report/integrated/get/?${q}`, {
      method: "GET",
      headers: { "Access-Token": env.TIKTOK_ACCESS_TOKEN },
    });
    let parsed;
    try { parsed = parseTikTokAds(resp); } catch (e) {
      console.error(`[integrasi] TikTok Ads: ${(e as Error).message}`);
      throw new IntegrasiError("TikTok Ads menolak permintaan laporan. Cek token dan izin Reporting.");
    }
    semua.push(...parsed.rows);
    total = parsed.totalPage;
  }
  return semua;
}

// ---------------- YouTube ----------------
export type YoutubeData = {
  channel: { title: string; subscribers: number | null; views: number | null; videos: number | null };
  harian: YtHarian[];
  top: { videoId: string; title: string; thumbnail: string | null; publishedAt: string | null; views: number; minutes: number; avgViewPct: number | null; subsGained: number }[];
};

async function youtube(start: string, end: string): Promise<YoutubeData> {
  const env = wajib(["YOUTUBE_CHANNEL_ID"]);
  const channelId = env.YOUTUBE_CHANNEL_ID;
  if (!/^UC[\w-]{22}$/.test(channelId)) throw new IntegrasiError("YOUTUBE_CHANNEL_ID tidak valid.");
  const token = await googleAccessToken();
  const auth = { Authorization: `Bearer ${token}` };
  const analytics = (params: Record<string, string>) =>
    ambilJson("YouTube Analytics", `https://youtubeanalytics.googleapis.com/v2/reports?${new URLSearchParams({
      ids: `channel==${channelId}`, startDate: start, endDate: end, ...params,
    })}`, { method: "GET", headers: auth });

  const [chResp, hariResp, topResp] = await Promise.all([
    ambilJson("YouTube Data", `https://www.googleapis.com/youtube/v3/channels?${new URLSearchParams({ part: "snippet,statistics", id: channelId })}`, { method: "GET", headers: auth }),
    analytics({ metrics: "views,estimatedMinutesWatched,averageViewDuration,averageViewPercentage,subscribersGained,subscribersLost,likes,comments,shares", dimensions: "day", sort: "day" }),
    analytics({ metrics: "views,estimatedMinutesWatched,averageViewPercentage,subscribersGained", dimensions: "video", sort: "-views", maxResults: "15" }),
  ]);

  const ch = ((chResp as { items?: unknown[] }).items?.[0] ?? {}) as { snippet?: { title?: string }; statistics?: Record<string, string | undefined> };
  const n = (v?: string) => (v !== undefined && Number.isFinite(Number(v)) ? Number(v) : null);

  let topTable: YtTable = [];
  try { topTable = parseYtReport(topResp); } catch { topTable = []; }
  const ids = topTable.map((r) => String(r.video)).filter((id) => /^[\w-]{6,20}$/.test(id));
  const info = new Map<string, { title: string; thumbnail: string | null; publishedAt: string | null }>();
  if (ids.length) {
    const v = (await ambilJson("YouTube Data", `https://www.googleapis.com/youtube/v3/videos?${new URLSearchParams({ part: "snippet", id: ids.join(","), maxResults: "50" })}`, { method: "GET", headers: auth })) as {
      items?: { id?: string; snippet?: { title?: string; publishedAt?: string; thumbnails?: Record<string, { url?: string }> } }[];
    };
    for (const it of v.items ?? []) {
      if (!it.id) continue;
      const th = it.snippet?.thumbnails;
      const url = th?.medium?.url ?? th?.default?.url ?? null;
      info.set(it.id, {
        title: (it.snippet?.title ?? "").slice(0, 200),
        thumbnail: url && url.startsWith("https://i.ytimg.com/") ? url : null,
        publishedAt: it.snippet?.publishedAt ?? null,
      });
    }
  }

  return {
    channel: {
      title: (ch.snippet?.title ?? "").slice(0, 120),
      subscribers: n(ch.statistics?.subscriberCount),
      views: n(ch.statistics?.viewCount),
      videos: n(ch.statistics?.videoCount),
    },
    harian: ytHarian(parseYtReport(hariResp)),
    top: ids.map((id) => {
      const r = topTable.find((x) => x.video === id)!;
      const i = info.get(id);
      return {
        videoId: id, title: i?.title || id, thumbnail: i?.thumbnail ?? null, publishedAt: i?.publishedAt ?? null,
        views: Number(r.views) || 0, minutes: Number(r.estimatedMinutesWatched) || 0,
        avgViewPct: Number.isFinite(Number(r.averageViewPercentage)) ? Number(r.averageViewPercentage) : null,
        subsGained: Number(r.subscribersGained) || 0,
      };
    }),
  };
}

/** Fetch actual cumulative views for exact linked video IDs, not the top-15 report. */
async function youtubeKpiVideos(ids:string[]){
 const env=wajib(["YOUTUBE_CHANNEL_ID"]);const channelId=env.YOUTUBE_CHANNEL_ID;
 if(!/^UC[\w-]{22}$/.test(channelId)||ids.length>500||ids.some(id=>! /^[\w-]{11}$/.test(id)))throw new IntegrasiError("ID video KPI tidak valid.");
 const token=await googleAccessToken();const auth={Authorization:`Bearer ${token}`};const out:{id:string;publishedAt:string;views:number}[]=[];
 for(let offset=0;offset<ids.length;offset+=50){
  const r=await ambilJson("YouTube Data",`https://www.googleapis.com/youtube/v3/videos?${new URLSearchParams({part:"snippet,statistics",id:ids.slice(offset,offset+50).join(",")})}`,{method:"GET",headers:auth}) as {items?:{id?:string;snippet?:{channelId?:string;publishedAt?:string};statistics?:{viewCount?:string}}[]};
  for(const v of r.items??[]){
   const views=v.statistics?.viewCount===undefined?NaN:Number(v.statistics.viewCount);
   if(v.id&&v.snippet?.channelId===channelId&&v.snippet.publishedAt&&Number.isFinite(Date.parse(v.snippet.publishedAt))&&Number.isFinite(views)&&views>=0)out.push({id:v.id,publishedAt:v.snippet.publishedAt,views});
  }
 }
 return out;
}

/** Kurva retention asli satu video YouTube (sepanjang waktu): x = posisi video %, y = penonton %. */
async function youtubeRetensi(videoId: string, akhir: string) {
  const env = wajib(["YOUTUBE_CHANNEL_ID"]);
  if (!/^[\w-]{11}$/.test(videoId)) throw new IntegrasiError("ID video tidak valid.");
  const token = await googleAccessToken();
  const r = await ambilJson("YouTube Analytics", `https://youtubeanalytics.googleapis.com/v2/reports?${new URLSearchParams({
    ids: `channel==${env.YOUTUBE_CHANNEL_ID}`, startDate: "2015-01-01", endDate: akhir, metrics: "audienceWatchRatio", dimensions: "elapsedVideoTimeRatio", filters: `video==${videoId}`, sort: "elapsedVideoTimeRatio",
  })}`, { method: "GET", headers: { Authorization: `Bearer ${token}` } });
  return parseYtReport(r).map((x) => ({ posisi: Math.round(Number(x.elapsedVideoTimeRatio) * 100), persen: Math.round(Number(x.audienceWatchRatio) * 1000) / 10 })).filter((x) => Number.isFinite(x.posisi) && Number.isFinite(x.persen));
}

/** Retention kuartil per iklan TikTok (mulai, 25, 50, 75, 100% durasi). Baca saja. */
export type TikTokRetensi = { adId: string; plays: number; kuartil: number[] };
async function tiktokRetensi(start: string, end: string): Promise<TikTokRetensi[]> {
  const env = wajib(["TIKTOK_ACCESS_TOKEN", "TIKTOK_ADVERTISER_ID"]);
  const metrik = ["video_play_actions", "video_views_p25", "video_views_p50", "video_views_p75", "video_views_p100"];
  const q = new URLSearchParams({ advertiser_id: env.TIKTOK_ADVERTISER_ID.replace(/\D/g, ""), report_type: "BASIC", data_level: "AUCTION_AD", dimensions: JSON.stringify(["ad_id"]), metrics: JSON.stringify(metrik), start_date: start, end_date: end, page: "1", page_size: "1000" });
  const r = (await ambilJson("TikTok Ads", `https://business-api.tiktok.com/open_api/v1.3/report/integrated/get/?${q}`, { method: "GET", headers: { "Access-Token": env.TIKTOK_ACCESS_TOKEN } })) as { code?: number; data?: { list?: { dimensions?: { ad_id?: string }; metrics?: Record<string, string> }[] } };
  if (r.code !== 0) throw new IntegrasiError("TikTok Ads menolak permintaan retention.");
  return (r.data?.list ?? []).map((x) => ({ adId: String(x.dimensions?.ad_id ?? ""), plays: Number(x.metrics?.video_play_actions) || 0, kuartil: metrik.slice(1).map((m) => Number(x.metrics?.[m]) || 0) })).filter((x) => x.adId && x.plays > 0);
}

// ---------------- Pembungkus cache + hasil ramah layar ----------------
const dicache = <A extends unknown[], T>(kunci: string, fn: (...a: A) => Promise<T>) =>
  unstable_cache(async (...a: A) => ({ data: await fn(...a), diambil: new Date().toISOString() }), [kunci], {
    revalidate: REVALIDATE_DETIK,
    tags: ["integrasi-api"],
  });

const googleAdsCache = dicache("google-ads-harian-v1", googleAdsHarian);
const tiktokAdsCache = dicache("tiktok-ads-harian-v1", tiktokAdsHarian);
const youtubeCache = dicache("youtube-v1", youtube);
const youtubeRetensiCache = dicache("youtube-retensi-v1", youtubeRetensi);
const tiktokRetensiCache = dicache("tiktok-ads-retensi-v1", tiktokRetensi);
const youtubeKpiCache=dicache("youtube-kpi-video-v1",youtubeKpiVideos);

async function aman<T>(p: Promise<{ data: T; diambil: string }>): Promise<HasilSumber<T>> {
  try {
    const r = await p;
    return { ok: true, data: r.data, diambil: r.diambil };
  } catch (e) {
    if (e instanceof IntegrasiError) return { ok: false, alasan: e.message, kurang: e.kurang };
    console.error("[integrasi] galat tak terduga", e);
    return { ok: false, alasan: "Data API belum bisa dimuat. Coba lagi nanti." };
  }
}

export const muatIklanApi = (platform: "google" | "tiktok", start: string, end: string) =>
  aman(platform === "google" ? googleAdsCache(start, end) : tiktokAdsCache(start, end));

export const muatYoutube = (start: string, end: string) => aman(youtubeCache(start, end));

export const muatYoutubeKpiVideos=(ids:string[])=>aman(youtubeKpiCache(ids));

export const muatRetensiYoutube = (videoId: string, akhir: string) => aman(youtubeRetensiCache(videoId, akhir));
export const muatRetensiTiktok = (start: string, end: string) => aman(tiktokRetensiCache(start, end));
