import { z } from "zod";

/** Kontrak bersama server & browser untuk Creative AI. Blok visual HANYA dibuat server dari data dashboard. */
export const SUMBER = ["ringkasan", "kpi", "kpi_tim", "tim", "todo", "laporan", "sosmed", "konten", "iklan", "project", "jadwal", "youtube"] as const;
export type Sumber = (typeof SUMBER)[number];

export const PERIODE = ["hari_ini", "kemarin", "minggu_ini", "minggu_lalu", "bulan_ini", "bulan_lalu", "7_hari", "28_hari", "periode_kpi", "periode_kpi_lalu"] as const;
export type Periode = (typeof PERIODE)[number];

const teks = (n: number) => z.string().max(n);
const angka = z.number().finite();
export const blockSchema = z.discriminatedUnion("type", [
  z.object({ id: teks(40), type: z.literal("metrics"), title: teks(120), items: z.array(z.object({ label: teks(60), value: teks(40), sub: teks(80).optional(), tone: z.enum(["ok", "warn", "bad"]).optional() })).min(1).max(8) }),
  z.object({ id: teks(40), type: z.literal("progress"), title: teks(120), items: z.array(z.object({ label: teks(120), value: teks(40), target: teks(40), pct: angka.min(0).max(100).nullable() })).min(1).max(14) }),
  z.object({ id: teks(40), type: z.enum(["line", "bar"]), title: teks(120), series: teks(40), points: z.array(z.object({ x: teks(60), y: angka })).min(2).max(62) }),
  z.object({ id: teks(40), type: z.literal("compare"), title: teks(120), left: teks(40), right: teks(40), rows: z.array(z.object({ label: teks(60), left: angka.min(0), right: angka.min(0), unit: teks(10).optional() })).min(1).max(8) }),
]);
export type Block = z.infer<typeof blockSchema>;

export const sourceSchema = z.object({ label: teks(120), period: teks(80).nullable(), href: teks(200).nullable(), fetchedAt: teks(40) });
export type SourceRef = z.infer<typeof sourceSchema>;

export const dataCallSchema = z.object({
  sumber: z.enum(SUMBER), periode: z.enum(PERIODE).nullable().default(null), anggota: teks(60).nullable().default(null),
  platform: z.enum(["instagram", "tiktok", "meta", "google"]).nullable().default(null), kata_kunci: teks(80).nullable().default(null),
});
export type DataCall = z.infer<typeof dataCallSchema>;

export const snapshotSchema = z.object({ page: teks(40).nullable(), label: teks(200).nullable(), calls: z.array(dataCallSchema).max(6).default([]) });
export type ContextSnapshot = z.infer<typeof snapshotSchema>;

export type MessageStatus = "streaming" | "complete" | "cancelled" | "error" | "superseded";
export type ChatMessage = {
  id: string; role: "user" | "assistant"; content: string; blocks: Block[]; suggestions: string[]; sources: SourceRef[];
  context: string | null; status: MessageStatus; error?: string | null; createdAt: string;
};
export type ConversationItem = { id: string; title: string; last_message_at: string; archived_at: string | null; snippet?: string | null };

export type QuotaBlock = "paused" | "user_disabled" | "daily_chat" | "daily_token" | "global_daily" | "budget";
export type Quota = { used: number; limit: number; remaining: number; capacity_pct: number; blocked: QuotaBlock | null };

export type PageContext = { id: string; title: string; label: string; prompts: string[]; path: string };
export const MEMORY_CATEGORIES = ["format", "bahasa", "pekerjaan", "kendala", "workflow", "tujuan", "strategi", "lainnya"] as const;
export type MemoryCategory = (typeof MEMORY_CATEGORIES)[number];
export const MEMORY_LABEL: Record<MemoryCategory, string> = { format: "Format jawaban", bahasa: "Bahasa", pekerjaan: "Tanggung jawab", kendala: "Kendala", workflow: "Workflow", tujuan: "Tujuan", strategi: "Strategi", lainnya: "Lainnya" };
export type Memory = { id: string; category: MemoryCategory; content: string; origin: "manual" | "auto"; status: "active" | "paused"; created_at: string; updated_at: string; source_conversation_id: string | null };

export type StreamEvent =
  | { type: "meta"; conversationId: string | null; userMessageId: string; assistantMessageId: string; title: string | null; context: string | null }
  | { type: "status"; label: string }
  | { type: "delta"; text: string }
  | { type: "done"; message: ChatMessage; title: string | null; memory: string | null; quota: Quota | null }
  | { type: "error"; code: string; message: string; quota: Quota | null };

/** Pesan kuota/eror untuk user. Tanpa biaya, token, atau detail provider. */
export function creativeAiMessage(code: string): string {
  switch (code) {
    case "daily_chat": case "daily_token": return "Kuota Creative AI kamu hari ini sudah habis. Kamu bisa menggunakannya kembali setelah pukul 00.00 WIB.";
    case "global_daily": return "Kuota harian Creative AI untuk seluruh tim sudah habis. Coba lagi setelah pukul 00.00 WIB.";
    case "budget": return "Kuota bulanan Creative AI untuk tim sudah habis. Layanan aktif lagi tanggal 1, atau hubungi SPV.";
    case "paused": return "Creative AI sedang dijeda oleh SPV. Riwayat chat tetap bisa dibuka.";
    case "user_disabled": return "Akses Creative AI akun ini sedang dinonaktifkan. Hubungi SPV.";
    case "hourly": return "Terlalu banyak pertanyaan dalam satu jam. Tunggu sebentar lalu coba lagi.";
    case "in_progress": return "Masih ada jawaban yang sedang diproses. Tunggu sampai selesai atau hentikan dulu.";
    case "duplicate": return "Pertanyaan ini sudah diproses.";
    case "model_unavailable": return "Model AI belum diizinkan. Hubungi SPV.";
    case "not_configured": return "Creative AI belum dikonfigurasi di server.";
    case "insufficient_credit": return "Saldo OpenAI tidak mencukupi. Hubungi SPV.";
    case "rate_limit": return "OpenAI sedang sibuk. Coba lagi sebentar.";
    case "timeout": return "Jawaban melewati batas waktu. Coba pertanyaan yang lebih spesifik.";
    case "too_long": return "Pertanyaan terlalu panjang.";
    case "forbidden": case "not_found": return "Percakapan tidak tersedia.";
    case "unauthenticated": return "Sesi berakhir. Silakan masuk lagi.";
    default: return "Creative AI belum bisa menjawab. Coba lagi.";
  }
}
