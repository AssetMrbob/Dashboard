import { describe, expect, it } from "vitest";
import { pecahTautan, statusKoreksi, waktuSingkat } from "@/lib/comment-format";
const now = Date.parse("2026-12-28T07:24:00Z");
const lalu = (menit: number) => waktuSingkat(new Date(now - menit * 60000).toISOString(), now);
describe("waktu singkat komentar", () => {
  it("menit, jam, hari", () => { expect([lalu(0), lalu(5), lalu(120), lalu(3 * 1440)]).toEqual(["baru saja", "5 mnt", "2 jam", "3 hr"]); });
  it("lebih dari seminggu memakai tanggal WIB, tahun lain diberi tahun", () => { expect(lalu(20 * 1440)).toBe("8 Des"); expect(waktuSingkat("2025-12-01T00:00:00Z", now)).toBe("1 Des 2025"); });
  it("tanggal rusak tidak menampilkan apa-apa", () => { expect(waktuSingkat("x", now)).toBe(""); });
});
describe("tautan di komentar", () => {
  it("memisahkan tautan dan tanda baca", () => { expect(pecahTautan("lihat https://drive.google.com/a?b=1, ya")).toEqual([{ text: "lihat " }, { text: "https://drive.google.com/a?b=1", href: "https://drive.google.com/a?b=1" }, { text: ", ya" }]); });
  it("skema selain http tidak jadi tautan", () => { expect(pecahTautan("javascript:alert(1)").some((p) => p.href)).toBe(false); });
});
it("label status sesuai peran", () => { expect([statusKoreksi("review", true), statusKoreksi("review", false), statusKoreksi("done", true)]).toEqual(["Perlu dicek", "Menunggu dicek", "Sudah ACC"]); });
