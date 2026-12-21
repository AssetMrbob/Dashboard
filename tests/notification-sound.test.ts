import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { DEFAULT_PREFS, SOUND_FILES, TONES, claimOnce, findNew, isImportant, loadLocalPrefs, normalizeHidden, normalizePrefs, saveLocalPrefs, shouldPlay, shouldShow, soundKeyFor, toneDuration, type ClaimStore } from "@/lib/notification-sound";

const mem = (): ClaimStore => { const m = new Map<string, string>(); return { get: (k) => m.get(k) ?? null, set: (k, v) => void m.set(k, v) }; };
const now = Date.parse("2026-12-07T12:00:00Z");
const row = (id: string, minutesAgo: number) => ({ id, created_at: new Date(now - minutesAgo * 60_000).toISOString() });

describe("suara notifikasi", () => {
  it("nada pendek 0,5–1 detik", () => {
    for (const t of TONES.filter((x) => x.id !== "tim")) { const d = toneDuration(t.id as "lembut" | "tetes" | "denting"); expect(d).toBeGreaterThanOrEqual(0.5); expect(d).toBeLessThanOrEqual(1); }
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
  it("kategori yang dimatikan tidak tampil dan tidak berbunyi", () => {
    const p = { ...DEFAULT_PREFS, hidden: ["Booking" as const] };
    expect(shouldShow(p, { kind: "booking", link: "/booking" })).toBe(false);
    expect(shouldShow(p, { kind: "qc_acc", link: "/qc" })).toBe(true);
    expect(shouldPlay(p, { kind: "booking", link: "/booking" })).toBe(false);
    expect(normalizeHidden(["Booking", "Palsu", "QC"])).toEqual(["QC", "Booking"]);
  });
  it("preferensi tersimpan per pengguna dan data rusak kembali ke default", () => {
    const s = mem();
    saveLocalPrefs(s, "u1", { enabled: false, volume: 0.3, tone: "denting", importantOnly: true, hidden: ["Booking"] });
    expect(loadLocalPrefs(s, "u1")).toEqual({ enabled: false, volume: 0.3, tone: "tim", importantOnly: true, hidden: ["Booking"] });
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

describe("suara tim per jenis notifikasi", () => {
  it("jenis notifikasi memilih suara yang sesuai", () => {
    expect(soundKeyFor({ kind: "qc_submission", title: "Pengajuan QC: X" })).toBe("ajukan");
    expect(soundKeyFor({ kind: "qc_resubmit" })).toBe("ajukan");
    expect(soundKeyFor({ kind: "qc_forward", title: "QC untuk SPV" })).toBe("ajukan");
    expect(soundKeyFor({ kind: "qc_revisi", title: "Revisi ke-1: X" })).toBe("revisi");
    expect(soundKeyFor({ kind: "konten", title: "Komentar naskah" })).toBe("revisi");
    expect(soundKeyFor({ kind: "konten", title: "Komentar naskah iklan" })).toBe("revisi");
    expect(soundKeyFor({ kind: "qc_acc", title: "ACC: X" })).toBe("acc");
    expect(soundKeyFor({ kind: "konten", title: "Naskah ACC, siap diproduksi" })).toBe("acc");
    expect(soundKeyFor({ kind: "konten", title: "Revisi naskah siap diperiksa" })).toBe("ajukan");
  });
  it("jenis lain dan data kosong memakai suara umum", () => {
    for (const kind of ["booking", "laporan", "approval", "todo", "todo_project", "request", "kpi_urgent", "pengingat_laporan", "tidak_dikenal"]) {
      expect(soundKeyFor({ kind, title: "apa saja" })).toBe("umum");
    }
    expect(soundKeyFor({ kind: "konten" })).toBe("umum");
    expect(soundKeyFor({ kind: "QC_ACC" })).toBe("acc");
  });
  it("Suara tim jadi default dan bisa dipilih; nilai asing tetap kembali ke default", () => {
    expect(DEFAULT_PREFS.tone).toBe("tim");
    expect(TONES.map((t) => t.id)).toContain("tim");
    expect(normalizePrefs({ tone: "tim" }).tone).toBe("tim");
    expect(normalizePrefs({ tone: "lembut" }).tone).toBe("tim");
    expect(normalizePrefs({ tone: "denting" }).tone).toBe("tim");
    expect(normalizePrefs({ tone: "keras" }).tone).toBe("tim");
  });
  it("setiap suara ada di public/sounds, berformat mp3, dan ringan", () => {
    const srcs = Object.values(SOUND_FILES).map((f) => f.src);
    expect(new Set(srcs).size).toBe(srcs.length);
    for (const src of srcs) {
      expect(src).toMatch(/^\/sounds\/[a-z0-9-]+\.mp3$/);
      const bytes = readFileSync(join(process.cwd(), "public", src));
      expect(bytes.length).toBeGreaterThan(1000);
      expect(bytes.length).toBeLessThan(100 * 1024);
      // mp3: tag ID3 atau penanda frame 0xFFEx
      expect(bytes.subarray(0, 3).toString("latin1") === "ID3" || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0)).toBe(true);
    }
  });
  it("database mengizinkan setiap nada yang ada di aplikasi (migrasi terbaru untuk notification_preferences_tone_check)", () => {
    const dir = join(process.cwd(), "supabase", "migrations");
    const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
    const latest = files.filter((f) => readFileSync(join(dir, f), "utf8").includes("notification_preferences_tone_check")).pop();
    expect(latest, "tidak ada migrasi untuk aturan nada").toBeTruthy();
    const sql = readFileSync(join(dir, latest!), "utf8");
    for (const t of TONES) expect(sql, `nada ${t.id} belum diizinkan di ${latest}`).toContain(`'${t.id}'`);
  });
});
