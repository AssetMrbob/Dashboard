export type QcType = "desain" | "video" | "naskah";
export type QcStatus = "menunggu" | "revisi" | "acc" | "ditolak";
export type QcJenis = "no_revisi" | "minor" | "major";
export type AnnotationTool = "pointer" | "comment" | "circle" | "rect" | "text" | "arrow";

export interface QcAnnotation {
  id: string;
  tool: AnnotationTool;
  x: number; // persen (0-100) di kanvas
  y: number;
  width?: number;
  height?: number;
  text?: string;
  color: string;
  timestamp?: number; // detik saat frame dipause (video)
  timestampFormatted?: string;
  author: string;
  authorId?: string;
  createdAt: string;
  resolved: boolean;
  assetId?: string;
  versionId?: string;
  category?: string;
  /** Halaman PDF, atau nomor slide untuk link Canva (tanpa assetId). */
  page?: number;
  /** Revisi yang ditambahkan setelah "Kirim revisi" (diisi database). */
  addedAt?: string;
}

/** Satu putaran: pengiriman anggota + penilaian leader. decision null = menunggu dinilai. */
export interface QcRound {
  id: string;
  item_id: string;
  layer: 1 | 2; // 1 = leader, 2 = SPV
  round_no: number;
  file_url: string;
  note: string;
  submitted_at: string;
  script_snapshot?:{title:string;content:unknown[]}|null;
  decision: Exclude<QcStatus, "menunggu"> | null;
  jenis: Exclude<QcJenis, "no_revisi"> | null;
  kategori: string[];
  keterangan: string;
  annotations: QcAnnotation[];
  reviewed_at: string | null;
  reviewed_by?: string | null;
}

export interface QcItem {
  id: string;
  title: string;
  type: QcType;
  format: string;
  creator_id: string;
  creator_name: string;
  qa_only?: boolean;
  team_id: string | null;
  target_leader_id: string;
  target_leader_name: string;
  status: QcStatus;
  jenis: QcJenis | null;
  total_revisi: number;
  acc_at: string | null; // ACC lapis 1 (leader): dasar nilai revisi tim
  layer: 1 | 2;
  forwarded_at: string | null;
  spv_jenis: QcJenis | null;
  spv_total_revisi: number;
  spv_acc_at: string | null;
  created_at: string;
  updated_at: string;
  rounds: QcRound[];
  /** Tim karya (dari relasi teams), untuk memilih kategori revisi. */
  team?: { slug: string } | null;
}

/** Label lapis penilaian. */
export const QC_LAYER_LABEL: Record<1 | 2, string> = { 1: "Leader", 2: "SPV" };

export const QC_STATUS_CONFIG: Record<QcStatus, { label: string; badgeCls: string }> = {
  menunggu: { label: "Menunggu Review", badgeCls: "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30" },
  revisi: { label: "Perlu Revisi", badgeCls: "bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/30" },
  acc: { label: "ACC / Disetujui", badgeCls: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30" },
  ditolak: { label: "Ditolak", badgeCls: "bg-gray-500/10 text-gray-500 border-gray-500/30" },
};

export const QC_JENIS_CONFIG: Record<QcJenis, { label: string; badgeCls: string }> = {
  no_revisi: { label: "No Revisi", badgeCls: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30" },
  minor: { label: "Revisi Minor", badgeCls: "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30" },
  major: { label: "Revisi Major", badgeCls: "bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/30" },
};

/**
 * Kategori revisi per jenis karya dan tim, mengikuti form QC Creative Marketing (keputusan Owner 8 Des 2026).
 * Desain dan video sama untuk Sosmed & Marketing; naskah berbeda per tim.
 */
const KATEGORI_DESAIN = ["Layout", "Font", "Warna", "Typo", "Ornament", "Foto", "Grading foto"];
const KATEGORI_VIDEO = ["Hook", "Text animation", "Animation & Design", "Font", "Warna", "Typo", "Color grading", "Sound", "Footage", "Durasi"];
const KATEGORI_NASKAH_SOSMED = ["Hook", "Judul", "Isi", "CTA", "Angle", "Foto", "Durasi"];
const KATEGORI_NASKAH_MARKETING = ["Hook / Headline", "Subheadline", "Judul", "Isi", "Flow", "Benefit", "Value", "Angle", "CTA", "Foto", "Typo", "Durasi"];

export function kategoriQc(type: QcType, teamSlug?: string | null): string[] {
  if (type === "desain") return KATEGORI_DESAIN;
  if (type === "video") return KATEGORI_VIDEO;
  return teamSlug === "marketing" ? KATEGORI_NASKAH_MARKETING : KATEGORI_NASKAH_SOSMED;
}

/** Semua kategori yang dikenal (validasi server). */
export const QC_KATEGORI: Record<QcType, string[]> = {
  desain: KATEGORI_DESAIN,
  video: KATEGORI_VIDEO,
  naskah: [...new Set([...KATEGORI_NASKAH_SOSMED, ...KATEGORI_NASKAH_MARKETING])],
};

export type QcTally = { noRevisi: number; minor: number; major: number };

/** Nilai revisi 0..100. Rumus sama dengan qc-dashboard: No Revisi 1, Minor 0.5, Major 0. */
export function hitungNilaiRevisi({ noRevisi, minor, major }: QcTally): number | null {
  const total = noRevisi + minor + major;
  if (total <= 0) return null;
  const nilai = Math.round(((noRevisi * 1 + minor * 0.5) / total) * 100);
  return Math.min(100, Math.max(0, nilai));
}

export function labelNilaiRevisi(nilai: number): "Sangat Baik" | "Cukup Baik" | "Perlu Ditingkatkan" {
  if (nilai >= 75) return "Sangat Baik";
  if (nilai >= 50) return "Cukup Baik";
  return "Perlu Ditingkatkan";
}

/** Jenis akhir project dari putaran yang dikembalikan: terberat menang, tanpa revisi = no_revisi. */
export function jenisProject(rounds: Pick<QcRound, "decision" | "jenis">[]): QcJenis {
  const rev = rounds.filter((r) => r.decision === "revisi");
  if (rev.length === 0) return "no_revisi";
  return rev.some((r) => r.jenis === "major") ? "major" : "minor";
}

/**
 * Hitung tally dari karya yang sudah ACC leader (lapis 1). Karya yang diteruskan ke SPV tetap
 * dihitung dengan jenis lapis 1; ditolak atau masih berjalan di lapis 1 tidak dihitung.
 */
export function tallyDariItems(items: Pick<QcItem, "acc_at" | "jenis">[]): QcTally {
  const t: QcTally = { noRevisi: 0, minor: 0, major: 0 };
  for (const i of items) {
    if (!i.acc_at || !i.jenis) continue;
    if (i.jenis === "no_revisi") t.noRevisi++;
    else if (i.jenis === "minor") t.minor++;
    else t.major++;
  }
  return t;
}

/** Urutan tampil putaran: lapis Leader dulu, baru SPV; di dalam lapis menurut nomor putaran. */
export function urutkanPutaran<T extends Pick<QcRound, "layer" | "round_no">>(rounds: T[]): T[] {
  return [...rounds].sort((a, b) => a.layer - b.layer || a.round_no - b.round_no);
}

/**
 * Putaran yang revisinya sedang dicek: putaran tepat sebelumnya di lapis yang sama yang dikembalikan
 * ke pembuat dan punya catatan. Null bila ini putaran pertama.
 */
export function putaranRevisiSebelumnya(rounds: QcRound[], shown: Pick<QcRound, "layer" | "round_no"> | null | undefined): QcRound | null {
  if (!shown) return null;
  const prev = rounds.filter((r) => r.layer === shown.layer && r.round_no < shown.round_no).sort((a, b) => b.round_no - a.round_no)[0];
  if (!prev || (prev.decision !== "revisi" && prev.decision !== "ditolak")) return null;
  return (prev.annotations?.length ?? 0) > 0 || prev.keterangan || prev.kategori?.length ? prev : null;
}

/** Alamat sematan YouTube yang langsung mulai di detik catatan; pemutar lain dikembalikan apa adanya. */
export function embedAtSecond(embedUrl: string | null, second: number | null | undefined): string | null {
  if (!embedUrl || typeof second !== "number" || !Number.isFinite(second) || second < 0) return embedUrl;
  return embedUrl.startsWith("https://www.youtube.com/embed/") ? `${embedUrl}?start=${Math.floor(second)}&autoplay=1` : embedUrl;
}

/** Rapikan link supaya lolos aturan database (tanpa spasi, ada "://"). Null bila bukan http(s). */
export function rapikanUrl(raw: string): string | null {
  try {
    const p = new URL(raw.trim());
    return p.protocol === "https:" || p.protocol === "http:" ? p.href : null;
  } catch {
    return null;
  }
}

export function validUrlHttp(u: string): boolean {
  if (u.length > 1000) return false;
  try {
    const p = new URL(u);
    return p.protocol === "https:" || p.protocol === "http:";
  } catch {
    return false;
  }
}

/** Format detik ke mm:ss */
export function formatSeconds(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function extractYoutubeId(raw: string): string | null {
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    if (u.hostname === "youtu.be") return u.pathname.slice(1).split("/")[0] || null;
    if (u.hostname === "www.youtube.com" || u.hostname === "youtube.com" || u.hostname === "m.youtube.com") {
      const v = u.searchParams.get("v");
      if (v) return v;
      const m = u.pathname.match(/\/(?:embed|v|shorts)\/([A-Za-z0-9_-]{6,})/);
      return m?.[1] || null;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Ambil ID file Google Drive dari URL.
 */
export function extractDriveId(raw: string): string | null {
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== "https:" || (u.hostname !== "drive.google.com" && u.hostname !== "drive.usercontent.google.com")) return null;
    const fileMatch = u.pathname.match(/\/file\/d\/([A-Za-z0-9_-]{10,})/);
    if (fileMatch) return fileMatch[1];
    const idParam = u.searchParams.get("id");
    if (idParam && /^[A-Za-z0-9_-]{10,}$/.test(idParam)) {
      return idParam;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Thumbnail beresolusi tinggi untuk file gambar di Google Drive.
 */
export function driveThumbnailUrl(raw: string): string | null {
  const id = extractDriveId(raw);
  return id ? `https://drive.google.com/thumbnail?id=${id}&sz=w2048` : null;
}

/**
 * Cek apakah link merupakan link file video langsung (.mp4, .webm, .mov, dll).
 */
export function isDirectVideoUrl(raw: string): boolean {
  try {
    const u = new URL(raw.trim());
    return /\.(mp4|webm|mov|m4v|ogg)(\?.*)?$/i.test(u.pathname);
  } catch {
    return false;
  }
}

/**
 * Link share publik Synology NAS (QuickConnect / gofile.me) dan desain Canva yang boleh disematkan.
 * NAS: halaman share Synology Drive tidak melarang iframe, jadi disematkan apa adanya (harus link publik tanpa password).
 * Canva: link desain diubah ke mode lihat ?embed (desain harus dibagikan "siapa pun yang punya link").
 */
export function nasOrCanvaEmbedUrl(raw: string): string | null {
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== "https:") return null;
    const host = u.hostname.toLowerCase();
    if ((host === "quickconnect.to" || host.endsWith(".quickconnect.to")) && /^\/(d\/s|sharing)\//.test(u.pathname)) return u.href;
    if (host === "gofile.me" && u.pathname.length > 1) return u.href;
    if (host === "www.canva.com" || host === "canva.com") {
      const m = u.pathname.match(/^\/design\/([A-Za-z0-9_-]+)\/([A-Za-z0-9_-]+)\/(?:edit|view|watch)\/?$/);
      if (m) return `https://www.canva.com/design/${m[1]}/${m[2]}/view?embed`;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Short link Canva (canva.link/xxx) hanya bisa dibaca setelah redirect-nya diikuti di server
 * (lihat /api/link-preview). Halaman QC memakai ini untuk tahu kapan link perlu di-resolve dulu.
 */
export function isCanvaShortLink(raw: string): boolean {
  try {
    const u = new URL(raw.trim());
    const host = u.hostname.toLowerCase();
    return u.protocol === "https:" && (host === "canva.link" || host === "www.canva.link") && u.pathname.length > 1;
  } catch {
    return false;
  }
}

/** Sematan Canva menampilkan slide sesuai nomor di belakang "#", jadi aplikasi yang memindahkan slide. */
export const isCanvaEmbed = (embedUrl: string | null | undefined): embedUrl is string => !!embedUrl?.startsWith("https://www.canva.com/design/");
export const canvaSlideUrl = (embedUrl: string, slide: number): string => `${embedUrl}#${slide}`;
/** Nomor slide yang punya revisi, urut dari depan. */
export const slideBerevisi = (anns: Pick<QcAnnotation, "page">[]): number[] =>
  [...new Set(anns.map((a) => a.page).filter((p): p is number => !!p))].sort((a, b) => a - b);

/**
 * Ubah link berbagi Google Drive (file), YouTube, Synology NAS publik, atau Canva menjadi alamat pratinjau
 * yang boleh disematkan. Mengembalikan null untuk link lain (folder Drive, Figma, dll): dibuka lewat tombol "Buka karya".
 */
export function driveEmbedUrl(raw: string): string | null {
  const ytId = extractYoutubeId(raw);
  if (ytId) return `https://www.youtube.com/embed/${ytId}`;
  const other = nasOrCanvaEmbedUrl(raw);
  if (other) return other;
  const id = extractDriveId(raw);
  return id ? `https://drive.google.com/file/d/${id}/preview` : null;
}

/** "1:25" atau "00:14" -> detik; format lain -> null. */
export function parseWaktu(s: string): number | null {
  const m = s.trim().match(/^(\d{1,3}):([0-5]?\d)$/);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

/** Revision quality measures the creator's own approved works, not the reviewer activity log. */
export function qcForCreator<T extends Pick<QcItem,"creator_id">>(items:T[],creator:string):T[]{return creator==="semua"?items:items.filter(i=>i.creator_id===creator);}

/** Match database authority: owner, leader of the item's team, or SPV. */
export function canDeletePendingQc(item: QcItem, actor: Pick<import("./types").Profile,"id"|"role"|"team_id"|"active"|"qa_only">): boolean {
  const r=item.rounds[0];
  const permitted=actor.active && !actor.qa_only && (item.creator_id===actor.id || actor.role==="super_admin" ||
    (actor.role==="leader" && !!actor.team_id && actor.team_id===item.team_id));
  return permitted && !item.qa_only && item.status==="menunggu" &&
    item.layer===1 && !item.acc_at && !item.spv_acc_at && !item.forwarded_at &&
    !item.jenis && !item.spv_jenis && item.total_revisi===0 && item.spv_total_revisi===0 &&
    item.rounds.length===1 && r?.layer===1 && r.round_no===1 && r.decision===null &&
    !r.reviewed_at && !r.reviewed_by && !r.jenis && !r.keterangan &&
    r.kategori.length===0 && r.annotations.length===0;
}

/** Kunci daftar kategori: sama dengan pembagian di kategoriQc (naskah dibedakan per tim). */
export type QcKategoriScope = "desain" | "video" | "naskah:sosmed" | "naskah:marketing";
export function kategoriScope(type: QcType, teamSlug?: string | null): QcKategoriScope {
  if (type === "desain" || type === "video") return type;
  return teamSlug === "marketing" ? "naskah:marketing" : "naskah:sosmed";
}
export const QC_KATEGORI_CUSTOM_MAX = 40;
