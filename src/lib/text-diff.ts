export type Potongan = { t: string; k: "sama" | "hapus" | "tambah" };

/** Buang teks yang dicoret penulis: di naskah, coretan berarti "tidak dipakai lagi". */
export function tanpaCoretan(value: unknown): unknown {
  if (Array.isArray(value)) return value.filter((v) => !(v && typeof v === "object" && (v as { styles?: { strike?: boolean } }).styles?.strike)).map(tanpaCoretan);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, k === "props" || k === "styles" ? v : tanpaCoretan(v)]));
}

/** Bandingkan per kata. Bila hampir semua berubah, tampilkan utuh lama lalu baru supaya tetap terbaca. */
export function bandingkanKata(lama: string, baru: string): Potongan[] {
  if (lama === baru) return lama ? [{ t: lama, k: "sama" }] : [];
  const utuh = (): Potongan[] => [...(lama ? [{ t: lama, k: "hapus" as const }] : []), ...(baru ? [{ t: baru, k: "tambah" as const }] : [])];
  const a = lama.split(/(\s+)/).filter(Boolean), b = baru.split(/(\s+)/).filter(Boolean);
  if (!a.length || !b.length || a.length * b.length > 1_000_000) return utuh();
  const w = b.length + 1, len = new Uint32Array((a.length + 1) * w);
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--)
    len[i * w + j] = a[i] === b[j] ? len[(i + 1) * w + j + 1] + 1 : Math.max(len[(i + 1) * w + j], len[i * w + j + 1]);
  const out: Potongan[] = [];
  const push = (t: string, k: Potongan["k"]) => { const last = out.at(-1); if (last?.k === k) last.t += t; else out.push({ t, k }); };
  let i = 0, j = 0, sama = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) { if (a[i].trim()) sama++; push(a[i], "sama"); i++; j++; }
    else if (j >= b.length || (i < a.length && len[(i + 1) * w + j] >= len[i * w + j + 1])) push(a[i++], "hapus");
    else push(b[j++], "tambah");
  }
  const kata = (x: string[]) => x.filter((t) => t.trim()).length;
  return sama / Math.max(1, Math.min(kata(a), kata(b))) < 0.3 ? utuh() : out;
}
