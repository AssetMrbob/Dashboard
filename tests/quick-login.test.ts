import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { signOut, signIn, createClient, redirect, revalidatePath, headersGet } = vi.hoisted(() => {
  const signOut = vi.fn();
  const signIn = vi.fn();
  return {
    signOut, signIn,
    createClient: vi.fn(async () => ({ auth: { signOut, signInWithPassword: signIn } })),
    redirect: vi.fn((to: string) => { throw new Error(`REDIRECT:${to}`); }),
    revalidatePath: vi.fn(),
    headersGet: vi.fn(() => "1.2.3.4"),
  };
});

vi.mock("@/lib/supabase/server", () => ({ createClient }));
vi.mock("next/navigation", () => ({ redirect }));
vi.mock("next/cache", () => ({ revalidatePath }));
vi.mock("next/headers", () => ({ headers: async () => ({ get: headersGet }) }));

import { quickLoginEmail, quickLoginEnabled, quickLoginUsers } from "@/lib/quick-login";
import { QUICK_USERS, findQuickUser } from "@/lib/quick-login-users";
import { quickLogin, switchUser } from "@/app/login/quick-actions";
import { loginIpLimiter } from "@/lib/rate-limit";

const PW = "0123456789abcdef0123";
const ACC = JSON.stringify({ bayu: "bayu@contoh.id", dewi: "dewi@contoh.id", mario: "Mario@Contoh.id" });

function aktif(over: Record<string, string> = {}) {
  const env: Record<string, string> = {
    ENABLE_QUICK_LOGIN: "true", VERCEL_ENV: "preview", VERCEL_TARGET_ENV: "", NODE_ENV: "test", QUICK_LOGIN_ALLOW_PRODUCTION: "", QUICK_LOGIN_PASSWORD: PW, QUICK_LOGIN_ACCOUNTS: ACC, ...over,
  };
  for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  loginIpLimiter.reset("quick:1.2.3.4");
  signIn.mockResolvedValue({ error: null });
});
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); vi.clearAllMocks(); });

describe("quickLoginEnabled", () => {
  it("semua syarat terpenuhi (Preview) -> true", () => { aktif(); expect(quickLoginEnabled()).toBe(true); });
  it("VERCEL_ENV kosong (lokal) -> true", () => { aktif({ VERCEL_ENV: "" }); expect(quickLoginEnabled()).toBe(true); });
  it("password tepat 16 karakter -> true", () => { aktif({ QUICK_LOGIN_PASSWORD: "x".repeat(16) }); expect(quickLoginEnabled()).toBe(true); });
  it.each([{ VERCEL_ENV: "production" }, { VERCEL_TARGET_ENV: "production" }, { NODE_ENV: "production", VERCEL_ENV: "" }] as Record<string, string>[])("production tetap mati dengan flag lama: %j", (over) => {
    aktif({ ...over, QUICK_LOGIN_ALLOW_PRODUCTION: "true" });
    expect(quickLoginEnabled()).toBe(false);
    expect(quickLoginUsers()).toEqual([]);
  });

  it.each([
    ["tanpa env sama sekali", { ENABLE_QUICK_LOGIN: "", QUICK_LOGIN_PASSWORD: "", QUICK_LOGIN_ACCOUNTS: "" }],
    ["ENABLE_QUICK_LOGIN kosong", { ENABLE_QUICK_LOGIN: "" }],
    ["ENABLE_QUICK_LOGIN bukan 'true'", { ENABLE_QUICK_LOGIN: "1" }],
    ["ENABLE_QUICK_LOGIN 'TRUE'", { ENABLE_QUICK_LOGIN: "TRUE" }],
    ["VERCEL_ENV=production tanpa ALLOW_PRODUCTION", { VERCEL_ENV: "production" }],
    ["VERCEL_ENV=production, ALLOW_PRODUCTION bukan 'true'", { VERCEL_ENV: "production", QUICK_LOGIN_ALLOW_PRODUCTION: "1" }],
    ["VERCEL_TARGET_ENV=production tanpa ALLOW_PRODUCTION", { VERCEL_TARGET_ENV: "production" }],
    ["password kosong", { QUICK_LOGIN_PASSWORD: "" }],
    ["password 15 karakter", { QUICK_LOGIN_PASSWORD: "x".repeat(15) }],
    ["QUICK_LOGIN_ACCOUNTS kosong", { QUICK_LOGIN_ACCOUNTS: "" }],
    ["QUICK_LOGIN_ACCOUNTS bukan JSON", { QUICK_LOGIN_ACCOUNTS: "{rusak" }],
    ["QUICK_LOGIN_ACCOUNTS array", { QUICK_LOGIN_ACCOUNTS: '["a@b.co"]' }],
    ["QUICK_LOGIN_ACCOUNTS objek kosong", { QUICK_LOGIN_ACCOUNTS: "{}" }],
    ["QUICK_LOGIN_ACCOUNTS nilai bukan email", { QUICK_LOGIN_ACCOUNTS: '{"bayu":"bukan-email"}' }],
    ["QUICK_LOGIN_ACCOUNTS nilai bukan string", { QUICK_LOGIN_ACCOUNTS: '{"bayu":1}' }],
    ["QUICK_LOGIN_ACCOUNTS tanpa nickname yang dikenal", { QUICK_LOGIN_ACCOUNTS: '{"orang":"orang@contoh.id"}' }],
  ] as [string, Record<string, string>][])("%s -> false", (_n, over) => {
    aktif(over);
    expect(quickLoginEnabled()).toBe(false);
  });
});

describe("daftar & allowlist", () => {
  it("10 akun tampilan, tanpa email di data repo", () => {
    expect(QUICK_USERS).toHaveLength(10);
    expect(JSON.stringify(QUICK_USERS)).not.toMatch(/@/);
    expect(QUICK_USERS.filter((u) => u.role === "super_admin").map((u) => u.nickname)).toEqual(["Bayu"]);
  });
  it("kartu hanya untuk nickname yang ada di QUICK_LOGIN_ACCOUNTS", () => {
    aktif();
    expect(quickLoginUsers().map((u) => u.nickname)).toEqual(["Bayu", "Dewi", "Mario"]);
  });
  it("nonaktif -> tidak ada kartu", () => {
    aktif({ ENABLE_QUICK_LOGIN: "" });
    expect(quickLoginUsers()).toEqual([]);
  });
  it("nickname -> email dari env (huruf kecil), abaikan besar/kecil nickname", () => {
    aktif();
    expect(quickLoginEmail("BAYU")).toBe("bayu@contoh.id");
    expect(quickLoginEmail("Mario")).toBe("mario@contoh.id");
  });
  it.each(["", "Cindy", "orang", "bayu@contoh.id", null, undefined, 42, {}])("nickname %j ditolak", (n) => {
    aktif();
    expect(quickLoginEmail(n)).toBeUndefined();
  });
  it("findQuickUser", () => {
    expect(findQuickUser(" reni ")?.nickname).toBe("Reni");
    expect(findQuickUser("x")).toBeUndefined();
  });
});

describe("server action", () => {
  it.each([["quickLogin", quickLogin], ["switchUser", switchUser]] as const)("%s saat nonaktif: error, tanpa menyentuh Supabase", async (_n, fn) => {
    vi.stubEnv("ENABLE_QUICK_LOGIN", "");
    expect(await fn("bayu")).toEqual({ error: "Login cepat tidak aktif" });
    expect(createClient).not.toHaveBeenCalled();
    expect(signOut).not.toHaveBeenCalled();
    expect(signIn).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });

  it("production: kedua server action ditolak meski flag lama menyala", async () => {
    aktif({ VERCEL_ENV: "production", QUICK_LOGIN_ALLOW_PRODUCTION: "true" });
    expect(await quickLogin("bayu")).toEqual({ error: "Login cepat tidak aktif" });
    expect(await switchUser("bayu")).toEqual({ error: "Login cepat tidak aktif" });
    expect(createClient).not.toHaveBeenCalled();
    expect(signOut).not.toHaveBeenCalled();
    expect(signIn).not.toHaveBeenCalled();
  });

  it("aktif tapi nickname tak dikenal / tak ada di env: ditolak sebelum Supabase", async () => {
    aktif();
    expect(await quickLogin("orang")).toEqual({ error: "Akun tidak dikenal." });
    expect(await quickLogin("Cindy")).toEqual({ error: "Akun tidak dikenal." });
    expect(await quickLogin("bayu@contoh.id")).toEqual({ error: "Akun tidak dikenal." });
    expect(createClient).not.toHaveBeenCalled();
  });

  it("quickLogin sukses: signIn dengan email dari env + password server, revalidate, redirect /", async () => {
    aktif();
    await expect(quickLogin("Dewi")).rejects.toThrow("REDIRECT:/");
    expect(signOut).not.toHaveBeenCalled();
    expect(signIn).toHaveBeenCalledWith({ email: "dewi@contoh.id", password: PW });
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("switchUser sukses: signOut lokal lalu signIn", async () => {
    aktif();
    await expect(switchUser("mario")).rejects.toThrow("REDIRECT:/");
    expect(signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(signOut.mock.invocationCallOrder[0]).toBeLessThan(signIn.mock.invocationCallOrder[0]);
  });

  it("login gagal: pesan ramah tanpa detail", async () => {
    aktif();
    signIn.mockResolvedValue({ error: { status: 400, code: "invalid_credentials", message: "Invalid login credentials" } });
    const r = await quickLogin("bayu");
    expect(r.error).toMatch(/Login cepat gagal/);
    expect(r.error).not.toMatch(/invalid|credentials/i);
    expect(redirect).not.toHaveBeenCalled();
  });

  it("switchUser gagal setelah signOut: kembali ke /login", async () => {
    aktif();
    signIn.mockResolvedValue({ error: { status: 400, message: "x" } });
    await expect(switchUser("bayu")).rejects.toThrow("REDIRECT:/login");
  });

  it("pembatas laju: terlalu banyak gagal -> diblokir tanpa memanggil Supabase", async () => {
    aktif();
    for (let i = 0; i < 20; i++) loginIpLimiter.fail("quick:1.2.3.4");
    expect((await quickLogin("bayu")).error).toMatch(/Terlalu banyak/);
    expect(createClient).not.toHaveBeenCalled();
  });
});
