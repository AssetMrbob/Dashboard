import "server-only";
import { createClient as createAdminClient } from "@supabase/supabase-js";
import { aiKeyConfigured, callOpenAiJson } from "@/lib/ai/openai";

/** Meeting adapter for the shared ai_settings / ai_usage_events ledger. */
export const aiAvailable = aiKeyConfigured;
export const openAiJson = callOpenAiJson;

export function aiAdmin() {
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!serviceKey || !url) throw new Error("Konfigurasi pencatatan AI belum tersedia.");
  return createAdminClient(url, serviceKey, { auth: { persistSession: false } });
}

export function aiBudget() {
  const budget = Number(process.env.MEETING_AI_MONTHLY_BUDGET_USD || (process.env.NODE_ENV === "development" && !process.env.VERCEL ? 5 : 0));
  if (!Number.isFinite(budget) || budget <= 0 || budget > 5) throw new Error("Anggaran bulanan Meeting AI belum dikonfigurasi.");
  return budget;
}

export async function reserveAiUsage(userId: string, meetingId: string, operation: string, model: string, estimatedUsd: number) {
  const admin = aiAdmin();
  const { data, error } = await admin.rpc("meeting_ai_reserve", {
    p_meeting: meetingId, p_user: userId, p_operation: operation, p_model: model,
    p_estimated: estimatedUsd, p_budget: aiBudget(),
  });
  if (error || !data) throw new Error(error?.message || "Anggaran AI tidak tersedia.");
  return { admin, reservationId: data as string };
}

export async function finishAiUsage(
  reserved: Awaited<ReturnType<typeof reserveAiUsage>>,
  success: boolean,
  usage?: {input_tokens?: number; output_tokens?: number},
  audioSeconds?: number,
  errorCode?: string,
) {
  const { data, error } = await reserved.admin.rpc("meeting_ai_finish", {
    p_id: reserved.reservationId,
    p_success: success,
    p_input_tokens: usage?.input_tokens ?? null,
    p_output_tokens: usage?.output_tokens ?? null,
    p_audio_seconds: audioSeconds ?? null,
    p_error_code: errorCode?.slice(0, 60) ?? null,
  });
  if (error || data !== true) throw new Error("Pencatatan penggunaan AI gagal.");
}
