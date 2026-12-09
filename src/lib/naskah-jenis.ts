/** Jenis naskah: Sosmed disimpan sebagai konten (masuk Content Calendar), Iklan sebagai naskah iklan. */
export type NaskahJenis = "instagram" | "tiktok" | "youtube" | "iklan";

/** Jenis awal dari filter kategori di halaman Naskah. Tim selain Sosmed hanya boleh membuat naskah iklan (aturan RLS). */
export function jenisAwal(category: string, canSosmed: boolean): NaskahJenis {
  if (!canSosmed) return "iklan";
  return category === "tiktok" || category === "youtube" || category === "iklan" ? category : "instagram";
}
