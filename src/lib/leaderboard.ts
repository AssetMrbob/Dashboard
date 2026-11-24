import { skorKpi, type IndikatorSkor } from "@/lib/skor";

export type BarisPeringkat = {
  id: string; nama: string; tim: string; skor: number; valid: number; total: number; peringkat: number;
};

type Masukan = { id: string; nama: string; tim: string; indikator: (IndikatorSkor & { valid: boolean })[] };

/**
 * Peringkat memakai realisasi yang sudah VALID saja (belum valid dihitung kosong = 0),
 * supaya angka yang belum diperiksa tidak menaikkan peringkat.
 * Skor sama → peringkat sama (1,1,3). Orang tanpa indikator tidak ikut.
 */
export function susunPeringkat(orang: Masukan[]): BarisPeringkat[] {
  const baris = orang
    .filter((o) => o.indikator.length > 0)
    .map((o) => ({
      id: o.id, nama: o.nama, tim: o.tim,
      skor: skorKpi(o.indikator.map((i) => ({ ...i, realisasi: i.valid ? i.realisasi : null }))),
      valid: o.indikator.filter((i) => i.valid && i.realisasi !== null).length,
      total: o.indikator.length,
    }))
    .sort((a, b) => b.skor - a.skor || a.nama.localeCompare(b.nama, "id"));
  return baris.map((b, i) => ({ ...b, peringkat: i > 0 && baris[i - 1].skor === b.skor ? 0 : i + 1 }))
    .map((b, i, arr) => ({ ...b, peringkat: b.peringkat || arr[i - 1].peringkat }));
}
