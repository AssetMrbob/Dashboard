import { afterEach, describe, expect, it, vi } from "vitest";
import { openAiJson } from "@/lib/ai-service";

const originalFetch=globalThis.fetch;
const originalVercel=process.env.VERCEL;
const originalKey=process.env.OPENAI_INTERNAL_API_KEY;
afterEach(()=>{globalThis.fetch=originalFetch;if(originalVercel===undefined)delete process.env.VERCEL;else process.env.VERCEL=originalVercel;if(originalKey===undefined)delete process.env.OPENAI_INTERNAL_API_KEY;else process.env.OPENAI_INTERNAL_API_KEY=originalKey;vi.restoreAllMocks()});

describe("Vercel AI provider attempt limit",()=>{
  it("returns a rate limit error after one bounded attempt on Vercel",async()=>{
    process.env.VERCEL="1";process.env.OPENAI_INTERNAL_API_KEY="test-key-only";
    const request=vi.fn().mockResolvedValue({ok:false,status:429});
    globalThis.fetch=request as typeof fetch;
    await expect(openAiJson("https://api.openai.com/v1/responses","{}","application/json")).rejects.toThrow("Batas request OpenAI");
    expect(request).toHaveBeenCalledTimes(1);
  });
});
