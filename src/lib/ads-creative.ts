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

export const MARKETING_PRODUCTS = ["HOLIDAY", "REGULER", "3 BULAN", "2 BULAN", "1 BULAN", "2 MINGGU", "ROMBONGAN"] as const;
export const MARKETING_ADVERTISERS = ["RYANT"] as const;

export function selectMarketingAds(rows: AdsRow[]) {
  const products = new Set<string>(MARKETING_PRODUCTS);
  const advertisers = new Set<string>(MARKETING_ADVERTISERS);
  return rows.filter((row) =>
    products.has(row.PRODUK.trim().toLocaleUpperCase("id-ID")) ||
    advertisers.has(row.ADVERTISER.trim().toLocaleUpperCase("id-ID"))
  );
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

export function adsSummary(rows: AdsRow[]) {
  const sum = (key: keyof AdsRow) => rows.reduce((n, r) => n + (Number(r[key]) || 0), 0);
  const impressions = sum("IMPRESSION"), spend = sum("SPEND"), clicks = sum("LINK CLICKS"), leads = sum("LEADS");
  const links = new Set(rows.map((r, i) => r["LINK KONTEN"] || `tanpa-link-${i}`));
  return { ads: rows.length, links: links.size, impressions, spend, clicks, leads,
    ctr: impressions ? clicks / impressions * 100 : 0, cpl: leads ? spend / leads : null };
}

export function adsByAdvertiser(rows: AdsRow[]) {
  const groups = new Map<string, AdsRow[]>();
  for (const row of rows) {
    const key = row.ADVERTISER.trim() || "Belum ditentukan";
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  return [...groups].map(([name, ads]) => ({ name, ...adsSummary(ads),
    winning: ads.filter((r) => r.KETERANGAN.toLocaleLowerCase("id-ID") === "winning").length,
  })).sort((a, b) => b.spend - a.spend);
}
