export const ADS_COLUMNS = [
  "ADVERTISER", "PRODUK", "LINK KONTEN", "TIPE IKLAN", "KETERANGAN", "STATUS",
  "FORMAT KONTEN", "CREATOR", "EDITOR", "IMPRESSION", "AVERAGE PLAY TIME",
  "THRUPLAYS", "SPEND", "LINK CLICKS", "LEADS", "NAMA IKLAN", "CAMPAIGN",
  "REACH", "3S VIEWS", "CTR %", "CPM", "HOOK RATE %", "HOLD RATE %",
  "CPL", "PERIODE MULAI", "PERIODE AKHIR",
] as const;

export type AdsRow = Record<(typeof ADS_COLUMNS)[number], string>;
export type AdsSnapshot = {
  id: number; period_start: string; period_end: string; row_count: number;
  imported_at: string; rows: AdsRow[];
};

export function selectMarketingAds(rows: AdsRow[]) {
  return rows.filter((row) => {
    const advertiser = row.ADVERTISER.trim().toLocaleUpperCase("id-ID");
    const product = row.PRODUK.trim().toLocaleUpperCase("id-ID");
    return advertiser === "RYANT" || (advertiser === "KHABIB" && product === "HOLIDAY");
  });
}

function csvRows(input: string): string[][] {
  const text = input.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"') {
      if (quoted && text[i + 1] === '"') { cell += '"'; i++; }
      else quoted = !quoted;
    } else if (ch === "," && !quoted) { row.push(cell); cell = ""; }
    else if ((ch === "\n" || ch === "\r") && !quoted) {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += ch;
  }
  if (quoted) throw new Error("Tanda kutip CSV belum ditutup.");
  if (row.length || cell) { row.push(cell); rows.push(row); }
  return rows;
}

export function parseAdsCreativeCsv(input: string) {
  const [header, ...data] = csvRows(input);
  if (!header || header.length !== ADS_COLUMNS.length || ADS_COLUMNS.some((c, i) => c !== header[i]))
    throw new Error("Kolom CSV berbeda dari Export CSV pada tab Creative.");
  if (!data.length || data.length > 10000) throw new Error("CSV harus berisi 1–10.000 iklan.");
  if (data.some((r) => r.length !== header.length)) throw new Error("Jumlah kolom pada salah satu baris CSV tidak cocok.");
  const rows = data.map((r) => Object.fromEntries(header.map((h, i) => [h, r[i]])) as AdsRow);
  const start = rows[0]["PERIODE MULAI"], end = rows[0]["PERIODE AKHIR"];
  const date = (s: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    const d = new Date(`${s}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
  };
  if (!date(start) || !date(end) || end < start || rows.some((r) => r["PERIODE MULAI"] !== start || r["PERIODE AKHIR"] !== end))
    throw new Error("Periode CSV tidak valid atau bercampur.");
  return { start, end, rows };
}

export const TARGET_CTR = 1.0;

export function normalizePostUrl(url: string | null | undefined): string {
  if (!url) return "";
  try {
    const raw = url.trim();
    if (!raw.startsWith("http://") && !raw.startsWith("https://")) return raw.toLowerCase();
    const parsed = new URL(raw);
    const path = parsed.pathname.replace(/\/+$/, "");
    return `${parsed.hostname.replace(/^www\./, "")}${path}`.toLowerCase();
  } catch {
    return (url ?? "").trim().toLowerCase().replace(/\/+$/, "");
  }
}

export type ContentAgeContext = {
  olderLinkSet?: Set<string>;
  prevPeriodStart?: string;
  urlToPublishedAt?: Record<string, string>;
};

export function getAdCtr(r: AdsRow): number {
  if (r["CTR %"] !== undefined && r["CTR %"] !== "") {
    const val = Number(r["CTR %"]);
    if (!Number.isNaN(val) && val > 0) return val;
  }
  const impressions = Number(r.IMPRESSION) || 0;
  const clicks = Number(r["LINK CLICKS"]) || 0;
  return impressions > 0 ? (clicks / impressions) * 100 : 0;
}

export function isNewContent(r: AdsRow, ctx?: ContentAgeContext): boolean {
  if (!ctx) return true;
  const link = (r["LINK KONTEN"] || "").trim();
  const nama = (r["NAMA IKLAN"] || "").trim();
  const normLink = normalizePostUrl(link);

  // 1. Jika tanggal publikasi tercatat di data sosmed / kalender:
  if (ctx.urlToPublishedAt && ctx.prevPeriodStart) {
    const pubDate = ctx.urlToPublishedAt[normLink] || (link ? ctx.urlToPublishedAt[link] : undefined);
    if (pubDate) {
      const pubDateStr = pubDate.slice(0, 10);
      return pubDateStr >= ctx.prevPeriodStart;
    }
  }

  // 2. Jika link atau nama iklan sudah pernah ada di snapshot 2 periode lalu atau lebih lama:
  if (ctx.olderLinkSet && ctx.olderLinkSet.size > 0) {
    if (normLink && ctx.olderLinkSet.has(normLink)) return false;
    if (link && ctx.olderLinkSet.has(link)) return false;
    if (nama && ctx.olderLinkSet.has(nama)) return false;
  }

  return true;
}

export function isWinningAd(r: AdsRow, ctx?: ContentAgeContext): boolean {
  return getAdCtr(r) > TARGET_CTR && isNewContent(r, ctx);
}

export function adsSummary(rows: AdsRow[], ctx?: ContentAgeContext) {
  const sum = (key: keyof AdsRow) => rows.reduce((n, r) => n + (Number(r[key]) || 0), 0);
  const impressions = sum("IMPRESSION");
  const reach = sum("REACH");
  const spend = sum("SPEND");
  const clicks = sum("LINK CLICKS");
  const leads = sum("LEADS");
  const thruplays = sum("THRUPLAYS");
  const views3s = sum("3S VIEWS");
  const links = new Set(rows.map((r, i) => r["LINK KONTEN"] || `tanpa-link-${i}`));

  const rowsWithHook = rows.filter((r) => Number(r["HOOK RATE %"]) > 0);
  const avgHookRate = rowsWithHook.length
    ? rowsWithHook.reduce((s, r) => s + Number(r["HOOK RATE %"]), 0) / rowsWithHook.length
    : 0;

  const rowsWithHold = rows.filter((r) => Number(r["HOLD RATE %"]) > 0);
  const avgHoldRate = rowsWithHold.length
    ? rowsWithHold.reduce((s, r) => s + Number(r["HOLD RATE %"]), 0) / rowsWithHold.length
    : 0;

  const rowsWithPlayTime = rows.filter((r) => Number(r["AVERAGE PLAY TIME"]) > 0);
  const avgPlayTime = rowsWithPlayTime.length
    ? rowsWithPlayTime.reduce((s, r) => s + Number(r["AVERAGE PLAY TIME"]), 0) / rowsWithPlayTime.length
    : 0;

  const winning = rows.filter((r) => r.KETERANGAN.trim().toLocaleLowerCase("id-ID") === "winning").length;
  // Winning CTR: dihitung HANYA untuk konten baru yang diupload antara periode ini atau satu periode sebelumnya
  const winningCtr = rows.filter((r) => isWinningAd(r, ctx)).length;
  // Total semua konten dengan CTR > 1% (termasuk konten lama / evergreen)
  const winningCtrTotal = rows.filter((r) => getAdCtr(r) > TARGET_CTR).length;
  const newAdsCount = rows.filter((r) => isNewContent(r, ctx)).length;
  const evergreenAdsCount = rows.length - newAdsCount;
  const active = rows.filter((r) => r.STATUS.trim().toLocaleUpperCase("id-ID") === "ACTIVE").length;

  return {
    ads: rows.length,
    newAdsCount,
    evergreenAdsCount,
    links: links.size,
    impressions,
    reach,
    spend,
    clicks,
    leads,
    thruplays,
    views3s,
    ctr: impressions ? (clicks / impressions) * 100 : 0,
    leadRate: clicks ? (leads / clicks) * 100 : 0,
    cpl: leads ? spend / leads : null,
    cpm: impressions ? (spend / impressions) * 1000 : 0,
    cpc: clicks ? spend / clicks : null,
    avgHookRate,
    avgHoldRate,
    avgPlayTime,
    winning,
    winningCtr,
    winningCtrTotal,
    active,
  };
}

export function adsByAdvertiser(rows: AdsRow[], ctx?: ContentAgeContext) {
  const groups = new Map<string, AdsRow[]>();
  for (const row of rows) {
    const key = row.ADVERTISER.trim() || "Belum ditentukan";
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  const totalClicks = rows.reduce((n, r) => n + (Number(r["LINK CLICKS"]) || 0), 0);
  const totalLeads = rows.reduce((n, r) => n + (Number(r.LEADS) || 0), 0);
  const totalSpend = rows.reduce((n, r) => n + (Number(r.SPEND) || 0), 0);

  return [...groups].map(([name, ads]) => {
    const s = adsSummary(ads, ctx);
    return {
      name,
      ...s,
      winning: ads.filter((r) => r.KETERANGAN.toLocaleLowerCase("id-ID") === "winning").length,
      clickShare: totalClicks > 0 ? (s.clicks / totalClicks) * 100 : 0,
      leadShare: totalLeads > 0 ? (s.leads / totalLeads) * 100 : 0,
      spendShare: totalSpend > 0 ? (s.spend / totalSpend) * 100 : 0,
    };
  }).sort((a, b) => b.winningCtr - a.winningCtr || b.leads - a.leads || b.clicks - a.clicks);
}

export function adsByFormat(rows: AdsRow[], ctx?: ContentAgeContext) {
  const groups = new Map<string, AdsRow[]>();
  for (const row of rows) {
    const key = row["FORMAT KONTEN"].trim() || "Lainnya";
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  return [...groups].map(([format, ads]) => ({
    format,
    ...adsSummary(ads, ctx),
  })).sort((a, b) => b.winningCtr - a.winningCtr || b.clicks - a.clicks || b.impressions - a.impressions);
}

export function adsByProduct(rows: AdsRow[], ctx?: ContentAgeContext) {
  const groups = new Map<string, AdsRow[]>();
  for (const row of rows) {
    const key = row.PRODUK.trim() || "Lainnya";
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  return [...groups].map(([product, ads]) => ({
    product,
    ...adsSummary(ads, ctx),
  })).sort((a, b) => b.winningCtr - a.winningCtr || b.leads - a.leads || b.clicks - a.clicks);
}

export function adsByCreator(rows: AdsRow[], ctx?: ContentAgeContext) {
  const groups = new Map<string, AdsRow[]>();
  for (const row of rows) {
    const key = row.CREATOR.trim() || "Tanpa Creator";
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  return [...groups].map(([creator, ads]) => {
    const summary = adsSummary(ads, ctx);
    const maxCtr = ads.reduce((max, r) => Math.max(max, getAdCtr(r)), 0);
    return {
      creator,
      ...summary,
      maxCtr,
    };
  }).sort((a, b) => b.winningCtr - a.winningCtr || b.maxCtr - a.maxCtr || b.leads - a.leads || b.clicks - a.clicks);
}

export function adsByEditor(rows: AdsRow[], ctx?: ContentAgeContext) {
  const groups = new Map<string, AdsRow[]>();
  for (const row of rows) {
    const key = row.EDITOR.trim() || "Tanpa Editor";
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  return [...groups].map(([editor, ads]) => {
    const summary = adsSummary(ads, ctx);
    const maxCtr = ads.reduce((max, r) => Math.max(max, getAdCtr(r)), 0);
    return {
      editor,
      ...summary,
      maxCtr,
    };
  }).sort((a, b) => b.winningCtr - a.winningCtr || b.maxCtr - a.maxCtr || b.leads - a.leads || b.clicks - a.clicks);
}

export type AdInsight = {
  judul: string;
  isi: string;
  nada: "baik" | "peluang" | "perlu" | "pantau";
};

export function adsInsights(rows: AdsRow[], ctx?: ContentAgeContext): AdInsight[] {
  const insights: AdInsight[] = [];
  if (!rows.length) return insights;

  // 1. Winning Content Baru (CTR > 1%) - Target Utama
  const newAds = rows.filter((r) => isNewContent(r, ctx));
  const winningNewAds = rows.filter((r) => isWinningAd(r, ctx));
  const olderWinningAds = rows.filter((r) => getAdCtr(r) > TARGET_CTR && !isNewContent(r, ctx));

  if (winningNewAds.length > 0) {
    const topCtrAd = [...winningNewAds].sort((a, b) => getAdCtr(b) - getAdCtr(a))[0];
    const topCtr = getAdCtr(topCtrAd);
    const pctWinning = newAds.length > 0 ? ((winningNewAds.length / newAds.length) * 100).toFixed(1) : "0";
    insights.push({
      judul: `${winningNewAds.length} Konten Baru Winning (CTR > 1%)`,
      isi: `${winningNewAds.length} dari ${newAds.length} konten baru (${pctWinning}%) mencapai target winning (CTR > 1%). CTR tertinggi dipegang "${topCtrAd["NAMA IKLAN"] || "Iklan"}" (${topCtr.toFixed(2)}%).${olderWinningAds.length > 0 ? ` Selain itu ada ${olderWinningAds.length} konten lama yang tetap stabil di atas 1%.` : ""}`,
      nada: "baik",
    });
  } else {
    insights.push({
      judul: "Belum ada konten baru mencapai CTR > 1%",
      isi: `Dari ${newAds.length} konten baru dalam periode ini dan 1 periode sebelumnya, belum ada yang mencapai target CTR > 1%. Evaluasi copywriting judul, visual thumbnail, atau 3 detik awal video.`,
      nada: "perlu",
    });
  }

  // 2. Daya Tarik Hook 3 Detik (Video Retention)
  const videoAds = rows.filter((r) => (Number(r["HOOK RATE %"]) || 0) > 0 && (Number(r.IMPRESSION) || 0) >= 100);
  if (videoAds.length > 0) {
    const topHook = [...videoAds].sort((a, b) => (Number(b["HOOK RATE %"]) || 0) - (Number(a["HOOK RATE %"]) || 0))[0];
    const hook = Number(topHook["HOOK RATE %"]) || 0;
    insights.push({
      judul: "Hook 3 detik terkuat",
      isi: `"${topHook["NAMA IKLAN"] || "Iklan"}" memiliki hook rate 3s tertinggi yaitu ${hook.toFixed(1)}%. Pembuka video ini sangat efektif menghentikan scroll audiens. Gunakan pola hook serupa untuk batch konten berikutnya.`,
      nada: "peluang",
    });
  }

  // 3. Konversi Konten (Click-to-Lead Rate)
  const adsWithClicks = rows.filter((r) => (Number(r["LINK CLICKS"]) || 0) >= 10 && (Number(r.LEADS) || 0) > 0);
  if (adsWithClicks.length > 0) {
    const topConverter = [...adsWithClicks].sort((a, b) => {
      const rateA = ((Number(a.LEADS) || 0) / (Number(a["LINK CLICKS"]) || 1)) * 100;
      const rateB = ((Number(b.LEADS) || 0) / (Number(b["LINK CLICKS"]) || 1)) * 100;
      return rateB - rateA;
    })[0];
    const convRate = (((Number(topConverter.LEADS) || 0) / (Number(topConverter["LINK CLICKS"]) || 1)) * 100).toFixed(1);
    insights.push({
      judul: "Konten paling relevan (Konversi Tinggi)",
      isi: `"${topConverter["NAMA IKLAN"] || "Iklan"}" menghasilkan ${topConverter.LEADS} lead dari ${topConverter["LINK CLICKS"]} klik (${convRate}% konversi klik-ke-lead). Pesan penawaran pada materi iklan ini sangat selaras dengan minat audiens.`,
      nada: "baik",
    });
  }

  // 4. Performa Berdasarkan Format Konten
  const formats = adsByFormat(rows, ctx);
  if (formats.length > 1) {
    const topFormat = [...formats].sort((a, b) => b.ctr - a.ctr)[0];
    insights.push({
      judul: `Format paling menarik: ${topFormat.format}`,
      isi: `Format ${topFormat.format} menghasilkan rata-rata CTR tertinggi sebesar ${topFormat.ctr.toFixed(2)}% dari total ${topFormat.ads} materi iklan (${topFormat.clicks} klik link).`,
      nada: "pantau",
    });
  }

  // 5. Evaluasi Konten Tanpa Lead / CTA Lemah
  const zeroLeadAds = rows.filter((r) => (Number(r.LEADS) || 0) === 0);
  if (zeroLeadAds.length > 0) {
    insights.push({
      judul: `${zeroLeadAds.length} konten belum menghasilkan lead`,
      isi: `Ada ${zeroLeadAds.length} materi iklan yang belum menghasilkan lead sama sekali. Evaluasi hook pembuka, kejelasan penawaran (offer), atau arahkan call-to-action (CTA) yang lebih spesifik.`,
      nada: "perlu",
    });
  }

  return insights;
}
