import { describe, expect, it } from "vitest";
import { graphGet, metaConfigFromEnv, MetaApiError } from "@/lib/meta/graph";
import { addDays, ageGenderRows, buildInstagramPayload, buildPost, countryRows, dayRangeUnix, hashtagRows, jakartaDate, parseInsights, type PostRow } from "@/lib/meta/instagram-sync";

const cfg = { token: "TOKEN-RAHASIA-123", version: "v23.0", igId: "1789" };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

describe("konfigurasi Meta", () => {
  it("menolak env yang kurang atau salah format", () => {
    expect(() => metaConfigFromEnv({})).toThrow(/META_ACCESS_TOKEN/);
    expect(() => metaConfigFromEnv({ META_ACCESS_TOKEN: "x", META_API_VERSION: "abc", META_INSTAGRAM_ACCOUNT_ID: "1" })).toThrow(/vNN/);
    expect(() => metaConfigFromEnv({ META_ACCESS_TOKEN: "x", META_API_VERSION: "v23.0", META_INSTAGRAM_ACCOUNT_ID: "abc" })).toThrow(/angka/);
  });
  it("menambah awalan v pada versi", () => {
    expect(metaConfigFromEnv({ META_ACCESS_TOKEN: "x", META_API_VERSION: "23.0", META_INSTAGRAM_ACCOUNT_ID: "1" }).version).toBe("v23.0");
  });
});

describe("klien Graph API", () => {
  it("mengirim token lewat header, bukan URL", async () => {
    let seen: { url: string; auth: string | null } | undefined;
    await graphGet(cfg, "1789/media", { limit: 5 }, (async (url: URL, init?: RequestInit) => {
      seen = { url: String(url), auth: new Headers(init?.headers).get("authorization") };
      return json({ data: [] });
    }) as unknown as typeof fetch);
    expect(seen!.url).toBe("https://graph.facebook.com/v23.0/1789/media?limit=5");
    expect(seen!.url).not.toContain("TOKEN");
    expect(seen!.auth).toBe("Bearer TOKEN-RAHASIA-123");
  });
  it("menyensor token di pesan error", async () => {
    const f = (async () => json({ error: { message: "Invalid token TOKEN-RAHASIA-123", code: 190 } }, 400)) as unknown as typeof fetch;
    const err = (await graphGet(cfg, "x", {}, f).catch((e) => e)) as MetaApiError;
    expect(err).toBeInstanceOf(MetaApiError);
    expect(err.message).not.toContain("TOKEN-RAHASIA");
    expect(err.code).toBe(190);
  });
});

describe("pemetaan", () => {
  it("hari Jakarta dan rentang unix", () => {
    expect(jakartaDate(new Date("2026-12-09T20:00:00Z"))).toBe("2026-12-10");
    expect(addDays("2026-12-01", -2)).toBe("2026-11-29");
    const { since, until } = dayRangeUnix("2026-12-09");
    expect(new Date(since * 1000).toISOString()).toBe("2026-12-08T17:00:00.000Z");
    expect(until - since).toBe(86_400);
  });
  it("parseInsights membaca values dan total_value", () => {
    expect(parseInsights({ data: [{ name: "reach", values: [{ value: 5 }] }, { name: "views", total_value: { value: 9 } }, { name: "x" }] })).toEqual({ reach: 5, views: 9 });
  });
  it("buildPost: kind, saves, watch time (ms ke detik), nilai negatif jadi 0", () => {
    const p = buildPost({ id: "1", media_product_type: "REELS", permalink: "https://www.instagram.com/reel/AbC/", timestamp: "2026-12-05T11:50:06+0000", caption: "hai #A", like_count: 3 },
      { views: 100, reach: 50, saved: 4, shares: 2, reposts: 3, ig_reels_avg_watch_time: 6320, comments: -1 })!;
    expect(p).toMatchObject({ kind: "reel", views: 100, reach: 50, saves: 4, shares: 2, reposts: 3, likes: 3, watch_seconds: 6.32, published_at: "2026-12-05T11:50:06.000Z" });
    expect(buildPost({ id: "3", permalink: "https://www.instagram.com/p/XYZ/", timestamp: "2026-12-05T00:00:00Z" }, {})?.reposts).toBeUndefined();
    expect(buildPost({ id: "3", permalink: "https://www.instagram.com/p/XYZ/", timestamp: "2026-12-05T00:00:00Z" }, {reposts:0})?.reposts).toBe(0);
    expect(buildPost({ id: "2", timestamp: "2026-12-05T00:00:00+0000" }, {})).toBeNull();
  });
  it("hashtag: unik per postingan, urut views", () => {
    const base = { platform: "instagram", kind: "feed", url: "", published_at: "", views: 0, reach: 0, likes: 1, comments: 0, shares: 0, saves: 0 } as const;
    const rows = hashtagRows([{ ...base, caption: "#Satu #satu #dua", views: 10 }, { ...base, caption: "#dua", views: 5 }] as PostRow[]);
    expect(rows[0]).toMatchObject({ label: "#dua", value: 2, views: 15, likes: 2 });
    expect(rows[1]).toMatchObject({ label: "#satu", value: 1, views: 10, likes: 1 });
  });
  it("umur+gender dan negara", () => {
    const ag = ageGenderRows({ data: [{ name: "follower_demographics", total_value: { breakdowns: [{ dimension_keys: ["age", "gender"], results: [{ dimension_values: ["25-34", "F"], value: 10 }, { dimension_values: ["25-34", "x"], value: 2 }, { dimension_values: ["18-24", "M"], value: 0 }] }] } }] });
    expect(ag).toEqual([{ platform: "instagram", dimension: "age_gender", label: "25-34", sub_label: "F", value: 10 }, { platform: "instagram", dimension: "age_gender", label: "25-34", sub_label: "U", value: 2 }]);
    const c = countryRows({ data: [{ name: "follower_demographics", total_value: { breakdowns: [{ results: [{ dimension_values: ["id"], value: 90 }, { dimension_values: ["MY"], value: 10 }] }] } }] });
    expect(c.map((r) => [r.label, r.value])).toEqual([["ID", 0.9], ["MY", 0.1]]);
  });
});

describe("buildInstagramPayload", () => {
  const now = new Date("2026-12-09T07:00:00Z"); // 14.00 WIB
  const fakeFetch = (async (input: URL) => {
    const u = new URL(String(input));
    const p = u.pathname.replace("/v23.0/", "");
    if (p === "1789/media") return json({ data: [
      { id: "m1", media_product_type: "REELS", permalink: "https://www.instagram.com/reel/AAA/", timestamp: "2026-12-08T04:00:00+0000", caption: "#kampunginggris" },
      { id: "m2", media_product_type: "FEED", permalink: "https://www.instagram.com/p/BBB/", timestamp: "2026-12-07T04:00:00+0000", caption: "" },
      { id: "m0", media_product_type: "FEED", permalink: "https://www.instagram.com/p/OLD/", timestamp: "2026-10-01T04:00:00+0000" },
    ] });
    if (p === "m1/insights") { expect(u.searchParams.get("metric")?.split(",")).toContain("reposts"); return json({ data: [{ name: "reposts", values: [{ value: 9 }] },{ name: "views", values: [{ value: 200 }] }, { name: "reach", values: [{ value: 90 }] }, { name: "ig_reels_avg_watch_time", values: [{ value: 5000 }] }] }); }
    if (p === "m2/insights") return json({ error: { message: "x", code: 100 } }, 400);
    if (p === "1789/insights") {
      const m = u.searchParams.get("metric");
      if (m === "follower_demographics") {
        return u.searchParams.get("breakdown") === "country"
          ? json({ data: [{ name: m, total_value: { breakdowns: [{ dimension_keys: ["country"], results: [{ dimension_values: ["ID"], value: 5 }] }] } }] })
          : json({ data: [{ name: m, total_value: { breakdowns: [{ dimension_keys: ["age", "gender"], results: [{ dimension_values: ["25-34", "F"], value: 7 }] }] } }] });
      }
      return json({ data: [{ name: "reach", total_value: { value: 11 } }, { name: "views", total_value: { value: 22 } }, { name: "accounts_engaged", total_value: { value: 3 } }] });
    }
    if (p === "1789/stories") return json({ data: [{ id: "s1", timestamp: "2026-12-09T01:00:00+0000" }, { id: "s2", timestamp: "2026-12-09T05:00:00+0000" }, { id: "s0", timestamp: "2026-12-08T01:00:00+0000" }] });
    if (p === "1789") return json({ followers_count: 12345, follows_count: 99 });
    return json({ error: { message: "tak dikenal " + p } }, 404);
  }) as unknown as typeof fetch;

  it("menyusun payload yang cocok dengan ingest_metricool", async () => {
    const r = await buildInstagramPayload(cfg, { now, fetchImpl: fakeFetch });
    expect(r.summary).toMatchObject({ posts: 1, reel: 1, feed: 0, from: "2026-11-18", to: "2026-12-09" });
    expect(r.payload.posts.find((x) => x.kind === "reel")).toMatchObject({ views: 200, reach: 90, watch_seconds: 5, reposts: 9 });
    expect(r.payload.accounts).toHaveLength(7);
    expect(r.payload.accounts.find((a) => a.date === "2026-12-09")?.stories).toBe(2);
    expect(r.payload.accounts.find((a) => a.date === "2026-12-08")?.stories).toBeUndefined();
    expect(r.payload.accounts.find((a) => a.date === "2026-12-09")).toMatchObject({ followers: 12345, following: 99, views: 22, reach: 11, engaged: 3 });
    expect(r.payload.accounts.every((a) => !("gained" in a) && !("lost" in a))).toBe(true);
    expect(r.payload.audience.map((a) => a.dimension).sort()).toEqual(["age_gender", "country", "hashtag"]);
    expect(r.warnings).toEqual(["media m2: insight tidak tersedia, dilewati"]);
  });
  it("gagal keras kalau semua insight media gagal (token rusak)", async () => {
    const f = (async (input: URL) => {
      const p = new URL(String(input)).pathname;
      if (p.endsWith("/1789/media")) return json({ data: [{ id: "m1", permalink: "https://www.instagram.com/p/AAA/", timestamp: "2026-12-08T04:00:00+0000" }] });
      return json({ error: { message: "Error validating access token", code: 190 } }, 401);
    }) as unknown as typeof fetch;
    await expect(buildInstagramPayload(cfg, { now, fetchImpl: f })).rejects.toThrow(/Semua insight media gagal/);
  });
});

import { toShadowPayload } from "@/lib/meta/instagram-sync";
describe("toShadowPayload", () => {
  it("menghilangkan platform, tidak mengirim 0 untuk metrik kosong, tanpa gained/lost", () => {
    const r = { payload: { posts: [{ platform: "instagram", media_id: "123456", kind: "reel", url: "https://www.instagram.com/reel/AbC/", published_at: "2026-12-05T00:00:00.000Z", caption: "x", views: 5, reposts: 0, skip_rate_raw: 33 }], accounts: [{ platform: "instagram", date: "2026-12-09", reach: 3 }], audience: [] }, warnings: [], summary: { posts: 1, feed: 0, reel: 1, accounts: 1, audience: 0, from: "a", to: "b" } } as never;
    const out = toShadowPayload("178414", "v25.0", r) as Record<string, unknown>;
    expect(out.ig_id).toBe("178414");
    const post = (out.posts as Record<string, unknown>[])[0];
    expect(post.reach).toBeUndefined();
    expect(post.reposts).toBe(0);
    expect(post.metrics).toEqual({ reels_skip_rate_raw: 33 });
    expect(post.skip_rate).toBe(33);
    expect(JSON.stringify(out)).not.toMatch(/gained|lost|platform/);
  });
  it("skip rate di luar 0-100 tidak dipetakan; thumbnail diteruskan", () => {
    const r = { payload: { posts: [{ platform: "instagram", media_id: "123456", kind: "reel", url: "https://www.instagram.com/reel/AbC/", published_at: "2026-12-05T00:00:00.000Z", caption: "x", skip_rate_raw: 340, thumbnail: "https://scontent.cdninstagram.com/a.jpg" }], accounts: [], audience: [] }, warnings: [], summary: { posts: 1, feed: 0, reel: 1, accounts: 0, audience: 0, from: "a", to: "b" } } as never;
    const post = (toShadowPayload("178414", "v25.0", r).posts as Record<string, unknown>[])[0];
    expect(post.skip_rate).toBeUndefined();
    expect(post.thumbnail).toBe("https://scontent.cdninstagram.com/a.jpg");
  });
});

import { checkAccountMapping, postKeyFromPermalink, summarizeComparison } from "@/lib/meta/compare";
describe("compare", () => {
  it("kunci dari permalink sama dengan social_post_key", () => {
    expect(postKeyFromPermalink("https://www.instagram.com/reel/AbC_d-1/?igsh=x")).toBe("ig:AbC_d-1");
    expect(postKeyFromPermalink("https://www.instagram.com/p/Zz9/")).toBe("ig:Zz9");
    expect(postKeyFromPermalink("https://example.com/x")).toBeNull();
  });
  it("pemetaan akun: butuh postingan sama dan pengikut berdekatan", () => {
    const ok = checkAccountMapping(["ig:a", "ig:b"], new Set(["ig:b"]), 1000, 1050);
    expect(ok.ok).toBe(true);
    expect(checkAccountMapping(["ig:a"], new Set(["ig:z"]), 1000, 1000).ok).toBe(false);
    expect(checkAccountMapping(["ig:a"], new Set(["ig:a"]), 1000, 2000).ok).toBe(false);
  });
  it("ringkasan perbandingan membedakan sama persis, selisih, dan tidak tersedia", () => {
    const s = summarizeComparison([
      { hanya_di_meta: false, metricool_views: 100, meta_views: 100, metricool_reach: 50, meta_reach: null },
      { hanya_di_meta: false, metricool_views: 100, meta_views: 110, metricool_reach: null, meta_reach: null },
      { hanya_di_meta: true, metricool_views: null, meta_views: 5 },
    ]);
    const v = s.perMetric.find((m) => m.metric === "views")!;
    expect(v).toMatchObject({ dibandingkan: 2, samaPersis: 1, selisihRataRata: 5 });
    expect(s.perMetric.find((m) => m.metric === "reach")).toMatchObject({ hanyaMetricool: 1, kosongDiKeduanya: 1 });
    expect(s).toMatchObject({ totalMeta: 3, cocokDenganMetricool: 2, hanyaDiMeta: 1 });
  });
});

import { followBreakdown } from "@/lib/meta/instagram-sync";
describe("followBreakdown", () => {
  it("membaca total dan rincian follow_type apa adanya", () => {
    const res = { data: [{ name: "follows_and_unfollows", total_value: { value: 9, breakdowns: [{ dimension_keys: ["follow_type"], results: [{ dimension_values: ["follower"], value: 3 }, { dimension_values: ["NON_FOLLOWER"], value: 6 }] }] } }] };
    expect(followBreakdown(res)).toEqual({ total: 9, FOLLOWER: 3, NON_FOLLOWER: 6 });
    expect(followBreakdown({})).toEqual({});
  });
});
