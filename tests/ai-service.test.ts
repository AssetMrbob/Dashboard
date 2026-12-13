import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { aiRequestHash, runAiJson } from "@/lib/ai/service";

type Call = { fn: string; args: Record<string, unknown> };
function fakeDb(begin: unknown) {
  const calls: Call[] = [];
  return { calls, db: { rpc: async (fn: string, args: Record<string, unknown>) => { calls.push({ fn, args }); return { data: fn === "ai_begin" ? begin : true, error: null }; } } as never };
}
const base = { feature: "deep_insight", scopeKey: "division", hashParts: { a: 1 }, model: "m", estimatedUsd: 0.05, body: {}, validate: (v: unknown) => (v && typeof v === "object" && "ok" in v ? v : null) };

describe("AI service", () => {
  beforeEach(() => { process.env.OPENAI_INTERNAL_API_KEY = "test-internal"; delete process.env.AI_FEATURES_ENABLED; });
  afterEach(() => { vi.unstubAllGlobals(); delete process.env.OPENAI_INTERNAL_API_KEY; });

  it("hash berbeda bila scope atau data berbeda", () => {
    expect(aiRequestHash({ s: "division", d: 1 })).not.toBe(aiRequestHash({ s: "team:x", d: 1 }));
    expect(aiRequestHash({ s: "division", d: 1 })).toMatch(/^[0-9a-f]{64}$/);
  });
  it("hasil cache tidak memanggil OpenAI", async () => {
    const fetch = vi.fn(); vi.stubGlobal("fetch", fetch);
    const { db } = fakeDb({ status: "cached", result: { ok: 1 }, model: "m" });
    const r = await runAiJson(db, base);
    expect(r).toEqual({ ok: true, data: { ok: 1 }, model: "m", cached: true });
    expect(fetch).not.toHaveBeenCalled();
  });
  it("forbidden / budget / rate limit / duplikat tidak memanggil OpenAI", async () => {
    const fetch = vi.fn(); vi.stubGlobal("fetch", fetch);
    for (const begin of [{ status: "forbidden" }, { status: "budget_exceeded", reason: "request_cap" }, { status: "rate_limited", window: "hour" }, { status: "in_progress" }, { status: "disabled" }]) {
      const r = await runAiJson(fakeDb(begin).db, base);
      expect(r.ok).toBe(false);
    }
    expect(fetch).not.toHaveBeenCalled();
  });
  it("saldo habis dicatat sebagai error dan tidak di-cache", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ error: { code: "insufficient_quota" } }), { status: 429 })));
    const { db, calls } = fakeDb({ status: "reserved", id: "r1" });
    const r = await runAiJson(db, base);
    expect(r).toEqual({ ok: false, error: "insufficient_credit" });
    const finish = calls.find((c) => c.fn === "ai_finish")!;
    expect(finish.args).toMatchObject({ p_id: "r1", p_success: false, p_error_code: "insufficient_credit", p_result: null });
  });
  it("sukses menyimpan hasil tervalidasi ke ledger", async () => {
    vi.stubGlobal("fetch", vi.fn(async (_url: string, init: RequestInit) => {
      expect(String((init.headers as Record<string, string>).Authorization)).toBe("Bearer test-internal");
      return new Response(JSON.stringify({ status: "completed", usage: { input_tokens: 10, output_tokens: 5 }, output: [{ type: "message", content: [{ type: "output_text", text: "{\"ok\":2}" }] }] }), { status: 200 });
    }));
    const { db, calls } = fakeDb({ status: "reserved", id: "r2" });
    const r = await runAiJson(db, base);
    expect(r).toEqual({ ok: true, data: { ok: 2 }, model: "m", cached: false });
    expect(calls.find((c) => c.fn === "ai_finish")!.args).toMatchObject({ p_success: true, p_input_tokens: 10, p_output_tokens: 5, p_result: { ok: 2 } });
  });
  it("tanpa key internal tidak menyentuh ledger", async () => {
    delete process.env.OPENAI_INTERNAL_API_KEY;
    const { db, calls } = fakeDb({ status: "reserved", id: "x" });
    expect(await runAiJson(db, base)).toEqual({ ok: false, error: "not_configured" });
    expect(calls).toHaveLength(0);
  });
});
