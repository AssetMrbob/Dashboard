import { describe, expect, it } from "vitest";
import { parseJam } from "@/lib/todo-jam";

describe("parseJam (kolom Jam diketik ala Notion)", () => {
  it("menerima format umum", () => {
    expect(parseJam("10")).toBe("10:00");
    expect(parseJam("10.00")).toBe("10:00");
    expect(parseJam("9:30")).toBe("09:30");
    expect(parseJam("1330")).toBe("13:30");
    expect(parseJam("930")).toBe("09:30");
    expect(parseJam("9.5")).toBe("09:50");
  });
  it("kosong = hapus jam, salah = ditolak", () => {
    expect(parseJam("  ")).toBeNull();
    expect(parseJam("25.00")).toBeUndefined();
    expect(parseJam("10.75")).toBeUndefined();
    expect(parseJam("jam sepuluh")).toBeUndefined();
  });
});
