import { diffDays } from "@/lib/date";

/**
 * Mesin skor KPI (BLUEPRINT bagian 4). Fungsi murni, tanpa database.
 *   Skor (Max)  = Realisasi / Target × 100        (tidak dibatasi 100)
 *   Skor Akhir  = Skor × Bobot / 100
 *   Skor KPI    = Σ Skor Akhir
 * Indikator Min (makin kecil makin baik, mis. jumlah revisi), target adalah batas atas:
 *   - target 0: realisasi 0 → 100, selain itu 0.
 *   - target > 0: realisasi ≤ target → 100; di atas target skor turun = Target / Realisasi × 100
 *     (target 5: 5 revisi = 100, 10 revisi = 50, 20 revisi = 25). Keputusan Owner 7 Des 2026.
 * Realisasi kosong (null) → kontribusi 0, bobot tetap (mis. akurasi revisi yang dikosongkan).
 */
export type IndikatorSkor = { weight: number; target: number; direction: "max" | "min"; realisasi: number | null };

/** Skor satu indikator, atau null bila realisasi kosong. */
export function skorIndikator(i: IndikatorSkor): number | null {
  if (i.realisasi === null || Number.isNaN(i.realisasi)) return null;
  if (i.direction === "min" && i.target === 0) return i.realisasi === 0 ? 100 : 0;
  if (!(i.target > 0)) return 0; // target kosong atau negatif: tidak bisa dibagi
  if (i.direction === "min") return i.realisasi <= i.target ? 100 : (i.target / i.realisasi) * 100;
  return (i.realisasi / i.target) * 100;
}

export const skorAkhir = (i: IndikatorSkor) => ((skorIndikator(i) ?? 0) * i.weight) / 100;

/** Skor KPI total, dibulatkan 1 desimal seperti di sheet. */
export function skorKpi(rows: IndikatorSkor[]) {
  const total = rows.reduce((s, r) => s + skorAkhir(r), 0);
  return Math.round(total * 10) / 10;
}

/** Grade hanya untuk rapor PDF: A ≥ 93, B 82–92, C 70–81, di bawah itu tanpa grade. */
export function grade(skor: number): "A" | "B" | "C" | null {
  return skor >= 93 ? "A" : skor >= 82 ? "B" : skor >= 70 ? "C" : null;
}

/**
 * Ketepatan waktu satu project: Intime = 1 (selesai ≥ 2 hari sebelum deadline),
 * Ontime = 0,5 (H-1), Overtime = 0 (hari deadline atau lewat). Contoh Reni: H-2 = 1, H-1 = 0,5, H-0 = 0.
 * Tanggal dalam YYYY-MM-DD (WIB).
 */
export function ketepatanWaktu(deadline: string, selesai: string): 1 | 0.5 | 0 {
  const sisa = diffDays(selesai, deadline); // deadline − selesai
  return sisa >= 2 ? 1 : sisa === 1 ? 0.5 : 0;
}
