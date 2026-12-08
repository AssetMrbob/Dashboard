import { describe, expect, it } from "vitest";
import { mergeCategories } from "@/lib/todo-categories";

describe("kategori to-do per user", () => {
  it("gabung tanpa dobel, abaikan huruf besar & spasi", () => {
    expect(mergeCategories(["Konten", "Desain"], [" konten ", "Rapat Klien"], [null, "", "Desain"])).toEqual(["Konten", "Desain", "Rapat Klien"]);
  });
});
