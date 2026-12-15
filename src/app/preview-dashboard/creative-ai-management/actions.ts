"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { getMe } from "@/lib/auth";

type Reply = { ok: boolean; message: string };
const int = (min: number, max: number) => z.coerce.number().int().min(min).max(max);
const optional = (max: number) => z.preprocess((v) => (v === "" || v === null || v === undefined ? null : v), int(0, max).nullable());
const settings = z.object({
  enabled: z.boolean(), monthly_budget_usd: z.coerce.number().min(0).max(1000), daily_chat_limit: int(0, 10000), hourly_chat_limit: int(0, 1000), daily_token_limit: int(0, 5_000_000), global_daily_chat_limit: optional(100_000),
  max_input_chars: int(200, 12_000), max_output_tokens: int(200, 4000), max_request_tokens: int(4000, 60_000), main_model: z.string().min(1).max(80), light_model: z.string().min(1).max(80),
}).strict();
const limit = z.object({ user: z.uuid(), enabled: z.boolean(), chat: optional(10_000), token: optional(5_000_000) }).strict();

/** Role dicek di sini dan sekali lagi di RPC database. */
async function spv() { const { supabase, profile } = await getMe(); return profile.role === "super_admin" && profile.active && !profile.qa_only ? supabase : null; }
const done = (error: unknown, ok: string): Reply => { if (error) return { ok: false, message: "Perubahan gagal disimpan. Periksa nilainya lalu coba lagi." }; revalidatePath("/preview-dashboard/creative-ai-management"); return { ok: true, message: ok }; };
const denied: Reply = { ok: false, message: "Hanya SPV yang dapat mengubah pengaturan ini." };
const invalid: Reply = { ok: false, message: "Ada nilai yang tidak valid." };

export async function saveSettings(input: unknown): Promise<Reply> {
  const db = await spv(); if (!db) return denied;
  const v = settings.safeParse(input); if (!v.success) return invalid;
  const { error } = await db.rpc("creative_ai_settings_update", { p: v.data });
  return done(error, "Pengaturan tersimpan.");
}
export async function saveUserLimit(input: unknown): Promise<Reply> {
  const db = await spv(); if (!db) return denied;
  const v = limit.safeParse(input); if (!v.success) return invalid;
  const { error } = await db.rpc("creative_ai_user_limit_set", { p_user: v.data.user, p_enabled: v.data.enabled, p_chat: v.data.chat, p_token: v.data.token });
  return done(error, "Kuota tersimpan.");
}
export async function setModel(model: unknown, enabled: unknown): Promise<Reply> {
  const db = await spv(); if (!db) return denied;
  const v = z.object({ model: z.string().min(1).max(80), enabled: z.boolean() }).safeParse({ model, enabled }); if (!v.success) return invalid;
  const { error } = await db.rpc("creative_ai_model_set", { p_model: v.data.model, p_enabled: v.data.enabled });
  return error ? { ok: false, message: "Model ini sedang dipakai sebagai model utama atau ringan." } : done(null, "Izin model diperbarui.");
}
