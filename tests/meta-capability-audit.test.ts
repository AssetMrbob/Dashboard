import { describe, expect, it } from "vitest";
// @ts-expect-error modul .mjs tanpa tipe
import { runAudit, toMarkdown, scrub } from "../scripts/meta-capability-audit.mjs";

const TOKEN = "EAAB_super_secret_token_123456";
describe("meta-capability-audit", () => {
  it("read-only (GET), token hanya di header, tidak bocor ke laporan, error dicatat apa adanya", async () => {
    const calls: { url: string; method?: string; auth?: string }[] = [];
    const fakeFetch = async (u: URL, init?: { method?: string; headers?: Record<string, string> }) => {
      calls.push({ url: String(u), method: init?.method, auth: init?.headers?.Authorization });
      const s = String(u);
      if (s.includes("reels_skip_rate")) return new Response(JSON.stringify({ error: { code: 100, message: `bad metric ${TOKEN}` } }), { status: 400 });
      if (s.includes("/media?")) return new Response(JSON.stringify({ data: [{ id: "111111111", media_product_type: "REELS" }] }));
      return new Response(JSON.stringify({ data: [{ name: "views" }] }));
    };
    const r = await runAudit({ META_ACCESS_TOKEN: TOKEN, META_API_VERSION: "v25.0", META_INSTAGRAM_ACCOUNT_ID: "17841400000000" }, {}, fakeFetch);
    expect(calls.every((c) => !c.method || c.method === "GET")).toBe(true);
    expect(calls.every((c) => !c.url.includes(TOKEN))).toBe(true);
    expect(JSON.stringify(r) + toMarkdown(r)).not.toContain(TOKEN);
    expect(r.rows.find((x: { endpoint: string }) => x.endpoint.includes("reels_skip_rate")).status).toBe("TIDAK TERSEDIA");
    expect(r.rows.find((x: { endpoint: string }) => x.endpoint === "Business Discovery").status).toBe("BELUM DIUJI");
    expect(r.rows.find((x: { endpoint: string }) => x.endpoint === "Hashtag Search").status).toBe("BELUM DIUJI");
  });
  it("scrub menghapus token dan parameter sensitif", () => {
    expect(scrub(`x access_token=abc&y ${TOKEN}`, [TOKEN])).toBe("x access_token=[disembunyikan]&y [disembunyikan]");
  });
});
