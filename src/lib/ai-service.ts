import "server-only";
import { createClient as createAdminClient } from "@supabase/supabase-js";
import { resolveInternalInsightKey } from "@/lib/insight-credentials";

export function aiAvailable() {
  return !!resolveInternalInsightKey(process.env);
}

export async function openAiJson(url: string, body: BodyInit, contentType?: string) {
  const key = resolveInternalInsightKey(process.env);
  if (!key) throw new Error("OPENAI_INTERNAL_API_KEY belum tersedia atau tidak aman.");
  // One bounded provider call on Vercel leaves time for database checkpoints.
  // Background jobs retry through their durable lease instead of inside one invocation.
  const attempts = process.env.VERCEL ? 1 : Math.min(Math.max(Number(process.env.AI_MAX_RETRY_ATTEMPTS) || 2, 1), 3);
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, ...(contentType ? { "Content-Type": contentType } : {}) },
        body,
        cache: "no-store",
        signal: AbortSignal.timeout(45_000),
      });
      if (response.ok) return response.json();
      if ((response.status === 429 || response.status >= 500) && attempt < attempts) {
        await new Promise(resolve => setTimeout(resolve, 400 * 2 ** (attempt - 1)));
        continue;
      }
      if (response.status === 429) throw new Error("Batas request OpenAI tercapai. Coba lagi nanti.");
      if (response.status === 402 || response.status === 403) throw new Error("Kredit atau akses OpenAI tidak mencukupi.");
      throw new Error(`OpenAI gagal (${response.status}). Coba ulang dari checkpoint terakhir.`);
    } catch (error) {
      if (attempt >= attempts || (error instanceof Error && /^(Batas request|Kredit|OpenAI gagal)/.test(error.message))) throw error;
      await new Promise(resolve => setTimeout(resolve, 400 * 2 ** (attempt - 1)));
    }
  }
  throw new Error("OpenAI tidak tersedia.");
}

export function aiAdmin() {
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!serviceKey || !url) throw new Error("Konfigurasi pencatatan AI belum tersedia.");
  return createAdminClient(url, serviceKey, { auth: { persistSession: false } });
}

export function aiBudget() {
  const budget = Number(process.env.MEETING_AI_MONTHLY_BUDGET_USD || (process.env.NODE_ENV === "development" && !process.env.VERCEL ? 5 : 0));
  if (!Number.isFinite(budget) || budget <= 0) throw new Error("Anggaran bulanan AI belum dikonfigurasi.");
  return budget;
}

export async function reserveAiUsage(userId: string, meetingId: string | null, estimatedUsd: number) {
  const admin = aiAdmin();
  const { data, error } = await admin.rpc("meeting_ai_reserve", {
    p_meeting: meetingId, p_user: userId, p_estimated: estimatedUsd, p_budget: aiBudget(),
  });
  if (error || !data) throw new Error(error?.message || "Anggaran AI tidak tersedia.");
  return { admin, reservationId: data as string };
}
