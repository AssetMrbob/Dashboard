import { describe, expect, it } from "vitest";
import { belumAcc, buildQcThreads, catatanAsli, type QcComment } from "@/lib/qc-thread";
import type { QcAnnotation, QcItem, QcRound } from "@/lib/qc";

const ann = (id: string, timestamp: number): QcAnnotation => ({ id, tool: "comment", x: -1, y: -1, text: id, color: "#2563eb", timestamp, author: "Dewi", authorId: "dewi", createdAt: "2026-12-28T01:00:00Z", resolved: false });
const round = (o: Partial<QcRound>): QcRound => ({ id: "r1", item_id: "i", layer: 1, round_no: 1, file_url: "x", note: "", submitted_at: "2026-12-28T00:00:00Z", decision: null, jenis: null, kategori: [], keterangan: "", annotations: [], reviewed_at: null, reviewed_by: null, ...o });
const r1 = round({ decision: "revisi", jenis: "minor", keterangan: "kerjakan hari ini ya", annotations: [ann("b", 14), ann("a", 3)], reviewed_at: "2026-12-28T02:00:00Z", reviewed_by: "dewi" });
const r2 = round({ id: "r2", round_no: 2, submitted_at: "2026-12-28T05:00:00Z", note: "sudah diperbaiki" });
const item = (status: QcItem["status"], rounds: QcRound[]) => ({ id: "i", type: "video", creator_id: "sulton", creator_name: "Sulton", target_leader_id: "dewi", target_leader_name: "Dewi", status, layer: 1, rounds }) as unknown as QcItem;
const c = (o: Partial<QcComment>): QcComment => ({ id: "c1", thread: null, author_id: "sulton", author_name: "Sulton", body: "ok", images: [], created_at: "2026-12-28T06:00:00Z", ...o });
const run = (it: QcItem, extra: Partial<Parameters<typeof buildQcThreads>[0]> = {}) => buildQcThreads({ item: it, shown: it.rounds.at(-1), drafts: [], comments: [], acc: new Set(), ...extra });
const ringkas = (t: ReturnType<typeof run>) => t.map((x) => `${x.key}:${x.stage}`);

describe("daftar komentar QC", () => {
  it("setelah minta revisi: catatan di atas, komentar urut detik, belum direvisi", () => {
    expect(ringkas(run(item("revisi", [r1])))).toEqual(["ket-r1:note", "a:open", "b:open"]);
  });
  it("setelah dikirim ulang: komentar lama perlu dicek, yang ACC selesai, catatan lama di bawah", () => {
    const t = run(item("menunggu", [r1, r2]), { acc: new Set(["a"]) });
    expect(ringkas(t)).toEqual(["kirim-r2:note", "b:review", "a:done", "ket-r1:note"]);
    expect(t[1].earlier).toBe(true);
    expect(belumAcc(t)).toHaveLength(1);
  });
  it("penilai membalas setelah kiriman terakhir: kembali belum direvisi; balasan editor tidak mengubah status", () => {
    const it2 = item("menunggu", [r1, r2]);
    expect(run(it2, { comments: [c({ thread: "a", author_id: "dewi" })] }).find((x) => x.key === "a")?.stage).toBe("open");
    expect(run(it2, { comments: [c({ thread: "a" })] }).find((x) => x.key === "a")?.stage).toBe("review");
  });
  it("draf memakai anotasi apa adanya dan nomor sama dengan penanda", () => {
    const d = [ann("z", 9), ann("y", 1)];
    const t = run(item("menunggu", [round({})]), { drafts: d });
    expect(t.map((x) => [x.key, x.stage, x.no])).toEqual([["y", "draft", 2], ["z", "draft", 1]]);
    expect(t[1].ann).toBe(d[0]);
  });
  it("karya ACC: semua selesai, catatan umum tetap catatan", () => {
    const t = run(item("acc", [r1, { ...r2, decision: "acc" }]), { comments: [c({ id: "n", author_id: "dewi" })] });
    expect(belumAcc(t)).toHaveLength(0);
    expect(t[0]).toMatchObject({ key: "n", stage: "note" });
  });
  it("foto dari penulis komentar menyatu, bukan jadi balasan", () => {
    const t = run(item("revisi", [r1]), { comments: [c({ thread: "a", author_id: "dewi", body: "", images: ["f"] }), c({ id: "c2", thread: "a", body: "siap" })] }).find((x) => x.key === "a")!;
    expect(t.images).toEqual(["f"]); expect(t.replies.map((x) => x.id)).toEqual(["c2"]);
  });
});

describe("revisi susulan dan catatan otomatis", () => {
  it("draf susulan tampil bersama yang sudah terkirim, nomornya melanjutkan", () => {
    const t = run(item("revisi", [r1]), { drafts: [ann("baru", 1)] });
    expect(t.map((x) => [x.key, x.stage, x.no])).toEqual([["ket-r1", "note", undefined], ["baru", "draft", 3], ["a", "open", 2], ["b", "open", 1]]);
  });
  it("kalimat buatan sistem tidak tampil sebagai catatan, kecuali sudah dibalas", () => {
    const maju = round({ note: "Diteruskan oleh leader setelah ACC." });
    expect(run(item("menunggu", [maju]))).toHaveLength(0);
    expect(run(item("menunggu", [maju]), { comments: [c({ thread: "kirim-r1" })] })).toHaveLength(1);
    expect(catatanAsli("Masih ada 3 komentar yang belum ACC.")).toBe("");
    expect(catatanAsli(" logonya digeser ")).toBe("logonya digeser");
  });
  it("revisi Canva urut slide", () => {
    const s = (id: string, page: number) => ({ ...ann(id, 0), timestamp: undefined, page });
    expect(run(item("revisi", [{ ...r1, keterangan: "", annotations: [s("x", 5), s("y", 2)] }])).map((x) => x.key)).toEqual(["y", "x"]);
  });
});
