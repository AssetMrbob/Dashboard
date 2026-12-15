import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { getOpenAiActualUsage } from "@/lib/ai/admin-usage";

const now = new Date("2026-12-15T03:00:00Z");
const bucket = (results: unknown[], has_more = false, next_page: string | null = null) => ({
  data: [{ start_time: 1796083200, end_time: 1796169600, results }], has_more, next_page,
});
const response = (body: unknown) => new Response(JSON.stringify(body), {status:200});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("OpenAI administrative usage", () => {
  it("does not fetch or fabricate data without the admin key", async () => {
    vi.stubEnv("OPENAI_ADMIN_KEY", "");
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    const result = await getOpenAiActualUsage(now);
    expect(fetcher).not.toHaveBeenCalled();
    expect(result.costs).toEqual({ok:false,reason:"not_configured"});
  });
  it("aggregates official costs, model requests and audio, including pagination", async () => {
    vi.stubEnv("OPENAI_ADMIN_KEY", "test-key");
    const fetcher = vi.fn(async (input: URL) => {
      const url = new URL(input);
      if (url.pathname.endsWith("/costs")) {
        return url.searchParams.has("page")
          ? response(bucket([{amount:{value:0.25,currency:"usd"},line_item:"audio"}]))
          : response(bucket([{amount:{value:0.75,currency:"usd"},line_item:"text"}],true,"next"));
      }
      if (url.pathname.endsWith("/completions")) return response(bucket([{model:"test-model",num_model_requests:2,input_tokens:20,output_tokens:10}]));
      return response(bucket([{model:"test-audio",num_model_requests:1,seconds:60}]));
    });
    vi.stubGlobal("fetch", fetcher);
    const r=await getOpenAiActualUsage(now);
    expect(r.costs.ok && r.costs.data.total).toBe(1);
    expect(r.costs.ok && r.costs.data.daily[0].value).toBe(1);
    expect(r.text.ok && r.text.data.requests).toBe(2);
    expect(r.audio.ok && r.audio.data.seconds).toBe(60);
    expect(fetcher).toHaveBeenCalledTimes(4);
  });
  it("returns partial availability instead of zero when provider rejects or returns invalid data", async () => {
    vi.stubEnv("OPENAI_ADMIN_KEY","test-key");
    vi.stubGlobal("fetch",vi.fn(async (input: URL) => input.pathname.endsWith("/costs")?new Response("",{status:403}):input.pathname.endsWith("/completions")?response({unexpected:true}):response(bucket([]))));
    const r=await getOpenAiActualUsage(now);
    expect(r.costs).toEqual({ok:false,reason:"unauthorized"});
    expect(r.text).toEqual({ok:false,reason:"unavailable"});
    expect(r.audio.ok && r.audio.data.requests).toBe(0);
  });
});
