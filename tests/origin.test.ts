import { describe, expect, it } from "vitest";
import { originDitolak } from "@/lib/origin";

describe("originDitolak (logout)", () => {
  it("tanpa Origin diizinkan", () => expect(originDitolak(null, "dash.contoh.id")).toBe(false));
  it("Origin sama host diizinkan", () => expect(originDitolak("https://dash.contoh.id", "dash.contoh.id")).toBe(false));
  it("Origin beda host ditolak", () => expect(originDitolak("https://jahat.com", "dash.contoh.id")).toBe(true));
  it("Origin rusak / 'null' ditolak", () => expect(originDitolak("null", "dash.contoh.id")).toBe(true));
});
