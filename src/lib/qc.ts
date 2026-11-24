export type QcType = "desain" | "video" | "naskah";
export type QcStatus = "menunggu" | "revisi" | "acc" | "ditolak";
export type AnnotationTool = "pointer" | "comment" | "circle" | "rect" | "text" | "arrow";

export interface QcAnnotation {
  id: string;
  tool: AnnotationTool;
  x: number; // percentage (0-100) on canvas
  y: number; // percentage (0-100) on canvas
  width?: number; // percentage (0-100) for rect / circle
  height?: number; // percentage (0-100)
  text?: string;
  color: string;
  timestamp?: number; // detik saat frame dipause (untuk video)
  timestampFormatted?: string; // misal "00:14"
  author: string;
  createdAt: string;
  resolved: boolean;
}

export interface RubricCriterion {
  id: string;
  name: string;
  weight: number; // persentase (e.g. 25%)
  score: number; // 0 - 100
  note: string;
}

export interface QcItem {
  id: string;
  title: string;
  type: QcType;
  creator_id: string;
  creator_name: string;
  team_id?: string | null;
  platform: string; // "instagram" | "tiktok" | "youtube" | "branding" | "campaign"
  file_url: string; // link gdrive, figma, canva, youtube, dsb
  preview_url?: string; // url media langsung (gambar / mp4) untuk interactive annotator
  naskah_id?: string | null; // terhubung ke halaman naskah
  notes?: string;
  status: QcStatus;
  score?: number | null; // 0 - 100 (dari kalkulasi qc-dashboard)
  rubric: RubricCriterion[];
  annotations: QcAnnotation[];
  created_at: string;
  updated_at: string;
}

export const QC_STATUS_CONFIG: Record<QcStatus, { label: string; color: string; badgeCls: string }> = {
  menunggu: {
    label: "Menunggu Review",
    color: "#f59e0b",
    badgeCls: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30",
  },
  revisi: {
    label: "Perlu Revisi",
    color: "#ef4444",
    badgeCls: "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/30",
  },
  acc: {
    label: "ACC / Disetujui",
    color: "#10b981",
    badgeCls: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30",
  },
  ditolak: {
    label: "Ditolak",
    color: "#6b7280",
    badgeCls: "bg-gray-500/10 text-gray-400 border-gray-500/30",
  },
};

export const DEFAULT_RUBRIC_BY_TYPE: Record<QcType, RubricCriterion[]> = {
  desain: [
    { id: "brand", name: "Kesesuaian Brand & Guideline (Warna, Font, Logo)", weight: 25, score: 85, note: "Logo dan warna utama sudah sesuai" },
    { id: "hierarchy", name: "Hierarki Visual & Komposisi Layout", weight: 25, score: 80, note: "Beri ruang bernapas lebih di sisi judul" },
    { id: "readability", name: "Keterbacaan Teks (Ukuran font mobile, kontras)", weight: 25, score: 75, note: "Cek teks disclaimer terlalu kecil" },
    { id: "cta", name: "Kejelasan Call-To-Action (Ajakan Bertindak)", weight: 25, score: 90, note: "CTA swipe jelas" },
  ],
  video: [
    { id: "hook", name: "Daya Tarik Hook 3 Detik Awal (Stop Scrolling)", weight: 30, score: 80, note: "Pace visual detik 1-3 sudah dinamis" },
    { id: "audio", name: "Kejernihan Audio & Balancing Backsound", weight: 25, score: 70, note: "Voice over tertimpa beat musik di detik 00:18" },
    { id: "pacing", name: "Ritme Visual & Transisi (Tidak membosankan)", weight: 25, score: 85, note: "Transisi rapi dan energik" },
    { id: "cta_video", name: "Kejelasan Pesan Inti & CTA Akhir", weight: 20, score: 85, note: "Ajakan klik link di bio jelas" },
  ],
  naskah: [
    { id: "hook_script", name: "Trigger Hook & Empathy Point", weight: 30, score: 90, note: "Pertanyaan pembuka sangat relatable" },
    { id: "body_value", name: "Struktur Argumen & Kepadatan Value", weight: 30, score: 80, note: "Poin ke-2 bisa dipersingkat" },
    { id: "tone", name: "Tone of Voice (Santai, Berbobot, Asik)", weight: 20, score: 85, note: "Bahasa natural dan mengalir" },
    { id: "cta_script", name: "Call to Action & Engagement Prompt", weight: 20, score: 85, note: "Bagus memicu interaksi komen" },
  ],
};

/** Format detik ke format mm:ss */
export function formatSeconds(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}
