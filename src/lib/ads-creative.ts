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

export function getAdCtr(r: AdsRow): number {
  if (r["CTR %"] !== undefined && r["CTR %"] !== "") {
    const val = Number(r["CTR %"]);
    if (!Number.isNaN(val) && val > 0) return val;
  }
  const impressions = Number(r.IMPRESSION) || 0;
  const clicks = Number(r["LINK CLICKS"]) || 0;
  return impressions > 0 ? (clicks / impressions) * 100 : 0;
}

export function isWinningAd(r: AdsRow): boolean {
  return getAdCtr(r) > TARGET_CTR;
}

export function adsSummary(rows: AdsRow[]) {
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
  const winningCtr = rows.filter(isWinningAd).length;
  const active = rows.filter((r) => r.STATUS.trim().toLocaleUpperCase("id-ID") === "ACTIVE").length;

  return {
    ads: rows.length,
    links: links.size,
    impressions,
    reach,
    spend,
    clicks,
    leads,
    thruplays,
    views3s,
    ctr: impressions ? (clicks / impressions) * 100 : 0,
    cpl: leads ? spend / leads : null,
    cpm: impressions ? (spend / impressions) * 1000 : 0,
    cpc: clicks ? spend / clicks : null,
    avgHookRate,
    avgHoldRate,
    avgPlayTime,
    winning,
    winningCtr,
    active,
  };
}

export function adsByAdvertiser(rows: AdsRow[]) {
  const groups = new Map<string, AdsRow[]>();
  for (const row of rows) {
    const key = row.ADVERTISER.trim() || "Belum ditentukan";
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  const totalSpend = rows.reduce((n, r) => n + (Number(r.SPEND) || 0), 0);
  const totalLeads = rows.reduce((n, r) => n + (Number(r.LEADS) || 0), 0);

  return [...groups].map(([name, ads]) => {
    const s = adsSummary(ads);
    return {
      name,
      ...s,
      winning: ads.filter((r) => r.KETERANGAN.toLocaleLowerCase("id-ID") === "winning").length,
      spendShare: totalSpend > 0 ? (s.spend / totalSpend) * 100 : 0,
      leadShare: totalLeads > 0 ? (s.leads / totalLeads) * 100 : 0,
    };
  }).sort((a, b) => b.spend - a.spend);
}

export function adsByFormat(rows: AdsRow[]) {
  const groups = new Map<string, AdsRow[]>();
  for (const row of rows) {
    const key = row["FORMAT KONTEN"].trim() || "Lainnya";
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  return [...groups].map(([format, ads]) => ({
    format,
    ...adsSummary(ads),
  })).sort((a, b) => b.spend - a.spend);
}

export function adsByProduct(rows: AdsRow[]) {
  const groups = new Map<string, AdsRow[]>();
  for (const row of rows) {
    const key = row.PRODUK.trim() || "Lainnya";
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  return [...groups].map(([product, ads]) => ({
    product,
    ...adsSummary(ads),
  })).sort((a, b) => b.spend - a.spend);
}

export function adsByCreator(rows: AdsRow[]) {
  const groups = new Map<string, AdsRow[]>();
  for (const row of rows) {
    const key = row.CREATOR.trim() || "Tanpa Creator";
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  return [...groups].map(([creator, ads]) => {
    const summary = adsSummary(ads);
    const maxCtr = ads.reduce((max, r) => Math.max(max, getAdCtr(r)), 0);
    return {
      creator,
      ...summary,
      maxCtr,
    };
  }).sort((a, b) => b.winningCtr - a.winningCtr || b.leads - a.leads || b.spend - a.spend);
}

export function adsByEditor(rows: AdsRow[]) {
  const groups = new Map<string, AdsRow[]>();
  for (const row of rows) {
    const key = row.EDITOR.trim() || "Tanpa Editor";
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  return [...groups].map(([editor, ads]) => {
    const summary = adsSummary(ads);
    const maxCtr = ads.reduce((max, r) => Math.max(max, getAdCtr(r)), 0);
    return {
      editor,
      ...summary,
      maxCtr,
    };
  }).sort((a, b) => b.winningCtr - a.winningCtr || b.leads - a.leads || b.spend - a.spend);
}

export type AdInsight = {
  judul: string;
  isi: string;
  nada: "baik" | "peluang" | "perlu" | "pantau";
};

export function adsInsights(rows: AdsRow[]): AdInsight[] {
  const insights: AdInsight[] = [];
  if (!rows.length) return insights;

  const totalSpend = rows.reduce((n, r) => n + (Number(r.SPEND) || 0), 0);
  const totalLeads = rows.reduce((n, r) => n + (Number(r.LEADS) || 0), 0);
  const avgCpl = totalLeads ? totalSpend / totalLeads : 0;
  const idr = (n: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n);

  // 1. Winning Content (CTR > 1%) - Target Utama
  const winningCtrAds = rows.filter(isWinningAd);
  if (winningCtrAds.length > 0) {
    const topCtrAd = [...winningCtrAds].sort((a, b) => getAdCtr(b) - getAdCtr(a))[0];
    const topCtr = getAdCtr(topCtrAd);
    insights.push({
      judul: `${winningCtrAds.length} Konten Winning (CTR > 1%)`,
      isi: `${winningCtrAds.length} dari ${rows.length} iklan (${((winningCtrAds.length / rows.length) * 100).toFixed(1)}%) mencapai target winning (CTR > 1%). CTR tertinggi dipegang "${topCtrAd["NAMA IKLAN"] || "Iklan"}" dengan CTR ${topCtr.toFixed(2)}%.`,
      nada: "baik",
    });
  } else {
    insights.push({
      judul: "Belum ada konten mencapai CTR > 1%",
      isi: "Belum ada iklan dengan CTR > 1% dalam periode ini. Evaluasi copywriting judul, visual thumbnail, atau target audience untuk meningkatkan rasio klik.",
      nada: "perlu",
    });
  }

  // 2. Winning Ad Paling Efisien berdasarkan CPL
  const winningAds = rows.filter(
    (r) => (isWinningAd(r) || r.KETERANGAN.trim().toLocaleLowerCase("id-ID") === "winning") && (Number(r.LEADS) || 0) > 0
  );
  if (winningAds.length > 0) {
    const bestWinning = [...winningAds].sort((a, b) => {
      const cplA = (Number(a.SPEND) || 0) / (Number(a.LEADS) || 1);
      const cplB = (Number(b.SPEND) || 0) / (Number(b.LEADS) || 1);
      return cplA - cplB || (Number(b.LEADS) || 0) - (Number(a.LEADS) || 0);
    })[0];
    const leads = Number(bestWinning.LEADS) || 0;
    const spend = Number(bestWinning.SPEND) || 0;
    const cpl = Math.round(spend / leads);
    insights.push({
      judul: "Creative winning paling efisien",
      isi: `"${bestWinning["NAMA IKLAN"] || "Iklan"}" (${bestWinning.PRODUK}) menghasilkan ${leads} lead dengan CPL hemat ${idr(cpl)} (CTR ${getAdCtr(bestWinning).toFixed(2)}%).`,
      nada: "baik",
    });
  }

  // 3. Daya Tarik Hook Rate
  const videoAds = rows.filter((r) => (Number(r["HOOK RATE %"]) || 0) > 0 && (Number(r.IMPRESSION) || 0) >= 100);
  if (videoAds.length > 0) {
    const topHook = [...videoAds].sort((a, b) => (Number(b["HOOK RATE %"]) || 0) - (Number(a["HOOK RATE %"]) || 0))[0];
    const hook = Number(topHook["HOOK RATE %"]) || 0;
    insights.push({
      judul: "Hook 3 detik terkuat",
      isi: `"${topHook["NAMA IKLAN"] || "Iklan"}" memiliki hook rate 3s ${hook.toFixed(1)}% dari ${new Intl.NumberFormat("id-ID").format(Number(topHook.IMPRESSION) || 0)} impresi. Pola pembuka video ini sangat efektif menarik audiens.`,
      nada: "peluang",
    });
  }

  // 4. Peringatan CPL Tinggi atau Tanpa Lead
  const zeroLeadHighSpend = rows.filter((r) => (Number(r.SPEND) || 0) > 100000 && (Number(r.LEADS) || 0) === 0);
  if (zeroLeadHighSpend.length > 0) {
    const totalWasted = zeroLeadHighSpend.reduce((s, r) => s + (Number(r.SPEND) || 0), 0);
    insights.push({
      judul: `${zeroLeadHighSpend.length} iklan tanpa lead`,
      isi: `Ada ${zeroLeadHighSpend.length} iklan dengan total belanja ${idr(totalWasted)} belum menghasilkan lead sama sekali. Perlu penyesuaian materi hook, offer, atau pausing iklan.`,
      nada: "perlu",
    });
  }

  // 5. Sebaran Advertiser
  const advertisers = adsByAdvertiser(rows);
  if (advertisers.length > 0) {
    const topAdv = advertisers[0];
    insights.push({
      judul: `Kontributor utama: ${topAdv.name}`,
      isi: `${topAdv.name} menyumbang ${topAdv.leads} lead (${topAdv.leadShare.toFixed(1)}% dari total) dengan belanja ${idr(topAdv.spend)}.`,
      nada: "pantau",
    });
  }

  return insights;
}
