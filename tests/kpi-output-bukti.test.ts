import { describe, expect, it } from "vitest";
import { usulanOtomatis, type Data } from "@/lib/kpi-otomatis";
import { buktiHref, punyaBuktiManual } from "@/lib/kpi-bukti";
import { outputsForKpi } from "@/lib/kpi-output-options";

const opsi = ["Naskah", "Grafis", "Video", "Thumbnail", "Story", "Naskah Request", "Konten Request", "Naskah IG", "Naskah TikTok", "Video IG", "Video TikTok", "Naskah Iklan", "Naskah YouTube", "Video Iklan", "Video YouTube", "Desain", "Thumbnail YouTube", "Video Rombongan"].map((name) => ({ name }));
const pilih = (kpi: string[], nickname: string, job_title: string) => outputsForKpi(opsi, kpi, { nickname, job_title }).map((o) => o.name);

describe("pilihan output mengikuti KPI", () => {
  it.each([
    ["Zakki", "Desain Grafis", ["Konten grafis dealdone", "Thumbnail IG dealdone", "Request selesai ontime"], ["Grafis", "Thumbnail", "Konten Request"]],
    ["Sulton", "Video Editor", ["Video IG dealdone", "Video TikTok dealdone"], ["Konten Request", "Video IG", "Video TikTok"]],
    ["Cindy", "Content Creator", ["Naskah IG dealdone (grafis + reels)", "Naskah TikTok dealdone"], ["Naskah Request", "Naskah IG", "Naskah TikTok"]],
    ["Mario", "Social Media Officer", ["Maintenance akun: upload harian, min 15 story/hari"], ["Grafis", "Video", "Story"]],
    ["Alin", "Desain Grafis", ["Desain request dealdone", "Thumbnail YouTube dealdone"], ["Konten Request", "Desain", "Thumbnail YouTube"]],
    ["Ajib", "Video Editor", ["Video YouTube dealdone", "Video rombongan dealdone"], ["Konten Request", "Video YouTube", "Video Rombongan"]],
    ["Amar", "Video Editor", ["Video iklan dealdone"], ["Konten Request", "Video Iklan"]],
    ["Ilham", "Leader Marketing", ["Konten iklan siap upload dari tim", "Naskah konten marketing"], ["Naskah Request", "Naskah Iklan", "Naskah YouTube"]],
  ])("%s", (nama, jabatan, kpi, hasil) => expect(pilih(kpi, nama, jabatan)).toEqual(hasil));
  it("periode tanpa indikator mempertahankan pilihan lama", () => expect(pilih([], "Zakki", "Desain Grafis")).toContain("Video"));
});

describe("to-do request masuk KPI beserta bukti", () => {
  const ind = { id: "r", name: "Request selesai ontime", source: "otomatis", unit: "%" };
  const todo = { title: "Cermin Selfie", done: true, done_at: "2026-12-15T08:22:00Z", deadline: null, date: "2026-12-15", output_type: "Konten Request", category: "Request", is_idea: false, approval: "tidak_perlu", work_url: "https://example.com/a" };
  const base: Data = { start: "2026-12-08", end: "2027-01-04", todos: [], projects: [], laporanTanggal: [], outputTypes: [], requests: [] };
  it("menghitung to-do selesai yang punya link", () => {
    const u = usulanOtomatis(ind, { ...base, todos: [todo, { ...todo, category: "Campaign / Event", work_url: "https://example.com/b" }, { ...todo, work_url: null }, { ...todo, done: false, done_at: null }, { ...todo, output_type: "Grafis", category: "Sosmed IG" }] });
    expect(u?.nilai).toBe(100);
    expect(u?.info).toContain("2/2");
    expect(u?.bukti?.filter((b) => b.dihitung)).toHaveLength(2);
    expect(u?.bukti?.[0]).toMatchObject({ judul: "Cermin Selfie", url: "https://example.com/a" });
    expect(u?.bukti?.some((b) => !b.dihitung && /link karya kosong/.test(b.ket ?? ""))).toBe(true);
  });
  it("Request induk tetap memakai deadline dan karya yang sama tidak dobel", () => {
    const induk = { title: "Banner", status: "selesai", review_status: "disetujui", requested_deadline: "2026-12-14", completed_at: "2026-12-15T03:00:00Z", result_url: "https://example.com/a" };
    const u = usulanOtomatis(ind, { ...base, requests: [induk], todos: [todo, { ...todo, work_url: "https://example.com/b" }] });
    expect(u).toMatchObject({ nilai: 50 });
  });
  it("tanpa request selesai tidak ada nilai, dan di luar periode diabaikan", () => {
    expect(usulanOtomatis(ind, base)).toBeNull();
    expect(usulanOtomatis(ind, { ...base, todos: [{ ...todo, done_at: "2026-12-07T03:00:00Z" }] })).toBeNull();
  });
  it("jumlah bukti dealdone sama dengan nilai", () => {
    const row = { todo_id: "1", title: "Feed", work_url: "https://example.com/f", output_type: "Grafis", bucket: "graphic_ig", completed_on: "2026-12-10", duplicate_count: 0, fingerprint: "x", decision: "counted" as const };
    const u = usulanOtomatis({ ...ind, name: "Konten grafis dealdone" }, { ...base, productionTodos: [row, { ...row, todo_id: "2", bucket: "thumb_ig" }] });
    expect(u?.nilai).toBe(1);
    expect(u?.bukti).toHaveLength(1);
  });
});

it("tautan bukti aman dan bukti manual wajib", () => {
  expect(buktiHref("javascript:alert(1)")).toBeNull();
  expect(buktiHref("//evil.example")).toBeNull();
  expect(buktiHref("/preview-dashboard/qc-v3")).toBe("/preview-dashboard/qc-v3");
  expect(punyaBuktiManual("", "  ")).toBe(false);
  expect(punyaBuktiManual("", "Coaching 10 Des")).toBe(true);
});
