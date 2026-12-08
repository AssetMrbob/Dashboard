import { describe, expect, it } from "vitest";
import { DEFAULT_PREFS, TONES, claimOnce, findNew, isImportant, loadLocalPrefs, normalizePrefs, saveLocalPrefs, shouldPlay, toneDuration, type ClaimStore } from "@/lib/notification-sound";

const mem = (): ClaimStore => { const m = new Map<string, string>(); return { get: (k) => m.get(k) ?? null, set: (k, v) => void m.set(k, v) }; };
const now = Date.parse("2026-12-07T12:00:00Z");
const row = (id: string, minutesAgo: number) => ({ id, created_at: new Date(now - minutesAgo * 60_000).toISOString() });

describe("suara notifikasi", () => {
  it("nada pendek 0,5–1 detik", () => {
    for (const t of TONES) { const d = toneDuration(t.id); expect(d).toBeGreaterThanOrEqual(0.5); expect(d).toBeLessThanOrEqual(1); }
  });
  it("notifikasi lama, refresh, dan reconnect tidak dianggap baru", () => {
    const known = new Set(["a"]);
    // a sudah terlihat; b dibuat 1 jam sebelum halaman dibuka (lama); c baru setelah halaman dibuka
    const fresh = findNew([row("a", 0), row("b", 60), row("c", -1)], known, now);
    expect(fresh.map((r) => r.id)).toEqual(["c"]);
    // polling/reconnect berikutnya dengan data yang sama: tidak ada yang baru lagi
    ["a", "b", "c"].forEach((id) => known.add(id));
    expect(findNew([row("a", 0), row("b", 60), row("c", -1)], known, now)).toEqual([]);
  });
  it("banyak tab: satu notifikasi hanya berbunyi sekali", () => {
    const shared = mem();
    expect(claimOnce(shared, "n1")).toBe(true);  // tab 1
    expect(claimOnce(shared, "n1")).toBe(false); // tab 2
    expect(claimOnce(shared, "n2")).toBe(true);
  });
  it("klaim tetap aman bila penyimpanan rusak dan dibatasi 200 id", () => {
    const s = mem(); s.set("mrbob:notif-sounded", "bukan json");
    expect(claimOnce(s, "x")).toBe(true);
    for (let i = 0; i < 250; i++) claimOnce(s, "id" + i);
    expect(JSON.parse(s.get("mrbob:notif-sounded")!).length).toBe(200);
  });
  it("Hanya notifikasi penting: QC/ACC to-do/laporan/request bunyi, booking tidak", () => {
    expect(isImportant({ kind: "qc_submission", link: "/qc" })).toBe(true);
    expect(isImportant({ kind: "approval", link: "/todo" })).toBe(true);
    expect(isImportant({ kind: "pengingat_laporan", link: "/laporan" })).toBe(true);
    expect(isImportant({ kind: "booking", link: "/booking" })).toBe(false);
    const p = { ...DEFAULT_PREFS, importantOnly: true };
    expect(shouldPlay(p, { kind: "booking", link: "/booking" })).toBe(false);
    expect(shouldPlay(p, { kind: "qc_revisi", link: "/qc" })).toBe(true);
  });
  it("suara mati atau volume 0 tidak bunyi", () => {
    expect(shouldPlay({ ...DEFAULT_PREFS, enabled: false }, { kind: "qc_acc", link: "/qc" })).toBe(false);
    expect(shouldPlay({ ...DEFAULT_PREFS, volume: 0 }, { kind: "qc_acc", link: "/qc" })).toBe(false);
  });
  it("preferensi tersimpan per pengguna dan data rusak kembali ke default", () => {
    const s = mem();
    saveLocalPrefs(s, "u1", { enabled: false, volume: 0.3, tone: "denting", importantOnly: true });
    expect(loadLocalPrefs(s, "u1")).toEqual({ enabled: false, volume: 0.3, tone: "denting", importantOnly: true });
    expect(loadLocalPrefs(s, "u2")).toBeNull();
    expect(normalizePrefs({ volume: 9, tone: "keras", enabled: "ya" })).toEqual({ ...DEFAULT_PREFS, volume: 1 });
  });
});

describe("pengingat KPI & leader", () => {
  it("pengingat KPI selalu penting", async () => {
    const { isImportant } = await import("@/lib/notification-sound");
    expect(isImportant({ kind: "kpi_urgent", link: "/target-kpi" })).toBe(true);
    expect(isImportant({ kind: "kpi_tutor_talent", link: null })).toBe(true);
    expect(isImportant({ kind: "leader_todo_belum", link: "/absen" })).toBe(true);
  });
  it("tautan /absen menuju halaman Absen", async () => {
    const { notificationV3Href } = await import("@/lib/notifications-v3");
    expect(notificationV3Href("/absen", "leader", "light")).toBe("/preview-dashboard/absen-v3");
  });
});
