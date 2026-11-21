import { describe, expect, it, vi } from "vitest";
import { createStorageResolver, isStorageRef, parseStorageRef, SIGNED_URL_TTL_SEC, toStorageRef } from "@/lib/storage-url";

function mockClient(impl?: (path: string, ttl: number) => { data: { signedUrl: string } | null; error: unknown }) {
  const createSignedUrl = vi.fn(async (path: string, ttl: number) => (impl ? impl(path, ttl) : { data: { signedUrl: `https://x.supabase.co/sign/${path}?t=${createSignedUrl.mock.calls.length}` }, error: null }));
  const from = vi.fn(() => ({ createSignedUrl }));
  return { client: { storage: { from } }, from, createSignedUrl };
}

describe("referensi storage://", () => {
  it("toStorageRef / parseStorageRef bolak-balik", () => {
    const ref = toStorageRef("konten", "uid-1/abc.webp");
    expect(ref).toBe("storage://konten/uid-1/abc.webp");
    expect(isStorageRef(ref)).toBe(true);
    expect(parseStorageRef(ref)).toEqual({ bucket: "konten", path: "uid-1/abc.webp" });
  });
  it("referensi rusak ditolak", () => {
    expect(parseStorageRef("storage://konten")).toBeNull();
    expect(parseStorageRef("storage://konten/")).toBeNull();
    expect(parseStorageRef("storage:///a.png")).toBeNull();
    expect(parseStorageRef("storage://konten/../uploads/a.png")).toBeNull();
    expect(parseStorageRef("https://a/b")).toBeNull();
  });
});

describe("resolveStorageUrl (createStorageResolver)", () => {
  it("URL http lama diteruskan apa adanya tanpa memanggil Supabase", async () => {
    const m = mockClient();
    const { resolve } = createStorageResolver({ getClient: () => m.client });
    const lama = "https://x.supabase.co/storage/v1/object/public/uploads/u/a.webp";
    expect(await resolve(lama)).toBe(lama);
    expect(await resolve("data:image/png;base64,AAA")).toBe("data:image/png;base64,AAA");
    expect(await resolve("")).toBe("");
    expect(await resolve(null)).toBe("");
    expect(await resolve("javascript:alert(1)")).toBe("");
    expect(m.from).not.toHaveBeenCalled();
  });

  it("storage://konten/... → signed URL 1 jam, di-cache", async () => {
    const m = mockClient();
    let t = 0;
    const { resolve } = createStorageResolver({ getClient: () => m.client, now: () => t });
    const ref = "storage://konten/uid-1/abc.webp";
    const a = await resolve(ref);
    expect(a).toContain("/sign/uid-1/abc.webp");
    expect(m.from).toHaveBeenCalledWith("konten");
    expect(m.createSignedUrl).toHaveBeenCalledWith("uid-1/abc.webp", SIGNED_URL_TTL_SEC);
    t += 30 * 60 * 1000;
    expect(await resolve(ref)).toBe(a);
    expect(m.createSignedUrl).toHaveBeenCalledTimes(1);
  });

  it("cache diperbarui menjelang kedaluwarsa", async () => {
    const m = mockClient();
    let t = 0;
    const { resolve } = createStorageResolver({ getClient: () => m.client, now: () => t });
    const ref = "storage://konten/u/a.png";
    await resolve(ref);
    t += 56 * 60 * 1000; // lewat batas aman (1 jam - 5 menit)
    await resolve(ref);
    expect(m.createSignedUrl).toHaveBeenCalledTimes(2);
  });

  it("permintaan bersamaan digabung jadi satu panggilan", async () => {
    const m = mockClient();
    const { resolve } = createStorageResolver({ getClient: () => m.client });
    const ref = "storage://konten/u/b.png";
    const [x, y] = await Promise.all([resolve(ref), resolve(ref)]);
    expect(x).toBe(y);
    expect(m.createSignedUrl).toHaveBeenCalledTimes(1);
  });

  it("error Supabase → lempar pesan Indonesia, tidak di-cache", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const m = mockClient(() => ({ data: null, error: { message: "Object not found" } }));
    const { resolve } = createStorageResolver({ getClient: () => m.client });
    await expect(resolve("storage://konten/u/c.png")).rejects.toThrow("Gambar tidak bisa dimuat.");
    await expect(resolve("storage://konten/u/c.png")).rejects.toThrow();
    expect(m.createSignedUrl).toHaveBeenCalledTimes(2);
    await expect(resolve("storage://konten")).rejects.toThrow("Referensi gambar tidak valid.");
  });
});
