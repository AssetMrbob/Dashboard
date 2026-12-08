import { describe, expect, it } from "vitest";
import { rapikanEmail } from "@/lib/pemohon";

describe("rapikanEmail", () => {
  it("merapikan huruf besar dan spasi", () => expect(rapikanEmail("  Nama.Saya@Contoh.ID ")).toBe("nama.saya@contoh.id"));
  it("menolak yang bukan email", () => {
    for (const v of ["", "a@b", "tanpa-at.com", "x y@z.com", null, 5, "a".repeat(200) + "@x.com"]) expect(rapikanEmail(v)).toBeNull();
  });
});
