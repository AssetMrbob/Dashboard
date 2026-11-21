import { describe, expect, it } from "vitest";
import { loginSchema } from "@/lib/validasi/login";
import { idSchema, memberFromForm, memberSchema, pesanValidasi, setActiveSchema } from "@/lib/validasi/anggota";

const TEAM = "6f1c2a8e-3b4d-4c5e-9f60-718293a4b5c6";
const valid = {
  email: "  Dewi@Contoh.COM ", full_name: " Dewi Lestari ", nickname: "Dewi", job_title: "Leader Sosmed",
  role: "leader", team_id: TEAM, fills_daily: true,
};

describe("loginSchema", () => {
  it("input benar dinormalisasi", () => {
    expect(loginSchema.parse({ email: " A@B.co ", password: "rahasia123" })).toEqual({ email: "a@b.co", password: "rahasia123" });
  });
  it("kosong / null ditolak", () => {
    expect(loginSchema.safeParse({ email: "", password: "x" }).success).toBe(false);
    expect(loginSchema.safeParse({ email: "a@b.co", password: "" }).success).toBe(false);
    expect(loginSchema.safeParse({ email: null, password: null }).success).toBe(false);
  });
  it("format email salah / terlalu panjang ditolak", () => {
    expect(loginSchema.safeParse({ email: "bukan-email", password: "x" }).success).toBe(false);
    expect(loginSchema.safeParse({ email: `${"a".repeat(250)}@b.co`, password: "x" }).success).toBe(false);
    expect(loginSchema.safeParse({ email: "a@b.co", password: "x".repeat(129) }).success).toBe(false);
  });
  it("tipe salah ditolak", () => {
    expect(loginSchema.safeParse({ email: 123, password: ["x"] }).success).toBe(false);
  });
});

describe("memberSchema", () => {
  it("input benar", () => {
    const r = memberSchema.parse(valid);
    expect(r.email).toBe("dewi@contoh.com");
    expect(r.full_name).toBe("Dewi Lestari");
    expect(r.id).toBeUndefined();
    expect(r.password).toBeUndefined();
  });
  it("super admin tanpa tim boleh; selain itu wajib tim", () => {
    expect(memberSchema.safeParse({ ...valid, role: "super_admin", team_id: "" }).success).toBe(true);
    const r = memberSchema.safeParse({ ...valid, team_id: "" });
    expect(r.success).toBe(false);
    if (!r.success) expect(pesanValidasi(r.error)).toBe("Pilih tim.");
  });
  it("kosong ditolak dengan pesan Indonesia", () => {
    const r = memberSchema.safeParse({ ...valid, nickname: "   " });
    expect(r.success).toBe(false);
    if (!r.success) expect(pesanValidasi(r.error)).toBe("Nama panggilan wajib diisi.");
    expect(memberSchema.safeParse({ ...valid, email: "" }).success).toBe(false);
    expect(memberSchema.safeParse({ ...valid, full_name: undefined }).success).toBe(false);
  });
  it("terlalu panjang ditolak", () => {
    expect(memberSchema.safeParse({ ...valid, full_name: "x".repeat(101) }).success).toBe(false);
    expect(memberSchema.safeParse({ ...valid, nickname: "x".repeat(41) }).success).toBe(false);
    expect(memberSchema.safeParse({ ...valid, job_title: "x".repeat(101) }).success).toBe(false);
    expect(memberSchema.safeParse({ ...valid, email: `${"a".repeat(250)}@b.co` }).success).toBe(false);
  });
  it("tipe salah / enum / uuid / boolean salah ditolak", () => {
    expect(memberSchema.safeParse({ ...valid, role: "dewa" }).success).toBe(false);
    expect(memberSchema.safeParse({ ...valid, team_id: "bukan-uuid" }).success).toBe(false);
    expect(memberSchema.safeParse({ ...valid, id: "1; drop table" }).success).toBe(false);
    expect(memberSchema.safeParse({ ...valid, fills_daily: "on" }).success).toBe(false);
    expect(memberSchema.safeParse({ ...valid, email: 42 }).success).toBe(false);
  });
  it("password opsional tapi minimal 8", () => {
    expect(memberSchema.safeParse({ ...valid, password: "" }).success).toBe(true);
    expect(memberSchema.safeParse({ ...valid, password: "pendek" }).success).toBe(false);
    expect(memberSchema.parse({ ...valid, password: "panjang123" }).password).toBe("panjang123");
  });
  it("memberFromForm membaca checkbox & field", () => {
    const f = new FormData();
    for (const [k, v] of Object.entries({ ...valid, fills_daily: "on" })) f.set(k, String(v));
    const raw = memberFromForm(f);
    expect(raw.fills_daily).toBe(true);
    expect(memberSchema.safeParse(raw).success).toBe(true);
    f.delete("fills_daily");
    expect(memberFromForm(f).fills_daily).toBe(false);
  });
});

describe("idSchema & setActiveSchema", () => {
  it("uuid & boolean", () => {
    expect(idSchema.safeParse(TEAM).success).toBe(true);
    expect(idSchema.safeParse("abc").success).toBe(false);
    expect(setActiveSchema.safeParse({ id: TEAM, active: false }).success).toBe(true);
    expect(setActiveSchema.safeParse({ id: TEAM, active: "false" }).success).toBe(false);
  });
});
