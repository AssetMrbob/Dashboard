import { describe, expect, it } from "vitest";
import { clientIp, createLimiter, LOGIN_WINDOW_MS } from "@/lib/rate-limit";

function setup(max = 5) {
  let t = 1_000_000;
  const lim = createLimiter({ max, windowMs: LOGIN_WINDOW_MS, now: () => t });
  return { lim, tick: (ms: number) => { t += ms; } };
}

describe("createLimiter", () => {
  it("blokir setelah 5 gagal dalam 15 menit", () => {
    const { lim } = setup();
    for (let i = 0; i < 4; i++) lim.fail("email:a@b.co");
    expect(lim.blocked("email:a@b.co")).toBe(false);
    lim.fail("email:a@b.co");
    expect(lim.blocked("email:a@b.co")).toBe(true);
    expect(lim.blocked("email:lain@b.co")).toBe(false);
  });
  it("lepas lagi setelah jendela 15 menit lewat", () => {
    const { lim, tick } = setup();
    for (let i = 0; i < 5; i++) lim.fail("k");
    tick(LOGIN_WINDOW_MS - 1);
    expect(lim.blocked("k")).toBe(true);
    tick(1);
    expect(lim.blocked("k")).toBe(false);
  });
  it("reset menghapus catatan (login berhasil)", () => {
    const { lim } = setup();
    for (let i = 0; i < 5; i++) lim.fail("k");
    lim.reset("k");
    expect(lim.blocked("k")).toBe(false);
  });
  it("jumlah key dibatasi agar memori tidak tumbuh tanpa batas", () => {
    const lim = createLimiter({ max: 5, windowMs: 1000, maxKeys: 10, now: () => 0 });
    for (let i = 0; i < 50; i++) lim.fail(`k${i}`);
    expect(lim.size()).toBeLessThanOrEqual(10);
  });
});

describe("clientIp", () => {
  const h = (o: Record<string, string>) => new Headers(o);
  it("ambil IP pertama dari x-forwarded-for", () => {
    expect(clientIp(h({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" }))).toBe("203.0.113.7");
  });
  it("fallback x-real-ip lalu unknown", () => {
    expect(clientIp(h({ "x-real-ip": "198.51.100.2" }))).toBe("198.51.100.2");
    expect(clientIp(h({}))).toBe("unknown");
  });
});
