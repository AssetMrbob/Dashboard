import { describe, expect, it } from "vitest";
import { usulanOtomatis } from "@/lib/kpi-otomatis";

const base = { start: "2026-11-10", end: "2026-12-07", todos: [], projects: [], laporanTanggal: [], outputTypes: ["Naskah Iklan", "Desain"] };
const ind = (name: string, source = "otomatis") => ({ id: "x", name, source });
const todo = (o: Partial<{ done: boolean; done_at: string | null; deadline: string | null; date: string; output_type: string | null; category: string | null; is_idea: boolean; approval: string }>) =>
  ({ done: true, done_at: "2026-11-20T03:00:00Z", deadline: null, date: "2026-11-20", output_type: null, category: null, is_idea: false, approval: "tidak_perlu", ...o });

describe("usulanOtomatis", () => {
  it("maintenance Mario menunggu data inbox, lalu menilai balasan komentar dan DM 24 jam", () => {
    const indikator = ind("Maintenance akun: upload harian, min 15 story/hari", "semi_otomatis");
    const data = {
      ...base,
      storyDays: [{ recorded_date: "2026-11-20", stories_count: 15 }],
      contentMetrics: [{ platform: "instagram", format: "reels_video", pic_id: null, publish_at: "2026-11-20T03:00:00Z", views: 0, reach: 0, likes: 0, comments: 0, shares: 0, saves: 0, watch_time_seconds: 0, retention_rate_3s: 0, engagement_rate: 0, is_viral: false }],
    };
    expect(usulanOtomatis(indikator, data)).toBeNull();
    const hasil = usulanOtomatis(indikator, { ...data, inboxItems: [
      { kind: "comment" as const, received_at: "2026-11-20T08:00:00+07:00", reply_status: "replied" as const, replied_at: null },
      { kind: "comment" as const, received_at: "2026-11-20T09:00:00+07:00", reply_status: "pending" as const, replied_at: null },
      { kind: "dm" as const, received_at: "2026-11-20T08:00:00+07:00", reply_status: "replied" as const, replied_at: "2026-11-21T07:00:00+07:00" },
      { kind: "dm" as const, received_at: "2026-11-20T08:00:00+07:00", reply_status: "replied" as const, replied_at: "2026-11-21T09:00:00+07:00" },
    ] });
    expect(hasil?.nilai).toBe(75);
    expect(hasil?.info).toContain("DM ≤24 jam 1/2");
    expect(usulanOtomatis(indikator, { ...data, inboxItems: [
      { kind: "comment", received_at: "2026-11-20T08:00:00+07:00", reply_status: "replied", replied_at: null },
      { kind: "dm", received_at: "2026-11-20T08:00:00+07:00", reply_status: "replied", replied_at: null },
    ] })).toBeNull();
  });
  it("indikator manual tidak dihitung", () => {
    expect(usulanOtomatis(ind("Daily report", "manual"), base)).toBeNull();
  });
  it("daily report: hari unik di periode saja", () => {
    const r = usulanOtomatis(ind("Daily report terisi"), { ...base, laporanTanggal: ["2026-11-10", "2026-11-11", "2026-11-11", "2026-12-08", "2026-11-09"] });
    expect(r?.nilai).toBe(2);
  });
  it("project: Reni H-2=1, H-1=0,5, H-0=0 → 50%", () => {
    const p = (deadline: string, completed_at: string) => ({ status: "selesai", archived: false, deadline, completed_at });
    const r = usulanOtomatis(ind("Penyelesaian project intime"), { ...base, projects: [
      p("2026-11-22", "2026-11-20T03:00:00Z"), p("2026-11-22", "2026-11-21T03:00:00Z"), p("2026-11-22", "2026-11-22T03:00:00Z"),
    ] });
    expect(r?.nilai).toBe(50);
  });
  it("project tanpa data → tidak ada usulan", () => {
    expect(usulanOtomatis(ind("Kedisiplinan project"), base)).toBeNull();
  });
  it("request ontime: selesai ≤ deadline dibanding semua request jatuh tempo", () => {
    const r = usulanOtomatis(ind("Request selesai ontime"), { ...base, todos: [
      todo({ category: "Request", deadline: "2026-11-21", done_at: "2026-11-21T05:00:00Z" }),
      todo({ category: "request", deadline: "2026-11-21", done_at: "2026-11-22T05:00:00Z" }),
      todo({ category: "Request", deadline: "2026-11-25", done: false, done_at: null }),
      todo({ category: "Lain", deadline: "2026-11-21" }),
    ] });
    expect(r?.nilai).toBe(33.3);
  });
  it("ide/trend: hitung to-do bertanda ide di periode", () => {
    const r = usulanOtomatis(ind("Ide editing/trend baru"), { ...base, todos: [todo({ is_idea: true }), todo({ is_idea: true, date: "2026-10-01" }), todo({})] });
    expect(r?.nilai).toBe(1);
  });
  it("dealdone: jenis output di nama indikator, harus disetujui leader", () => {
    const r = usulanOtomatis(ind("Naskah iklan dealdone"), { ...base, todos: [
      todo({ output_type: "Naskah Iklan", approval: "disetujui" }),
      todo({ output_type: "Naskah Iklan", approval: "menunggu" }),
      todo({ output_type: "Desain", approval: "disetujui" }),
    ] });
    expect(r?.nilai).toBe(1);
  });
  it("dealdone: batas periode memakai tanggal WIB", () => {
    const r = usulanOtomatis(ind("Desain request dealdone"), { ...base, todos: [todo({ output_type: "Desain", approval: "disetujui", done_at: "2026-12-07T18:00:00Z" })] });
    expect(r?.nilai).toBe(0); // 8 Des 01.00 WIB = di luar periode
  });

  it("konten viral: hitung jumlah konten is_viral pada periode", () => {
    const r = usulanOtomatis(ind("Konten viral (IG >30K, TikTok >100K views)"), {
      ...base,
      contentMetrics: [
        { platform: "instagram", format: "reels_video", pic_id: null, publish_at: "2026-11-15T10:00:00Z", views: 35000, reach: 40000, likes: 2000, comments: 100, shares: 50, saves: 50, watch_time_seconds: 30, retention_rate_3s: 40, engagement_rate: 6.2, is_viral: true },
        { platform: "tiktok", format: "reels_video", pic_id: null, publish_at: "2026-11-16T10:00:00Z", views: 50000, reach: 50000, likes: 1000, comments: 50, shares: 20, saves: 10, watch_time_seconds: 20, retention_rate_3s: 25, engagement_rate: 2.1, is_viral: false },
        { platform: "instagram", format: "reels_video", pic_id: null, publish_at: "2026-10-01T10:00:00Z", views: 40000, reach: 40000, likes: 2000, comments: 100, shares: 50, saves: 50, watch_time_seconds: 30, retention_rate_3s: 40, engagement_rate: 6.2, is_viral: true },
      ],
    });
    expect(r?.nilai).toBe(1);
  });

  it("posting IG dengan ER >= 4%: hitung postingan IG yang lolos ambang ER", () => {
    const r = usulanOtomatis(ind("Posting IG dengan ER ≥4%"), {
      ...base,
      contentMetrics: [
        { platform: "instagram", format: "grafis", pic_id: null, publish_at: "2026-11-12T10:00:00Z", views: 10000, reach: 12000, likes: 500, comments: 50, shares: 20, saves: 30, watch_time_seconds: 0, retention_rate_3s: 0, engagement_rate: 6.0, is_viral: false },
        { platform: "instagram", format: "reels_video", pic_id: null, publish_at: "2026-11-14T10:00:00Z", views: 20000, reach: 25000, likes: 400, comments: 20, shares: 10, saves: 10, watch_time_seconds: 15, retention_rate_3s: 20, engagement_rate: 2.2, is_viral: false },
        { platform: "tiktok", format: "reels_video", pic_id: null, publish_at: "2026-11-15T10:00:00Z", views: 10000, reach: 10000, likes: 800, comments: 100, shares: 50, saves: 50, watch_time_seconds: 15, retention_rate_3s: 20, engagement_rate: 10.0, is_viral: false },
      ],
    });
    expect(r?.nilai).toBe(1);
  });

  it("visual impact (save + share >= 30): hitung konten dengan save + share minimal 30", () => {
    const r = usulanOtomatis(ind("Visual impact (save + share ≥30)"), {
      ...base,
      contentMetrics: [
        { platform: "instagram", format: "grafis", pic_id: null, publish_at: "2026-11-12T10:00:00Z", views: 5000, reach: 6000, likes: 100, comments: 10, shares: 15, saves: 20, watch_time_seconds: 0, retention_rate_3s: 0, engagement_rate: 2.9, is_viral: false },
        { platform: "instagram", format: "grafis", pic_id: null, publish_at: "2026-11-14T10:00:00Z", views: 5000, reach: 6000, likes: 100, comments: 10, shares: 5, saves: 10, watch_time_seconds: 0, retention_rate_3s: 0, engagement_rate: 2.5, is_viral: false },
      ],
    });
    expect(r?.nilai).toBe(1);
  });

  it("pertumbuhan follower: akumulasi pertumbuhan bersih di periode", () => {
    const r = usulanOtomatis(ind("Pertumbuhan follower IG"), {
      ...base,
      followers: [
        { platform: "instagram", net_growth: 50, followers_count: 1050, recorded_date: "2026-11-15" },
        { platform: "instagram", net_growth: 70, followers_count: 1120, recorded_date: "2026-11-20" },
        { platform: "tiktok", net_growth: 200, followers_count: 5000, recorded_date: "2026-11-20" },
        { platform: "instagram", net_growth: 100, followers_count: 900, recorded_date: "2026-10-01" },
      ],
    });
    expect(r?.nilai).toBe(120);
  });

  it("KPI follower tanpa nama platform hanya menghitung Instagram", () => {
    const r = usulanOtomatis(ind("Pertumbuhan follower bersih ≥10%"), {
      ...base,
      followers: [
        { platform: "instagram", net_growth: 70, followers_count: 1000, recorded_date: "2026-11-20" },
        { platform: "tiktok", net_growth: 200, followers_count: 5000, recorded_date: "2026-11-20" },
      ],
    });
    expect(r?.nilai).toBe(70);
  });

  it("KPI likes TikTok menjumlah video yang dinilai dan mengecualikan iklan", () => {
    const r = usulanOtomatis({ id: "likes", name: "Penambahan likes TikTok", source: "manual" }, {
      ...base,
      contentMetrics: [
        { platform: "tiktok", format: "reels_video", pic_id: null, publish_at: "2026-11-17T01:00:00Z", views: 1000, reach: 0, likes: 400, comments: 0, shares: 0, saves: 0, watch_time_seconds: 0, retention_rate_3s: 0, engagement_rate: 0, is_viral: false },
        { platform: "tiktok", format: "reels_video", pic_id: null, publish_at: "2026-11-18T01:00:00Z", views: 1000, reach: 0, likes: 900, comments: 0, shares: 0, saves: 0, watch_time_seconds: 0, retention_rate_3s: 0, engagement_rate: 0, is_viral: false, kecualikan_kpi: true },
        { platform: "instagram", format: "reels_video", pic_id: null, publish_at: "2026-11-17T01:00:00Z", views: 1000, reach: 0, likes: 300, comments: 0, shares: 0, saves: 0, watch_time_seconds: 0, retention_rate_3s: 0, engagement_rate: 0, is_viral: false },
      ],
    });
    expect(r?.nilai).toBe(400);
  });
});

describe("akurasi revisi dari QC", () => {
  const ind = { id: "x", name: "Akurasi revisi", source: "semi_otomatis" };
  const base = { start: "2026-11-01", end: "2026-11-30", todos: [], projects: [], laporanTanggal: [], outputTypes: [] };
  it("memakai rumus qc-dashboard hanya untuk ACC di periode", () => {
    const u = usulanOtomatis(ind, {
      ...base,
      qcItems: [
        { jenis: "no_revisi", acc_at: "2026-11-10T03:00:00Z" },
        { jenis: "minor", acc_at: "2026-11-11T03:00:00Z" },
        { jenis: "major", acc_at: "2026-10-01T03:00:00Z" },
      ],
    });
    expect(u?.nilai).toBe(75);
  });
  it("tanpa karya ACC = tidak ada usulan", () => expect(usulanOtomatis(ind, base)).toBeNull());
});

import { rentangKonten } from "@/lib/periode-konten";

describe("rentang konten digeser 7 hari (keputusan Owner 25 Nov 2026)", () => {
  it("periode transisi 10 Nov – 7 Des: konten 10 – 30 Nov", () => {
    expect(rentangKonten("2026-11-10", "2026-12-07")).toEqual({ start: "2026-11-10", end: "2026-11-30" });
  });
  it("periode berikutnya 8 Des – 4 Jan: konten 1 – 28 Des (bersambung, tanpa celah)", () => {
    expect(rentangKonten("2026-12-08", "2027-01-04")).toEqual({ start: "2026-12-01", end: "2026-12-28" });
  });
  it("periode lama sebelum aturan: tidak digeser", () => {
    expect(rentangKonten("2026-10-13", "2026-11-09")).toEqual({ start: "2026-10-13", end: "2026-11-09" });
  });
  const cm = (publish_at: string, o: Record<string, unknown> = {}) => ({ platform: "tiktok", format: "reels_video", pic_id: null, publish_at,
    views: 150000, reach: 0, likes: 10, comments: 0, shares: 0, saves: 0, watch_time_seconds: 0, retention_rate_3s: 0, engagement_rate: 0, is_viral: true, ...o });
  it("konten viral: konten 6 Des (umur < 7 hari) belum dihitung, yang dikecualikan tidak dihitung", () => {
    const r = usulanOtomatis(ind("Konten viral (IG >30K, TikTok >100K views)"), {
      ...base,
      contentMetrics: [cm("2026-11-17T01:00:00Z"), cm("2026-12-06T01:00:00Z"), cm("2026-11-17T02:00:00Z", { kecualikan_kpi: true })],
    });
    expect(r?.nilai).toBe(1);
    expect(r?.info).toContain("10 Nov");
  });
  it("follower tidak digeser: 5 Des tetap dihitung", () => {
    const r = usulanOtomatis(ind("Pertumbuhan follower IG"), {
      ...base, followers: [{ platform: "instagram", net_growth: 40, followers_count: 1, recorded_date: "2026-12-05" }],
    });
    expect(r?.nilai).toBe(40);
  });
});

describe("KPI current period canonical metrics",()=>{const data={...base,start:"2026-12-08",end:"2027-01-04"};const measured={platform:"instagram",format:"reels_video",pic_id:null,publish_at:"2026-12-02T00:00:00Z",views:100,reach:100,likes:5,comments:0,shares:0,saves:0,watch_time_seconds:0,retention_rate_3s:null,engagement_rate:5,is_viral:false};it("uses percentage not count and leaves missing retention unavailable",()=>{const d={...data,contentMetrics:[measured,{...measured,engagement_rate:1}]};expect(usulanOtomatis({...ind("Konten dengan ER ≥4%"),unit:"%"},d)?.nilai).toBe(50);expect(usulanOtomatis(ind("Hook retention 3 detik ≥30%"),d)).toBeNull();expect(usulanOtomatis(ind("Hook retention 3 detik ≥30%"),{...data,contentMetrics:[{...measured,retention_rate_3s:0}]} )?.nilai).toBe(0);});});

it("current period production requires authoritative To-do review rows, not legacy approved task totals",()=>{const d={...base,start:"2026-12-08",end:"2027-01-04"};expect(usulanOtomatis(ind("Desain request dealdone"),d)).toBeNull();const row={todo_id:"1",title:"Desain A",work_url:"https://example.com/a",output_type:"Desain",bucket:"graphic_request",completed_on:"2026-12-09",duplicate_count:0,fingerprint:"a",decision:"counted" as const};expect(usulanOtomatis(ind("Desain request dealdone"),{...d,productionTodos:[row,{...row,todo_id:"2",decision:"pending"}]})?.nilai).toBe(1);});

it("shared follower data missing is unavailable and ads/YouTube winning are not social viral",()=>{const d={...base,start:"2026-12-08",end:"2027-01-04"};expect(usulanOtomatis(ind("Pertumbuhan follower IG"),d)).toBeNull();for(const name of ["Winning content (YouTube >1.000 views)","Winning content marketing (iklan)","Winning content / winning ads"])expect(usulanOtomatis(ind(name,"manual"),d)).toBeNull();});
