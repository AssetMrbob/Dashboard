import { describe, expect, it } from "vitest";
import { pertumbuhanPerCatatan, totalPertumbuhan, type CatatanFollower } from "@/lib/pertumbuhan-follower";

const r = (recorded_date: string, followers_count: number, net_growth: number | null, catatan = "Meta"): CatatanFollower => ({
  platform: "instagram", recorded_date, followers_count, net_growth, catatan,
});

// Angka asli IG 21-24 Des 2026: 21-22 masuk-keluar sudah dirilis, 23-24 belum (net_growth 0 dari Meta).
const rows = [
  r("2026-12-21", 166300, 125),
  r("2026-12-22", 166446, 109),
  r("2026-12-23", 166547, 0),
  r("2026-12-24", 166558, 0),
];

describe("pertumbuhan follower", () => {
  it("memakai masuk - keluar bila sudah ada, bukan selisih total", () => {
    const x = pertumbuhanPerCatatan(rows, "instagram");
    expect(x[1]).toMatchObject({ net: 109, perkiraan: false }); // selisih total = 146
  });

  it("hari yang belum dirilis Meta memakai selisih total sementara", () => {
    const x = pertumbuhanPerCatatan(rows, "instagram");
    expect(x[2]).toMatchObject({ net: 101, perkiraan: true });
    expect(x[3]).toMatchObject({ net: 11, perkiraan: true });
  });

  it("0 dari input manual tetap 0, catatan pertama tanpa pembanding null", () => {
    const x = pertumbuhanPerCatatan([r("2026-12-01", 100, 0), r("2026-12-02", 100, 0, "Input Leader")], "instagram");
    expect(x[0].net).toBeNull();
    expect(x[1]).toMatchObject({ net: 0, perkiraan: false });
  });

  it("menjumlah rentang dan tidak peduli urutan input", () => {
    expect(totalPertumbuhan([...rows].reverse(), "instagram", "2026-12-22", "2026-12-24")).toBe(109 + 101 + 11);
    expect(totalPertumbuhan(rows, "tiktok", "2026-12-01", "2026-12-31")).toBe(0);
  });
});
