/**
 * Penanda [[jenis: isi]] di akhir/dalam jawaban model. Judul, saran lanjutan, dan memory ikut dalam
 * satu jawaban sehingga tidak perlu panggilan API tambahan. Aman untuk teks yang datang terpotong-potong.
 */
export type Marker = { kind: "judul" | "lanjutan" | "memori" | "visual"; value: string };
const KINDS = ["judul", "lanjutan", "memori", "visual"];

export function createMarkerParser(knownVisual: (id: string) => boolean) {
  let buf = "";
  const markers: Marker[] = [];
  const couldBeMarker = (s: string) => { const b = s.slice(2).trimStart().toLowerCase(); return KINDS.some((k) => k.startsWith(b) || b.startsWith(k)); };
  function drain(final: boolean): string {
    let out = "";
    while (buf) {
      const open = buf.indexOf("[[");
      if (open < 0) {
        const keep = !final && buf.endsWith("[") ? 1 : 0;
        out += buf.slice(0, buf.length - keep); buf = keep ? "[" : ""; break;
      }
      out += buf.slice(0, open); buf = buf.slice(open);
      if (!couldBeMarker(buf)) { out += "[["; buf = buf.slice(2); continue; }
      const close = buf.indexOf("]]");
      if (close < 0) {
        if (buf.length > 700) { out += "[["; buf = buf.slice(2); continue; }
        if (final) buf = ""; // penanda terpotong batas token: dibuang, bukan ditampilkan
        break;
      }
      const m = buf.slice(2, close).match(/^\s*(judul|lanjutan|memori|visual)\s*:\s*([\s\S]*)$/i);
      buf = buf.slice(close + 2);
      if (!m) continue;
      const marker = { kind: m[1].toLowerCase() as Marker["kind"], value: m[2].trim() };
      if (marker.kind === "visual") { if (knownVisual(marker.value)) { markers.push(marker); out += `\n\n[[visual:${marker.value}]]\n\n`; } }
      else if (marker.value) markers.push(marker);
    }
    return out;
  }
  return { push: (t: string) => { buf += t; return drain(false); }, end: () => drain(true), markers };
}

export const cleanTitle = (s: string) => s.replace(/["“”*#\[\]<>]/g, "").replace(/\s+/g, " ").trim().replace(/[.:]+$/, "").slice(0, 70).trim();
/** Judul cadangan dari pertanyaan pertama. */
export function fallbackTitle(q: string): string {
  const t = cleanTitle(q);
  return (t.length > 48 ? t.slice(0, 48).replace(/\s+\S*$/, "") + "…" : t) || "Percakapan baru";
}
/** Saran adalah kalimat user; tawaran atau pertanyaan balik dari model dibuang. */
const TANYA_BALIK = /^(mau|ingin|perlu|boleh|sebut(kan)?)\b.*\b(saya|kamu|anda)\b|\bsaya (sesuaikan|buatkan|bandingkan|bantu|ambil)\b|\b(kamu|anda)\b|^pertanyaan\b[\s\d.:?]*$/i;
export const parseSuggestions = (m: Marker[]) => m.filter((x) => x.kind === "lanjutan").flatMap((x) => x.value.split("|")).map((s) => s.trim().slice(0, 120)).filter((s) => s && !TANYA_BALIK.test(s)).map((s) => s[0].toUpperCase() + s.slice(1)).slice(0, 3);
