import type { Role } from "@/lib/types";
import { detectPeriode } from "./period";
import type { DataCall, Sumber } from "./types";

/**
 * Menentukan data yang perlu diambil SEBELUM memanggil model (tanpa biaya API), supaya kebanyakan
 * pertanyaan selesai dalam satu panggilan. Model masih bisa meminta tambahan lewat alat ambil_data.
 */
export type PlanInput = {
  question: string; role: Role; allowed: Sumber[]; pageSources: Sumber[]; pagePlatform: DataCall["platform"]; pageMember: string | null;
  members: string[]; lastCalls: DataCall[]; hasHistory: boolean;
  /** Ada naskah/kartu QC yang sedang dibuka: pertanyaan dianggap tentang item itu kecuali jelas menyebut data lain. */
  pageItem?: boolean;
};
const R = {
  tim: /\b(tim|team|anggota|siapa|member|divisi|bawahan)\b/i,
  kpi: /\b(kpi|target|skor|scorecard|pencapaian)\b/i,
  todo: /\b(to-?do|tugas|pekerjaan|task|belum selesai|prioritas\w*|diprioritaskan|deadline|urutan kerja)\b/i,
  laporan: /\b(laporan|daily report|report harian|kendala)\b/i,
  umum: /\b(performa|kinerja|produktivitas|produktif|ringkasan|evaluasi|disiplin|kedisiplinan|improvement)\b/i,
  konten: /\b(konten|engagement|retention|retensi|hook|caption|video|reels?|feed|carousel|viral|postingan|editing)\b/i,
  sosmed: /\b(follower\w*|reach|views?|akun|instagram|tiktok|sosmed|ig)\b/i,
  iklan: /\b(leads?|iklan|ads|ctr|materi iklan|campaign|creative ads)\b/i,
  project: /\b(project|proyek)\b/i,
  jadwal: /\b(jadwal|kalender|tayang|naskah|upload)\b/i,
  youtube: /\byoutube\b/i,
  halaman: /\b(halaman ini|data ini|periode ini|bulan ini|minggu ini|hari ini|analisis|analisa|ringkas\w*|rekomendasi|jelaskan|bandingkan|kenapa|mengapa|penyebab|menurun|turun|naik)\b/i,
  kreatif: /\b(buatkan|bantu( saya)? (menyusun|menulis|membuat)|tuliskan|checklist|ide|struktur|contoh|terjemahkan|template|agenda|bagaimana menulis)\b/i,
};

export function planData(i: PlanInput): DataCall[] {
  const q = i.question;
  const periode = detectPeriode(q);
  const platform: DataCall["platform"] = /tiktok/i.test(q) ? "tiktok" : /instagram|\big\b/i.test(q) ? "instagram" : /google/i.test(q) ? "google" : /\bmeta\b|facebook/i.test(q) ? "meta" : i.pagePlatform;
  const named = i.members.find((m) => new RegExp(`(^|[^\\p{L}])${m.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^\\p{L}]|$)`, "iu").test(q)) ?? null;
  const self = /\b(saya|aku|gue|ku)\b/i.test(q) && !/tim saya/i.test(q);
  const call = (sumber: Sumber, extra: Partial<DataCall> = {}): DataCall => ({ sumber, periode, anggota: null, platform: null, kata_kunci: null, ...extra });
  const manager = i.role !== "member";
  const team = manager && !named && (R.tim.test(q) || (i.role === "super_admin" && !self));
  const person = named ?? (self ? "saya" : i.pageMember);
  const want: DataCall[] = [];
  // Di halaman satu item, "menurutmu gimana", "evaluasi", "hook-nya", dst. berarti item itu, bukan kalender/konten umum.
  const item = !!i.pageItem;
  if (item) want.push(call("item", { periode: null }));
  const performa = /\b(views?|reach|engagement|er|performa|tayangan|ditonton|retention|retensi|follower\w*|like\w*)\b/i;

  // "retention video ini" di halaman YouTube/Iklan berarti video pada halaman itu, bukan konten sosmed.
  const bare = R.konten.test(q) && !R.sosmed.test(q) && !R.iklan.test(q) && !R.youtube.test(q) && !R.kreatif.test(q);
  const yt = R.youtube.test(q) || (bare && i.pageSources[0] === "youtube"), ads = !yt && (R.iklan.test(q) || (bare && i.pageSources[0] === "iklan"));
  const curve = /\b(kurva|retention|retensi)\b/i.test(q);
  if (yt) want.push(call("youtube"));
  if (ads) want.push(call("iklan", { platform: platform === "google" || platform === "tiktok" || platform === "meta" ? platform : curve ? "tiktok" : null }));
  const social = platform === "tiktok" ? "tiktok" as const : platform === "instagram" ? "instagram" as const : null;
  if (R.konten.test(q) && !ads && !yt && !R.kreatif.test(q) && (!item || performa.test(q))) want.push(call("konten", { platform: social, anggota: named ?? (/(konten|video|reels) (saya|ku)\b|kontenku/i.test(q) ? "saya" : null) }));
  if (R.kpi.test(q)) want.push(team ? call("kpi_tim") : call("kpi", { anggota: person }));
  // Nama platform saja pada pertanyaan konten tidak perlu data akun.
  if (R.sosmed.test(q) && !R.iklan.test(q) && !R.youtube.test(q) && (!item || performa.test(q)) && (!want.some((w) => w.sumber === "konten") || /\b(follower\w*|akun|reach)\b/i.test(q))) want.push(call("sosmed", { platform: social }));
  if (R.todo.test(q)) want.push(call("todo", { anggota: person }));
  if (R.laporan.test(q)) want.push(team ? call("tim") : call("laporan", { anggota: person }));
  if (R.project.test(q)) want.push(call("project", { anggota: person }));
  if ((item ? /\b(jadwal|kalender)\b/i.test(q) : R.jadwal.test(q)) && !R.kreatif.test(q)) want.push(call("jadwal"));
  if (R.umum.test(q) && !item && !want.some((w) => w.sumber === "konten" || w.sumber === "iklan" || w.sumber === "youtube" || w.sumber === "sosmed")) want.push(team ? call("tim") : call("ringkasan", { anggota: person }));
  if (team && /\b(siapa|bandingkan|kedua tim|masing-masing tim)\b/i.test(q) && !want.some((w) => w.sumber === "tim" || w.sumber === "kpi_tim")) want.push(call("tim"));

  let picked = want;
  // Lanjutan di halaman item ("bandingkan dengan bulan lalu") tetap boleh memakai sumber jawaban sebelumnya.
  if (item && want.length === 1 && i.hasHistory && periode) picked = [...want, ...i.lastCalls.filter((c) => c.sumber !== "item").map((c) => ({ ...c, periode }))];
  if (!picked.length && !R.kreatif.test(q)) {
    // Pertanyaan lanjutan ("terus kenapa?", "bandingkan dengan bulan lalu") memakai sumber jawaban sebelumnya.
    if (i.hasHistory && i.lastCalls.length && (periode || R.halaman.test(q) || q.length < 80)) picked = i.lastCalls.map((c) => ({ ...c, periode: periode ?? c.periode }));
    else if (R.halaman.test(q)) picked = i.pageSources.map((s) => call(s, { platform: s === "konten" || s === "sosmed" ? social : s === "iklan" ? platform : null, anggota: i.pageMember }));
  }
  const seen = new Set<string>();
  return picked.filter((c) => i.allowed.includes(c.sumber) && !seen.has(c.sumber) && !!seen.add(c.sumber)).slice(0, 2);
}

/** Model ringan hanya untuk sapaan/pertanyaan pendek yang tidak menyentuh data maupun analisis. */
export function isSimple(question: string, calls: DataCall[], hadData: boolean): boolean {
  return !calls.length && !hadData && question.length < 140 && !/\b(analisis|analisa|strategi|rekomendasi|bandingkan|kenapa|mengapa|evaluasi|rencana)\b/i.test(question);
}
