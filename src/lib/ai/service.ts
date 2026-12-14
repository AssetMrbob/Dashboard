import "server-only";
import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { aiKeyConfigured, callResponses, estimateUsdFromUsage, type AiErrorCode } from "./openai";

/**
 * Layanan AI terpusat (server-only). Alur setiap fitur:
 *   1. Server menentukan scope dari role/tim aktual (RPC ai_allowed_scope).
 *   2. ai_begin: cek saklar, scope, cache, request ganda, rate limit, anggaran → reservasi.
 *   3. Panggil OpenAI dengan key internal; validasi output.
 *   4. ai_finish: catat token/biaya dan isi cache bersama (scope + hash identik).
 * Key tidak pernah keluar dari server. Lihat docs/ai/README.md untuk kontrak.
 */

export type AiFeature = "deep_insight" | (string & {});
export type AiRunError =
  | AiErrorCode | "forbidden" | "disabled" | "invalid" | "rate_limited" | "budget_exceeded"
  | "in_progress" | "ledger_unavailable";

export type AiRunResult<T> =
  | { ok: true; data: T; model: string; cached: boolean }
  | { ok: false; error: AiRunError; detail?: string };

export function aiRequestHash(parts: unknown): string {
  return createHash("sha256").update(JSON.stringify(parts)).digest("hex");
}

export function aiServiceConfigured(): boolean {
  return process.env.AI_FEATURES_ENABLED !== "0" && aiKeyConfigured();
}

/** Scope yang diizinkan database untuk pengguna login saat ini, atau null. */
export async function aiAllowedScope(db: SupabaseClient, feature: AiFeature): Promise<string | null> {
  const { data, error } = await db.rpc("ai_allowed_scope", { p_feature: feature });
  if (error || typeof data !== "string") return null;
  return data;
}

type BeginReply =
  | { status: "reserved"; id: string }
  | { status: "cached"; result: unknown; model: string }
  | { status: "forbidden" | "disabled" | "invalid" | "in_progress" }
  | { status: "rate_limited"; window: string }
  | { status: "budget_exceeded"; reason: string };

export async function runAiJson<T>(db: SupabaseClient, opts: {
  feature: AiFeature;
  scopeKey: string;
  hashParts: unknown;
  model: string;
  /** Reservasi anggaran per percobaan (USD), konservatif di atas estimasi token. */
  estimatedUsd: number;
  body: Record<string, unknown>;
  /** Validasi hasil JSON (juga dipakai untuk hasil cache). null = tidak valid. */
  validate: (value: unknown) => T | null;
  timeoutMs?: number;
}): Promise<AiRunResult<T>> {
  if (!aiServiceConfigured()) return { ok: false, error: "not_configured" };
  const requestHash = aiRequestHash({ v: 1, feature: opts.feature, scope: opts.scopeKey, model: opts.model, parts: opts.hashParts });
  const { data, error } = await db.rpc("ai_begin", {
    p_feature: opts.feature, p_scope_key: opts.scopeKey, p_request_hash: requestHash,
    p_model: opts.model, p_estimated_usd: opts.estimatedUsd,
  });
  if (error || !data) return { ok: false, error: "ledger_unavailable" };
  const begin = data as BeginReply;
  if (begin.status === "cached") {
    const cached = opts.validate(begin.result);
    if (cached) return { ok: true, data: cached, model: begin.model, cached: true };
    return { ok: false, error: "invalid_output" };
  }
  if (begin.status === "rate_limited") return { ok: false, error: "rate_limited", detail: begin.window };
  if (begin.status === "budget_exceeded") return { ok: false, error: "budget_exceeded", detail: begin.reason };
  if (begin.status !== "reserved") return { ok: false, error: begin.status };

  const reply = await callResponses({ model: opts.model, ...opts.body }, opts.timeoutMs);
  let parsed: T | null = null;
  let code: AiErrorCode | null = reply.ok ? null : reply.code;
  if (reply.ok) {
    try { parsed = opts.validate(JSON.parse(reply.text)); } catch { parsed = null; }
    if (!parsed) code = "invalid_output";
  }
  const usage = reply.ok ? reply.usage : {};
  await db.rpc("ai_finish", {
    p_id: begin.id, p_success: !!parsed, p_error_code: code,
    p_input_tokens: usage.input_tokens ?? null, p_output_tokens: usage.output_tokens ?? null,
    p_actual_usd: estimateUsdFromUsage(usage), p_result: parsed ?? null,
  });
  if (!parsed) return { ok: false, error: code ?? "invalid_output" };
  return { ok: true, data: parsed, model: opts.model, cached: false };
}

/** Pesan Bahasa Indonesia untuk pengguna; tidak membocorkan detail provider. */
export function aiErrorMessage(error: AiRunError, detail?: string): string {
  const tail = " Smart Insight tetap tersedia.";
  switch (error) {
    case "not_configured": return "AI belum dikonfigurasi di server." + tail;
    case "forbidden": return "Akun ini tidak memiliki akses analisis AI untuk data ini." + tail;
    case "disabled": return "Fitur AI sedang dinonaktifkan oleh SPV." + tail;
    case "rate_limited": return (detail === "day" ? "Batas analisis AI harian akun ini tercapai." : "Terlalu banyak analisis dalam satu jam. Coba lagi nanti.") + tail;
    case "budget_exceeded": return "Batas anggaran/kuota AI bulan ini sudah tercapai." + tail;
    case "in_progress": return "Analisis yang sama sedang diproses. Tunggu sebentar lalu buka ulang.";
    case "insufficient_credit": return "Saldo OpenAI tidak mencukupi. Hubungi SPV." + tail;
    case "rate_limit": return "OpenAI sedang membatasi permintaan. Coba lagi beberapa menit lagi." + tail;
    case "timeout": return "Analisis AI melewati batas waktu. Tidak ada retry otomatis." + tail;
    case "auth": return "Key OpenAI di server ditolak. Hubungi SPV." + tail;
    case "invalid_output": case "incomplete": return "Format hasil AI tidak valid." + tail;
    case "ledger_unavailable": return "Pencatatan pemakaian AI belum tersedia, jadi analisis tidak dijalankan." + tail;
    default: return "Analisis AI gagal." + tail;
  }
}
