import { MEMORY_CATEGORIES, type Memory, type MemoryCategory } from "./types";
import type { Marker } from "./markers";

/** Aturan memory pribadi: fungsi murni agar bisa diuji. */
const RAHASIA = /\b(password|passwd|kata sandi|sandi|pin|otp|api[ _-]?key|token|secret|rahasia|credential|kredensial|bearer|rekening|no\.? ?ktp|nik|kartu kredit)\b|sk-[a-z0-9_-]{8,}|eyJ[a-z0-9_-]{10,}|\b\d{12,}\b|[\w.+-]+@[\w-]+\.\w+/i;
const SENSITIF = /\b(agama|penyakit|diagnosa|hamil|gaji|hutang|utang|politik|orientasi|bercerai|depresi)\b/i;
/** Angka performa berubah tiap hari: sumbernya harus data live, bukan memory. */
const ANGKA_BISNIS = /(\d[\d.,]*\s*(%|persen|ribu|juta|rb|jt|k\b)?)[^.]{0,40}\b(kpi|leads?|views?|reach|follower|engagement|er|ctr|target|skor|retention|retensi|hook)\b|\b(kpi|leads?|views?|reach|follower|engagement|er|ctr|target|skor|retention|retensi|hook)\b[^.]{0,40}\d/i;
const STOP = new Set(["yang", "dan", "atau", "untuk", "dengan", "dari", "saya", "user", "kamu", "anda", "adalah", "lebih", "agar", "pada", "ingin", "suka", "jawaban", "dalam", "tidak", "bisa", "akan", "sudah"]);

export const tokens = (s: string) => new Set(s.toLowerCase().normalize("NFKD").split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 2 && !STOP.has(w)).map((w) => w.slice(0, 5)));
function overlap(a: Set<string>, b: Set<string>) { let n = 0; a.forEach((x) => { if (b.has(x)) n++; }); return n; }
export function similarity(a: string, b: string): number {
  const x = tokens(a), y = tokens(b);
  const n = overlap(x, y), u = x.size + y.size - n;
  return u ? n / u : 0;
}
export const isSecret = (s: string) => RAHASIA.test(s) || SENSITIF.test(s);

export type MemoryDraft = { category: MemoryCategory; content: string; replace: string | null };
/**
 * Memory otomatis hanya diterima bila isinya benar-benar berasal dari kalimat user pada giliran ini.
 * Ini menutup jalur prompt injection dari data dashboard dan mencegah asumsi AI menjadi "fakta".
 */
export function acceptMemory(markers: Marker[], userText: string, existing: Pick<Memory, "id" | "category" | "content">[]): MemoryDraft | null {
  const user = tokens(userText);
  for (const m of markers) {
    if (m.kind !== "memori") continue;
    const [rawCat, ...rest] = m.value.split("|");
    const category = rawCat.trim().toLowerCase() as MemoryCategory;
    const content = rest.join("|").replace(/[\[\]<>]/g, "").replace(/\s+/g, " ").trim();
    if (!MEMORY_CATEGORIES.includes(category) || content.length < 8 || content.length > 240) continue;
    if (isSecret(content) || isSecret(userText) || ANGKA_BISNIS.test(content)) continue;
    const want = tokens(content);
    if (!want.size || overlap(want, user) / want.size < 0.5) continue;
    if (existing.some((e) => similarity(e.content, content) >= 0.75)) return null;
    // Konflik: bahasa & format bernilai tunggal; selain itu ganti yang topiknya sangat mirip.
    const conflict = existing.find((e) => e.category === category && (category === "bahasa" || similarity(e.content, content) >= (category === "format" ? 0.25 : 0.45)));
    return { category, content, replace: conflict?.id ?? null };
  }
  return null;
}

/**
 * Permintaan ingat yang eksplisit ("Ingat: ...", "mulai sekarang ...") tidak boleh bergantung pada model menulis penanda.
 * Hasilnya tetap melewati semua saringan acceptMemory.
 */
export function explicitMemory(userText: string): Marker[] {
  const x = userText.trim().match(/^(?:tolong\s+|mohon\s+)?(?:(?:ingat|simpan (?:ke|di|dalam) memory)(?:\s+(?:ya|ini|bahwa|kalau))*\s*[:,]\s*|(?:ingat|simpan (?:ke|di|dalam) memory)\s+(?:bahwa|kalau)\s+|(?=mulai sekarang\b))([^.!?\n]+)([.!?\n]|$)/i);
  if (!x || x[2] === "?") return [];
  const isi = x[1].trim().slice(0, 240);
  const kategori = /\bbahasa (indonesia|inggris|jawa)\b|\benglish\b/i.test(isi) ? "bahasa" : /\b(jawab\w*|format|tabel|poin|singkat|ringkas)\b/i.test(isi) ? "format" : "pekerjaan";
  return [{ kind: "memori", value: `${kategori} | ${isi}` }];
}

/** Pilih memory relevan saja: preferensi format/bahasa selalu, sisanya menurut kecocokan. */
export function relevantMemories<T extends Pick<Memory, "category" | "content"> & { relevance?: number }>(all: T[], question: string, max = 8, maxChars = 900): T[] {
  const q = tokens(question);
  const scored = all.map((m) => ({ m, s: (m.category === "format" || m.category === "bahasa" ? 100 : m.category === "pekerjaan" ? 10 : 0) + overlap(tokens(m.content), q) * 20 + (m.relevance ?? 50) / 100 }));
  const out: T[] = []; let chars = 0;
  for (const { m, s } of scored.sort((a, b) => b.s - a.s)) {
    if (s < 2 || out.length >= max || chars + m.content.length > maxChars) continue;
    out.push(m); chars += m.content.length;
  }
  return out;
}
