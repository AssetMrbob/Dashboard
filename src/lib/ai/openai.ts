import "server-only";
import { resolveInternalInsightKey } from "@/lib/insight-credentials";

/** Kode error yang aman ditampilkan/dicatat (tanpa isi respons provider). */
export type AiErrorCode =
  | "not_configured" | "insufficient_credit" | "rate_limit" | "auth" | "timeout"
  | "provider_error" | "incomplete" | "invalid_output" | "network";

export type ResponsesUsage = { input_tokens?: number; output_tokens?: number };
export type ResponsesResult =
  | { ok: true; text: string; usage: ResponsesUsage }
  | { ok: false; code: AiErrorCode; status?: number };

/** True bila server punya key internal yang valid (tidak pernah dikirim ke browser). */
export function aiKeyConfigured(): boolean {
  return !!resolveInternalInsightKey(process.env);
}

/** Shared server-side provider transport for JSON and multipart audio requests. */
export async function callOpenAiJson(url: string, body: BodyInit, contentType?: string): Promise<unknown> {
  const apiKey = resolveInternalInsightKey(process.env);
  if (!apiKey) throw new Error("OPENAI_INTERNAL_API_KEY belum tersedia atau tidak aman.");
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, ...(contentType ? { "Content-Type": contentType } : {}) },
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(45_000),
    });
  } catch {
    throw new Error("OpenAI tidak tersedia atau melewati batas waktu.");
  }
  if (response.status === 429) throw new Error("Batas request OpenAI tercapai. Coba lagi nanti.");
  if (response.status === 401 || response.status === 403) throw new Error("Akses OpenAI ditolak.");
  if (response.status === 402) throw new Error("Kredit OpenAI tidak mencukupi.");
  if (!response.ok) throw new Error(`OpenAI gagal (${response.status}). Coba ulang dari checkpoint terakhir.`);
  return response.json();
}

/**
 * Satu panggilan OpenAI Responses API. Tanpa retry otomatis: provider bisa saja
 * sudah menagih request yang timeout, jadi pengulangan diputuskan pengguna.
 */
export async function callResponses(body: Record<string, unknown>, timeoutMs = 45_000): Promise<ResponsesResult> {
  const apiKey = resolveInternalInsightKey(process.env);
  if (!apiKey) return { ok: false, code: "not_configured" };
  let response: Response;
  try {
    response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { Authorization: "Bearer " + apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({ store: false, ...body }),
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    const name = (error as Error)?.name;
    return { ok: false, code: name === "TimeoutError" || name === "AbortError" ? "timeout" : "network" };
  }
  if (!response.ok) {
    let providerCode = "";
    try { providerCode = String(((await response.json()) as { error?: { code?: string; type?: string } })?.error?.code ?? ""); } catch { /* abaikan */ }
    if (providerCode === "insufficient_quota" || response.status === 402) return { ok: false, code: "insufficient_credit", status: response.status };
    if (response.status === 429) return { ok: false, code: "rate_limit", status: 429 };
    if (response.status === 401 || response.status === 403) return { ok: false, code: "auth", status: response.status };
    return { ok: false, code: "provider_error", status: response.status };
  }
  const result = (await response.json().catch(() => null)) as
    | { status?: string; usage?: ResponsesUsage; output?: { type: string; content?: { type: string; text?: string }[] }[] }
    | null;
  if (!result || result.status !== "completed") return { ok: false, code: "incomplete" };
  const text = result.output?.filter((o) => o.type === "message").flatMap((o) => o.content ?? [])
    .filter((c) => c.type === "output_text").map((c) => c.text ?? "").join("") ?? "";
  if (!text) return { ok: false, code: "invalid_output" };
  return { ok: true, text, usage: result.usage ?? {} };
}

/** Estimasi biaya dari token bila tarif diset di env (USD per 1 juta token); null bila belum diset. */
export function estimateUsdFromUsage(usage: ResponsesUsage): number | null {
  const inRate = Number(process.env.AI_PRICE_INPUT_USD_PER_MTOK);
  const outRate = Number(process.env.AI_PRICE_OUTPUT_USD_PER_MTOK);
  if (!(inRate > 0) || !(outRate > 0)) return null;
  return ((usage.input_tokens ?? 0) * inRate + (usage.output_tokens ?? 0) * outRate) / 1_000_000;
}
