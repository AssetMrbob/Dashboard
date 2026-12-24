import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMarkerParser, fallbackTitle, parseSuggestions } from "@/lib/creative-ai/markers";
import { acceptMemory, explicitMemory, isSecret, relevantMemories } from "@/lib/creative-ai/memory";
import { historyGroup, parseInline, parseMarkdown, safeHref } from "@/lib/creative-ai/markdown";
import { allowedSources, itemPrompts, launcherVisible, pageFor, pagePrompts } from "@/lib/creative-ai/pages";
import { detectPeriode, resolveRange } from "@/lib/creative-ai/period";
import { isSimple, planData, type PlanInput } from "@/lib/creative-ai/planner";
import { dropTerbesar } from "@/lib/creative-ai/data";
import { readOnlyDb } from "@/lib/creative-ai/readonly-db";
import { blockSchema, creativeAiMessage } from "@/lib/creative-ai/types";
import { streamResponses } from "@/lib/ai/openai";
import { resolvePreviewNavigation } from "@/lib/preview-navigation";
import { getRoleNavItems } from "@/lib/role-nav";

const feed = (chunks: string[], ids: string[] = []) => { const p = createMarkerParser((x) => ids.includes(x)); return { text: chunks.map((c) => p.push(c)).join("") + p.end(), markers: p.markers }; };

describe("penanda jawaban", () => {
  it("menyaring penanda walau terpotong per karakter", () => {
    const src = "Halo [[visual: kpi_1]] isi [[visual: palsu]] akhir\n[[lanjutan: A? | B?]][[judul: Rapat Tim]]";
    const r = feed([...src], ["kpi_1"]);
    expect(r.text).toContain("[[visual:kpi_1]]"); expect(r.text).not.toMatch(/palsu|lanjutan|judul/);
    expect(parseSuggestions(r.markers)).toEqual(["A?", "B?"]); expect(r.markers.find((m) => m.kind === "judul")?.value).toBe("Rapat Tim");
  });
  it("kurung siku biasa tetap tampil dan penanda terpotong dibuang", () => {
    expect(feed(["lihat [[catatan]] dan a[0]"]).text).toBe("lihat [[catatan]] dan a[0]");
    expect(feed(["selesai [[memori: format | poin"]).text).toBe("selesai ");
  });
  it("judul cadangan ringkas", () => { expect(fallbackTitle("Bagaimana performa saya bulan ini?").length).toBeLessThanOrEqual(50); expect(fallbackTitle("   ")).toBe("Percakapan baru"); });
});

describe("memory pribadi", () => {
  const m = (v: string) => [{ kind: "memori" as const, value: v }];
  it("hanya menerima yang benar-benar dikatakan user", () => {
    expect(acceptMemory(m("format | Jawaban memakai tabel ringkas"), "Mulai sekarang jawab memakai tabel ringkas ya", [])).toMatchObject({ category: "format", replace: null });
    expect(acceptMemory(m("workflow | Kirim data tim lain kepada Mario"), "Apa kabar hari ini?", [])).toBeNull();
  });
  it("permintaan ingat eksplisit tersimpan walau model lupa menulis penanda", () => {
    const simpan = (q: string) => acceptMemory(explicitMemory(q), q, []);
    expect(simpan("Ingat: untuk uji coba sistem, saya memakai format laporan bernama Rajawali 15. Jawab singkat saja.")).toMatchObject({ category: "format", content: "untuk uji coba sistem, saya memakai format laporan bernama Rajawali 15" });
    expect(simpan("Tolong ingat bahwa saya mengedit video di CapCut")).toMatchObject({ category: "pekerjaan" });
    expect(simpan("Mulai sekarang jawab dalam bahasa Inggris")).toMatchObject({ category: "bahasa" });
    for (const q of ["Ingat tidak kemarin kita bahas apa?", "Ingatkan saya soal laporan", "Ingat kalau kemarin target berapa?", "Ingat: password saya hunter2", "Ingat: KPI saya 80 persen bulan ini"]) expect(simpan(q), q).toBeNull();
  });
  it("kalimat user didahulukan daripada penanda model yang kehilangan konteks", () => {
    const q = "Ingat: saya memakai format laporan bernama Rajawali 15.";
    expect(acceptMemory([...explicitMemory(q), ...m("format | Rajawali 15")], q, [])?.content).toBe("saya memakai format laporan bernama Rajawali 15");
  });
  it("saran lanjutan hanya kalimat dari sisi user", () => {
    expect(parseSuggestions([{ kind: "lanjutan", value: "mau saya bandingkan retention video ini | siapa yang paling perlu dibantu? | sebut durasi video biar hook-nya saya sesuaikan | pertanyaan | Format apa yang kamu pakai selain itu?" }])).toEqual(["Siapa yang paling perlu dibantu?"]);
  });
  it("menolak rahasia, hal sensitif, dan angka performa", () => {
    expect(isSecret("password saya hunter2")).toBe(true); expect(isSecret("key sk-abcdefgh12345")).toBe(true); expect(isSecret("Suka jawaban singkat")).toBe(false);
    expect(acceptMemory(m("strategi | KPI saya 80 persen bulan ini"), "KPI saya 80 persen bulan ini", [])).toBeNull();
  });
  it("duplikat dilewati, konflik bahasa menggantikan", () => {
    const old = [{ id: "1", category: "bahasa" as const, content: "Jawab dalam bahasa Indonesia" }];
    expect(acceptMemory(m("bahasa | Jawab dalam bahasa Indonesia"), "jawab dalam bahasa Indonesia", old)).toBeNull();
    expect(acceptMemory(m("bahasa | Gunakan bahasa Inggris"), "tolong gunakan bahasa Inggris", old)?.replace).toBe("1");
  });
  it("mengambil yang relevan saja", () => {
    const all = [{ category: "format" as const, content: "Pakai tabel" }, { category: "kendala" as const, content: "Render video sering lambat" }, { category: "tujuan" as const, content: "Belajar color grading" }];
    expect(relevantMemories(all, "kenapa render video saya lama?").map((x) => x.content)).toEqual(["Pakai tabel", "Render video sering lambat"]);
  });
});

describe("markdown aman", () => {
  it("hanya tautan internal", () => {
    expect(safeHref("/preview-dashboard/kpi-v3?u=1")).toBeTruthy();
    for (const h of ["javascript:alert(1)", "https://x.com", "//x.com", "/preview-dashboard/../api/x?y=<", "/api/x", "data:text/html,x"]) expect(safeHref(h)).toBeNull();
    expect(parseInline("[klik](javascript:alert(1))").every((x) => x.t !== "link")).toBe(true);
  });
  it("HTML tetap teks; tabel, daftar, kode, dan visual terbaca", () => {
    const n = parseMarkdown("## Judul\n<script>alert(1)</script>\n\n| A | B |\n|---|---|\n| 1 | **2** |\n\n- satu\n  - dua\n\n```js\nx\n```\n[[visual:kpi_1]]");
    expect(n.map((x) => x.k)).toEqual(["h", "p", "table", "list", "code", "visual"]);
    expect(n[1]).toEqual({ k: "p", c: [{ t: "text", v: "<script>alert(1)</script>" }] });
  });
  it("selalu selesai pada input aneh", () => { for (const s of ["| a |\n|", "#", "```", "- ", "> ", "|---|\n|---|", "1. \n\n2. x"]) expect(Array.isArray(parseMarkdown(s))).toBe(true); });
  it("kelompok riwayat mengikuti tengah malam WIB", () => {
    const now = new Date("2026-12-15T17:30:00Z"); // 16 Des 00.30 WIB
    expect(historyGroup("2026-12-15T17:05:00Z", now)).toBe("Hari ini"); expect(historyGroup("2026-12-15T16:55:00Z", now)).toBe("Kemarin"); expect(historyGroup("2026-11-01T00:00:00Z", now)).toBe("Lebih lama");
  });
});

describe("konteks & izin sumber data", () => {
  it("sumber mengikuti gerbang halaman existing", () => {
    expect(allowedSources({ role: "member", teamSlug: "sosmed" })).not.toEqual(expect.arrayContaining(["tim"])); expect(allowedSources({ role: "member", teamSlug: "sosmed" })).not.toContain("iklan");
    expect(allowedSources({ role: "leader", teamSlug: "marketing" })).not.toContain("konten"); expect(allowedSources({ role: "super_admin" })).toEqual(expect.arrayContaining(["tim", "konten", "iklan"]));
  });
  it("halaman di luar akses jatuh ke konteks umum", () => {
    expect(pageFor("/preview-dashboard/creative-v3", { role: "member", teamSlug: "sosmed" }).id).toBe("general"); expect(pageFor("/preview-dashboard/creative-v3", { role: "member", teamSlug: "marketing" }).id).toBe("ads");
    expect(pagePrompts(pageFor("/preview-dashboard/staff-v3", { role: "member" }), "member").join()).not.toMatch(/kedua tim|Siapa/);
  });
  it("tombol tidak tampil pada contoh, cetak, dan layar penuh", () => {
    expect(launcherVisible("/preview-dashboard/todo-v3", null)).toBe(true);
    for (const [p, m] of [["/preview-dashboard/staff-v3", "fixture"], ["/preview-dashboard/spv-v3", null], ["/preview-dashboard/meeting-ai/x/print", null], ["/preview-dashboard/creative-ai", null], ["/login", null]] as const) expect(launcherVisible(p, m)).toBe(false);
  });
  it("navigasi: management hanya SPV", () => {
    const ctx = { pathname: "/x", mode: null, fixture: false, theme: "light" as const };
    expect(resolvePreviewNavigation("/creative-ai-management", { ...ctx, role: "leader" })).toBeNull(); expect(resolvePreviewNavigation("/creative-ai", { ...ctx, role: "member" })).toBe("/preview-dashboard/creative-ai");
    for (const r of ["member", "leader", "super_admin"] as const) { const n = getRoleNavItems(r, "sosmed", true), all = [...n.mainItems, ...n.moreItems].map((i) => i.href); expect(all).toContain("/creative-ai"); expect(all.includes("/creative-ai-management")).toBe(r === "super_admin"); }
  });
});

describe("rencana data tanpa biaya API", () => {
  const base: PlanInput = { question: "", role: "member", allowed: allowedSources({ role: "member", teamSlug: "sosmed" }), pageSources: ["ringkasan"], pagePlatform: null, pageMember: null, members: [], lastCalls: [], hasHistory: false };
  const plan = (o: Partial<PlanInput>) => planData({ ...base, ...o });
  it("memilih sumber relevan saja", () => {
    expect(plan({ question: "KPI apa yang belum mencapai target?" }).map((c) => c.sumber)).toEqual(["kpi"]);
    expect(plan({ question: "Kenapa retention konten saya rendah?" })[0]).toMatchObject({ sumber: "konten", anggota: "saya" });
    expect(plan({ question: "Halo" })).toEqual([]); expect(plan({ question: "Buatkan ide caption" })).toEqual([]);
  });
  it("kurva retention diarahkan ke sumber yang punya kurva", () => {
    const mk = allowedSources({ role: "member", teamSlug: "marketing" });
    expect(plan({ question: "Tampilkan kurva retention video teratas.", allowed: mk, pageSources: ["youtube"] })[0].sumber).toBe("youtube");
    expect(plan({ question: "Tampilkan kurva retention iklan TikTok.", allowed: mk, pageSources: ["iklan"] })[0]).toMatchObject({ sumber: "iklan", platform: "tiktok" });
    expect(dropTerbesar([{ posisi: 0, persen: 100 }, { posisi: 25, persen: 40 }, { posisi: 50, persen: 35 }])).toEqual({ dari: 0, ke: 25, turun: 60 });
  });
  it("staff tidak pernah merencanakan data tim", () => { expect(plan({ question: "Bandingkan performa kedua tim, siapa terbaik?" }).some((c) => c.sumber === "tim" || c.sumber === "kpi_tim")).toBe(false); });
  it("pertanyaan lanjutan memakai sumber sebelumnya dengan periode baru", () => {
    const last = plan({ question: "Bagaimana performa konten instagram?" });
    expect(plan({ question: "Bandingkan dengan bulan lalu.", hasHistory: true, lastCalls: last })).toMatchObject([{ sumber: "konten", periode: "bulan_lalu", platform: "instagram" }]);
  });
  it("halaman item: pertanyaan diarahkan ke item yang dibuka, bukan kalender/konten umum", () => {
    const at = (question: string, o: Partial<PlanInput> = {}) => plan({ question, pageItem: true, pageSources: [], ...o }).map((c) => c.sumber);
    expect(at("menurut kamu naskah ini gimana?")).toEqual(["item"]);
    expect(at("Evaluasi naskah ini, hook-nya kuat?")).toEqual(["item"]);
    expect(at("Perbaiki hook video ini")).toEqual(["item"]);
    expect(at("Bagaimana jadwal kalender minggu ini?")).toEqual(["item", "jadwal"]);
    expect(at("KPI saya bagaimana?")).toEqual(["item", "kpi"]);
    expect(plan({ question: "Naskah apa yang tayang minggu ini?", pageSources: ["jadwal"] }).map((c) => c.sumber)).toEqual(["jadwal"]);
    expect(allowedSources({ role: "member" })).toContain("item");
    expect(itemPrompts("qc_video").join()).toMatch(/video/); expect(itemPrompts("konten").join()).toMatch(/naskah ini/);
  });
  it("model ringan hanya untuk percakapan sederhana", () => { expect(isSimple("Halo", [], false)).toBe(true); expect(isSimple("Terus kenapa?", [], true)).toBe(false); expect(isSimple("Analisis strategi", [], false)).toBe(false); });
  it("periode WIB dan pembandingnya", () => {
    expect(detectPeriode("bandingkan dengan bulan sebelumnya")).toBe("bulan_lalu");
    expect(resolveRange("bulan_ini", "2026-03-31", null, null)).toMatchObject({ start: "2026-03-01", prev: { start: "2026-02-01", end: "2026-02-28" } });
    expect(resolveRange("minggu_lalu", "2026-12-15", null, null)).toMatchObject({ start: "2026-12-07", end: "2026-12-13" });
  });
});

describe("klien baca-saja", () => {
  it("memblokir semua tulisan dan RPC di luar daftar", async () => {
    const rpc = vi.fn(async () => ({ data: 1, error: null })), q = { select: () => "ok", insert: vi.fn(), update: vi.fn(), upsert: vi.fn(), delete: vi.fn() };
    const db = readOnlyDb({ from: () => q, rpc, auth: {} } as never);
    expect(db.from("todos").select()).toBe("ok");
    for (const w of ["insert", "update", "upsert", "delete"] as const) expect(() => (db.from("kpi_indicators")[w] as (x: unknown) => unknown)({})).toThrow();
    expect(() => db.rpc("ai_settings_update")).toThrow(); expect(() => db.auth).toThrow();
    await db.rpc("kpi_mark_stale"); expect(rpc).not.toHaveBeenCalled(); await db.rpc("dash_daily"); expect(rpc).toHaveBeenCalledOnce();
  });
});

describe("streaming OpenAI", () => {
  beforeEach(() => { process.env.OPENAI_INTERNAL_API_KEY = "test-internal"; });
  afterEach(() => { vi.unstubAllGlobals(); delete process.env.OPENAI_INTERNAL_API_KEY; });
  const sse = (events: unknown[]) => new Response(events.map((e) => `data: ${JSON.stringify(e)}\r\n\r\n`).join(""), { status: 200 });
  const run = (signal = new AbortController().signal) => { let t = ""; return streamResponses({ model: "m" }, { signal, onDelta: (d) => { t += d; } }).then((r) => ({ r, t })); };
  it("merangkai teks, alat, dan pemakaian", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => sse([{ type: "response.output_text.delta", delta: "Ha" }, { type: "response.output_text.delta", delta: "lo" }, { type: "response.output_item.done", item: { type: "function_call", call_id: "c", name: "ambil_data", arguments: "{}" } }, { type: "response.completed", response: { usage: { input_tokens: 9, output_tokens: 3, input_tokens_details: { cached_tokens: 4 } } } }])));
    const { r, t } = await run(); expect(t).toBe("Halo"); expect(r).toMatchObject({ ok: true, usage: { input: 9, cached: 4, output: 3 }, toolCalls: [{ name: "ambil_data" }] });
  });
  it("429 sebelum generation dicoba sekali lagi dan tidak ditagih", async () => {
    const f = vi.fn(async () => new Response('{"error":{"code":"rate_limit_exceeded"}}', { status: 429 })); vi.stubGlobal("fetch", f);
    const { r } = await run(); expect(f).toHaveBeenCalledTimes(2); expect(r).toMatchObject({ ok: false, code: "rate_limit", billable: false });
  });
  it("stream terputus di tengah tetap dianggap bisa ditagih dan tidak diulang", async () => {
    const f = vi.fn(async () => sse([{ type: "response.output_text.delta", delta: "Sebagian" }])); vi.stubGlobal("fetch", f);
    const { r } = await run(); expect(f).toHaveBeenCalledOnce(); expect(r).toMatchObject({ ok: false, billable: true, text: "Sebagian" });
  });
});

it("skema visual menolak bentuk di luar kontrak dan pesan kuota tidak menyebut biaya", () => {
  expect(blockSchema.safeParse({ id: "x", type: "html", title: "t", html: "<b>" }).success).toBe(false);
  for (const c of ["daily_token", "budget", "paused", "rate_limit"]) expect(creativeAiMessage(c)).not.toMatch(/token|\$|USD/i);
});
