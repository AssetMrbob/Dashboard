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

export type StreamToolCall = { callId: string; name: string; arguments: string };
export type StreamUsage = { input: number; cached: number; output: number };
export type StreamResult =
  | { ok: true; text: string; toolCalls: StreamToolCall[]; usage: StreamUsage | null; truncated: boolean }
  /** billable=false: provider menolak sebelum generation, jadi tidak ada token yang ditagih. */
  | { ok: false; code: AiErrorCode | "cancelled"; text: string; usage: StreamUsage | null; billable: boolean };

const errorCodeOf = (status: number, providerCode: string): AiErrorCode =>
  providerCode === "insufficient_quota" || status === 402 ? "insufficient_credit" : status === 429 ? "rate_limit" : status === 401 || status === 403 ? "auth" : "provider_error";

/**
 * Responses API dengan streaming (SSE). Satu retry hanya untuk 429/503 yang ditolak SEBELUM generation
 * dimulai (tidak ditagih); setelah token pertama tidak pernah diulang otomatis.
 */
export async function streamResponses(body: Record<string, unknown>, opts: { signal: AbortSignal; onDelta: (text: string) => void; timeoutMs?: number }): Promise<StreamResult> {
  const apiKey = resolveInternalInsightKey(process.env);
  if (!apiKey) return { ok: false, code: "not_configured", text: "", usage: null, billable: false };
  const timeout = AbortSignal.timeout(opts.timeoutMs ?? 45_000);
  const signal = AbortSignal.any([opts.signal, timeout]);
  let text = "", usage: StreamUsage | null = null, truncated = false, finished = false;
  const toolCalls: StreamToolCall[] = [];
  const stopped = (): "cancelled" | "timeout" | "network" => (opts.signal.aborted ? "cancelled" : timeout.aborted ? "timeout" : "network");
  try {
    let response: Response | null = null;
    for (let attempt = 0; ; attempt++) {
      response = await fetch("https://api.openai.com/v1/responses", {
        method: "POST", headers: { Authorization: "Bearer " + apiKey, "Content-Type": "application/json" },
        body: JSON.stringify({ store: false, ...body, stream: true }), cache: "no-store", signal,
      });
      if (response.ok) break;
      const err = (await response.json().catch(() => null)) as { error?: { code?: string } } | null;
      const code = errorCodeOf(response.status, String(err?.error?.code ?? ""));
      if (attempt === 0 && code !== "insufficient_credit" && (response.status === 429 || response.status === 503)) { await new Promise((r) => setTimeout(r, 800)); continue; }
      return { ok: false, code, text: "", usage: null, billable: false };
    }
    if (!response.body) return { ok: false, code: "provider_error", text: "", usage: null, billable: true };
    const reader = response.body.getReader(), decoder = new TextDecoder();
    let buffer = "", failed: AiErrorCode | null = null;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, "\n");
      let cut: number;
      while ((cut = buffer.indexOf("\n\n")) >= 0) {
        const raw = buffer.slice(0, cut).split("\n").filter((l) => l.startsWith("data:")).map((l) => l.slice(5).trim()).join("");
        buffer = buffer.slice(cut + 2);
        if (!raw || raw === "[DONE]") continue;
        let ev: { type?: string; delta?: string; item?: { type?: string; call_id?: string; name?: string; arguments?: string }; response?: { usage?: { input_tokens?: number; output_tokens?: number; input_tokens_details?: { cached_tokens?: number } }; error?: { code?: string } } };
        try { ev = JSON.parse(raw); } catch { continue; }
        if (ev.type === "response.output_text.delta" && typeof ev.delta === "string") { text += ev.delta; opts.onDelta(ev.delta); }
        else if (ev.type === "response.output_item.done" && ev.item?.type === "function_call") toolCalls.push({ callId: String(ev.item.call_id ?? ""), name: String(ev.item.name ?? ""), arguments: String(ev.item.arguments ?? "") });
        else if (ev.type === "response.completed" || ev.type === "response.incomplete" || ev.type === "response.failed") {
          const u = ev.response?.usage;
          if (u) usage = { input: u.input_tokens ?? 0, cached: u.input_tokens_details?.cached_tokens ?? 0, output: u.output_tokens ?? 0 };
          finished = true; truncated = ev.type === "response.incomplete";
          if (ev.type === "response.failed") failed = ev.response?.error?.code === "rate_limit_exceeded" ? "rate_limit" : "provider_error";
        } else if (ev.type === "error") failed = "provider_error";
      }
    }
    if (failed) return { ok: false, code: failed, text, usage, billable: true };
    if (!finished) return { ok: false, code: opts.signal.aborted ? "cancelled" : "incomplete", text, usage, billable: true };
    return { ok: true, text, toolCalls, usage, truncated };
  } catch {
    return { ok: false, code: stopped(), text, usage, billable: true };
  }
}
