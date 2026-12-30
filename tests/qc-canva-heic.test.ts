import { describe, expect, it } from "vitest";
import { canvaSlideUrl, driveEmbedUrl, isCanvaEmbed, slideBerevisi } from "@/lib/qc";
import { isHeicFile, siapkanFoto } from "@/lib/heic";

describe("slide Canva", () => {
  it("sematan menunjuk slide lewat #nomor", () => {
    const e = driveEmbedUrl("https://www.canva.com/design/A/B/view?utm_source=x");
    expect(isCanvaEmbed(e)).toBe(true);
    expect(canvaSlideUrl(e!, 3)).toBe("https://www.canva.com/design/A/B/view?embed#3");
    expect(isCanvaEmbed("https://drive.google.com/file/d/x/preview")).toBe(false);
  });
  it("daftar slide yang direvisi tanpa dobel dan urut", () => {
    expect(slideBerevisi([{ page: 5 }, { page: 1 }, {}, { page: 5 }])).toEqual([1, 5]);
  });
});

describe("foto HEIC", () => {
  it("dikenali dari tipe atau akhiran nama saat tipe kosong", () => {
    expect(isHeicFile({ type: "image/heic", name: "a" })).toBe(true);
    expect(isHeicFile({ type: "", name: "IMG_1.HEIC" })).toBe(true);
    expect(isHeicFile({ type: "image/jpeg", name: "IMG_1.heic" })).toBe(false);
  });
  it("foto lain tidak disentuh", async () => {
    const f = new File(["x"], "a.png", { type: "image/png" });
    expect((await siapkanFoto([f]))[0]).toBe(f);
  });
});
