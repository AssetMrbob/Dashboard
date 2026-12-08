// Dipakai di server (halaman request) dan klien, jadi tidak boleh berada di file "use client".
const para = (text: string) => ({ id: crypto.randomUUID(), type: "paragraph", props: {}, content: text ? [{ type: "text", text, styles: {} }] : [], children: [] });

/** Isi awal dokumen request: brief pemohon menjadi isi naskah; kosong bila belum ada brief (diisi tim). */
export function requestDocSeed(brief: string | null | undefined): unknown[] {
  const lines = (brief ?? "").replace(/\r/g, "").split("\n").map((l) => l.trimEnd());
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
  while (lines.length && !lines[0].trim()) lines.shift();
  return lines.length ? lines.map((l) => para(l)) : [para("")];
}
