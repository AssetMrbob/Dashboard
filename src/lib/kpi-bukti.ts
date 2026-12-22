/** Satu baris bukti di detail KPI. `dihitung` false = tercatat, tetapi tidak menambah nilai. */
export type Bukti = { judul: string; url?: string | null; tanggal?: string | null; ket?: string; dihitung: boolean };

/** Hanya alamat http(s) atau halaman internal dashboard yang boleh dijadikan tautan. */
export function buktiHref(raw: string | null | undefined): string | null {
  const url = raw?.trim();
  if (!url) return null;
  if (url.startsWith("/")) return url.startsWith("//") || url.includes("\\") ? null : url;
  try {
    const u = new URL(url);
    return (u.protocol === "https:" || u.protocol === "http:") && !u.username && !u.password ? u.href : null;
  } catch { return null; }
}

/** Yang dihitung di atas, lalu tanggal terbaru. */
export const urutkanBukti = (rows: Bukti[]): Bukti[] =>
  [...rows].sort((a, b) => Number(b.dihitung) - Number(a.dihitung) || (b.tanggal ?? "").localeCompare(a.tanggal ?? ""));

/** Indikator yang diisi manual wajib punya bukti: link yang valid atau catatan. */
export const punyaBuktiManual = (link: string | null | undefined, catatan: string | null | undefined) =>
  /^https?:\/\//i.test(link?.trim() ?? "") || Boolean(catatan?.trim());
