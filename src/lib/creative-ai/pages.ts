import type { Role } from "@/lib/types";
import type { DataCall, Sumber } from "./types";

/**
 * Registry konteks halaman. Menambah halaman baru = menambah satu entri di sini.
 * Dipakai browser (judul & saran) DAN server (validasi izin). Parameter dari browser hanya petunjuk:
 * server memeriksa ulang periode, anggota, dan konten lewat RLS (context.ts).
 */
type Viewer = { role: Role; teamSlug?: string | null };
type Prompts = { all?: string[]; member?: string[]; leader?: string[]; super_admin?: string[] };
export type PageDef = {
  id: string; title: string; match: RegExp;
  allowed?: (v: Viewer) => boolean;
  /** Data yang diambil saat pertanyaan merujuk "halaman ini" tanpa kata kunci khusus. */
  data: Partial<Record<Role, Sumber[]>> & { all?: Sumber[] };
  prompts: Prompts;
};
const sosmed = (v: Viewer) => v.role === "super_admin" || v.teamSlug === "sosmed";
const marketing = (v: Viewer) => v.role === "super_admin" || v.teamSlug === "marketing";
const manager = (v: Viewer) => v.role !== "member";
const spv = (v: Viewer) => v.role === "super_admin";
const P = "^/preview-dashboard/";
const re = (s: string) => new RegExp(P + s + "/?$");

export const PAGES: PageDef[] = [
  { id: "overview", title: "Overview", match: re("(staff-v3|leader-v3|spv-live)"), data: { member: ["ringkasan"], leader: ["tim"], super_admin: ["tim"] }, prompts: {
    member: ["Bagaimana performa saya bulan ini?", "KPI apa yang belum mencapai target?", "Apa yang harus saya prioritaskan?", "Berikan ringkasan performa periode ini."],
    leader: ["Bagaimana performa tim saya?", "KPI tim mana yang belum tercapai?", "Siapa yang membutuhkan improvement?", "Apa yang harus saya prioritaskan?"],
    super_admin: ["Berikan ringkasan performa periode ini.", "Bandingkan performa kedua tim.", "Siapa yang membutuhkan improvement?", "Apa penyebab perbedaan performa tim?"] } },
  { id: "kpi", title: "KPI Scorecard", match: re("kpi-v3"), data: { all: ["kpi"] }, prompts: {
    all: ["Analisis pencapaian KPI ini.", "KPI mana yang membutuhkan perhatian?", "Apa penyebab target belum tercapai?", "Berikan rekomendasi improvement."] } },
  { id: "kpi-management", title: "Target KPI", match: re("kpi-management-v3"), allowed: manager, data: { all: ["kpi_tim"] }, prompts: {
    all: ["KPI tim mana yang belum tercapai?", "Siapa yang membutuhkan improvement?", "Berikan rekomendasi strategi manajerial."] } },
  { id: "social", title: "Content Analytics", match: re("social-v3"), allowed: sosmed, data: { all: ["konten", "sosmed"] }, prompts: {
    all: ["Konten mana yang memiliki performa terbaik?", "Mengapa performa konten menurun?", "Analisis kualitas hook dan retention video.", "Berikan rekomendasi strategi konten berikutnya."] } },
  { id: "ads", title: "Creative Iklan", match: re("creative-v3"), allowed: marketing, data: { all: ["iklan"] }, prompts: {
    all: ["Konten mana yang menghasilkan leads terbanyak?", "Bagaimana tren leads bulan ini?", "Tampilkan kurva retention iklan TikTok.", "Berikan rekomendasi strategi creative ads."] } },
  { id: "marketing-calendar", title: "Marketing Calendar", match: re("marketing-calendar"), allowed: marketing, data: { all: ["iklan"] }, prompts: {
    all: ["Bagaimana performa campaign terakhir?", "Materi iklan mana yang layak dilanjutkan?"] } },
  { id: "youtube", title: "YouTube", match: re("youtube-v3"), allowed: marketing, data: { all: ["youtube"] }, prompts: {
    all: ["Tampilkan kurva retention video teratas.", "Video mana yang paling banyak ditonton?", "Berikan rekomendasi konten YouTube berikutnya."] } },
  { id: "report", title: "Daily Report", match: re("reporting-v3"), data: { all: ["todo", "laporan"] }, prompts: {
    all: ["Apa saja pekerjaan saya yang belum selesai?", "Ringkas daily report saya.", "Bagaimana produktivitas saya minggu ini?", "Apa pekerjaan yang perlu saya prioritaskan?"] } },
  { id: "team-report", title: "Laporan Tim", match: re("(laporan-v3|absen-v3)"), allowed: manager, data: { all: ["tim"] }, prompts: {
    all: ["Siapa yang belum mengirim laporan hari ini?", "Bagaimana kedisiplinan laporan periode ini?", "Berikan rekomendasi strategi manajerial."] } },
  { id: "members", title: "Anggota", match: re("(anggota-v3|leaderboard-v3)"), allowed: manager, data: { all: ["tim"] }, prompts: {
    leader: ["Bagaimana performa tim saya?", "Siapa yang membutuhkan improvement?"],
    super_admin: ["Bandingkan performa kedua tim.", "Apa kelebihan masing-masing tim?", "Siapa yang membutuhkan improvement?"] } },
  { id: "todo", title: "To-do", match: re("todo-v3"), data: { all: ["todo"] }, prompts: {
    all: ["Apa pekerjaan yang perlu saya prioritaskan?", "To-do mana yang sudah lewat deadline?", "Susun urutan kerja saya hari ini."] } },
  { id: "project", title: "Project", match: re("project-v3"), data: { all: ["project"] }, prompts: {
    all: ["Project mana yang mendekati deadline?", "Ringkas progres project saya.", "Apa risiko project yang sedang berjalan?"] } },
  { id: "calendar", title: "Kalender Konten", match: re("calendar-v3"), allowed: sosmed, data: { all: ["jadwal"] }, prompts: {
    all: ["Konten apa yang belum siap tayang minggu ini?", "Konten mana yang naskahnya belum ACC?", "Berikan ide pengisian jadwal berikutnya."] } },
  { id: "scripts", title: "Naskah", match: new RegExp(P + "scripts-v3(/[^/]+)*/?$"), data: { all: [] }, prompts: {
    all: ["Bantu saya menyusun hook naskah.", "Buatkan struktur naskah video pendek.", "Berikan ide angle konten baru."] } },
  { id: "qc", title: "Quality Control", match: re("qc-v3"), data: { all: [] }, prompts: {
    all: ["Buatkan checklist QC video pendek.", "Bagaimana menulis catatan revisi yang jelas?"] } },
  { id: "request", title: "Request", match: new RegExp(P + "request-v3(/[^/]+)?/?$"), data: { all: ["project"] }, prompts: {
    all: ["Project mana yang mendekati deadline?", "Bantu saya menyusun brief produksi."] } },
  { id: "meeting", title: "Meeting AI", match: re("meeting-ai"), data: { all: [] }, prompts: {
    all: ["Bantu saya menyusun agenda meeting.", "Apa yang perlu saya siapkan untuk meeting mingguan?"] } },
];
const UMUM: PageDef = { id: "general", title: "Dashboard", match: /^\//, data: { member: ["ringkasan"], leader: ["tim"], super_admin: ["tim"] }, prompts: PAGES[0].prompts };

export function pageFor(pathname: string, viewer: Viewer): PageDef {
  const page = PAGES.find((p) => p.match.test(pathname));
  return page && (!page.allowed || page.allowed(viewer)) ? page : UMUM;
}
export function pagePrompts(page: PageDef, role: Role): string[] {
  return [...(page.prompts[role] ?? []), ...(page.prompts.all ?? [])].slice(0, 4);
}
/** Saran pertanyaan saat satu item (naskah, QC video/desain) sedang dibuka: selalu tentang item itu. */
export type ItemKind = "konten" | "iklan" | "qc_naskah" | "qc_video" | "qc_desain";
export function itemPrompts(kind: ItemKind): string[] {
  if (kind === "qc_video") return ["Ringkas catatan revisi video ini.", "Revisi apa yang belum selesai?", "Buatkan checklist perbaikan dari catatan QC ini."];
  if (kind === "qc_desain") return ["Ringkas catatan revisi desain ini.", "Revisi apa yang belum selesai?", "Buatkan checklist perbaikan dari catatan QC ini."];
  return ["Evaluasi naskah ini.", "Perbaiki hook naskah ini.", "Koreksi mana yang belum direvisi?", "Apakah naskah ini cocok dengan platformnya?"];
}
export const pageData = (page: PageDef, role: Role): Sumber[] => page.data[role] ?? page.data.all ?? [];

/** Sumber data yang boleh diminta role/tim ini; mengikuti gerbang halaman existing. */
export function allowedSources(v: Viewer): Sumber[] {
  const out: Sumber[] = ["todo", "laporan", "project", "kpi", "ringkasan", "item"];
  if (manager(v)) out.push("kpi_tim", "tim");
  if (sosmed(v)) out.push("sosmed", "konten", "jadwal");
  if (marketing(v)) out.push("iklan", "youtube");
  return out;
}
export const canCompareTeams = spv;

/** Tombol melayang hanya pada halaman dashboard asli (bukan contoh, cetak, atau workspace itu sendiri). */
export function launcherVisible(pathname: string, mode: string | null): boolean {
  if (mode === "fixture" || /\/(spv-v3|todo-v3-fixture)\/?$/.test(pathname)) return false;
  return pathname.startsWith("/preview-dashboard/") && !/\/print\/?$/.test(pathname) && !/\/creative-ai\/?$/.test(pathname);
}
/** Item (naskah atau QC) yang sedang dibuka di path ini; null untuk halaman daftar/ringkasan. */
export function openItemKey(path: string): string | null {
  let url: URL;
  try { url = new URL(path, "http://x"); } catch { return null; }
  const uuid = "([0-9a-f]{8}-[0-9a-f-]{27})";
  const script = url.pathname.match(new RegExp(`/scripts-v3/(?:ads/)?${uuid}/?$`, "i"));
  if (script) return `naskah:${script[1].toLowerCase()}`;
  const param = /\/qc-v3\/?$/.test(url.pathname) ? ["qc", url.searchParams.get("item")] : /\/calendar-v3\/?$/.test(url.pathname) ? ["naskah", url.searchParams.get("peek")] : null;
  return param?.[1] && new RegExp(`^${uuid}$`, "i").test(param[1]) ? `${param[0]}:${param[1].toLowerCase()}` : null;
}
export type { DataCall };
