import { describe, expect, it } from "vitest";
import { susunKontenNaik } from "@/lib/konten-naik";

const tren = (post_key: string, selisih: number, per_hari: number) => ({ post_key, tanggal_awal: "2026-12-03", tanggal_akhir: "2026-12-10", views_awal: 1000, views_akhir: 1000 + selisih, selisih_views: selisih, per_hari });
const post = (post_key: string, published_at: string, caption = "Judul\nbaris dua") => ({ post_key, caption, post_url: "https://x/" + post_key, published_at });

describe("susunKontenNaik", () => {
  it("urut per hari, menandai konten lama sebagai bangkit, dan membuang kenaikan kecil", () => {
    const hasil = susunKontenNaik(
      [tren("a", 700, 100), tren("b", 5000, 714.3), tren("c", 40, 5.7), tren("tanpa-post", 9000, 1285)],
      [post("a", "2026-12-01T03:00:00Z"), post("b", "2025-12-05T03:00:00Z"), post("c", "2026-11-01T03:00:00Z")],
      "2026-12-10",
    );
    expect(hasil.map((h) => h.postKey)).toEqual(["b", "a"]);
    expect(hasil[0].bangkit).toBe(true);
    expect(hasil[1].bangkit).toBe(false);
    expect(hasil[0].judul).toBe("Judul");
    expect(hasil[0].hari).toBe(7);
  });
});
