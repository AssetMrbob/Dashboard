/** Waktu singkat ala YouTube/IG: "baru saja", "5 mnt", "2 jam", "3 hr", lalu tanggal. */
export function waktuSingkat(iso: string | null | undefined, now = Date.now()): string {
  const t = iso ? new Date(iso).getTime() : NaN;
  if (!Number.isFinite(t)) return "";
  const menit = Math.floor((now - t) / 60000);
  if (menit < 1) return "baru saja";
  if (menit < 60) return `${menit} mnt`;
  if (menit < 24 * 60) return `${Math.floor(menit / 60)} jam`;
  if (menit < 7 * 24 * 60) return `${Math.floor(menit / 1440)} hr`;
  const tahun = (d: number) => new Date(d).toLocaleString("id-ID", { year: "numeric", timeZone: "Asia/Jakarta" });
  return new Date(t).toLocaleDateString("id-ID", { day: "numeric", month: "short", ...(tahun(t) === tahun(now) ? {} : { year: "numeric" }), timeZone: "Asia/Jakarta" });
}

/** Pecah teks menjadi potongan biasa dan tautan http(s), supaya link Drive dll. bisa diklik. */
export function pecahTautan(text: string): { text: string; href?: string }[] {
  const out: { text: string; href?: string }[] = [];
  let last = 0;
  for (const m of text.matchAll(/https?:\/\/[^\s<>"]+/gi)) {
    const url = m[0].replace(/[.,!?;:)\]]+$/, "");
    if (m.index > last) out.push({ text: text.slice(last, m.index) });
    out.push({ text: url, href: url });
    last = m.index + url.length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}

export type StatusStage = "open" | "review" | "done";
/** Label status koreksi; pemberi komentar melihat "Perlu dicek", penulis melihat "Menunggu dicek". */
export const statusKoreksi = (stage: StatusStage, reviewer: boolean) =>
  stage === "done" ? "Sudah ACC" : stage === "review" ? (reviewer ? "Perlu dicek" : "Menunggu dicek") : "Belum direvisi";
