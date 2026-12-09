import type { Profile } from "@/lib/types";

/** Jenis naskah. Instagram & TikTok = konten Sosmed (Content Calendar). Iklan & YouTube = naskah iklan (ad_scripts);
 *  YouTube ditangani tim Marketing, jadi disimpan sebagai naskah milik tim Marketing dengan platform YouTube. */
export type NaskahJenis = "instagram" | "tiktok" | "youtube" | "iklan";

/** Jenis awal dari filter kategori di halaman Naskah. Tim selain Sosmed hanya boleh membuat naskah iklan (aturan RLS). */
export function jenisAwal(category: string, canSosmed: boolean): NaskahJenis {
  if (category === "youtube") return "youtube";
  if (!canSosmed) return "iklan";
  return category === "tiktok" || category === "iklan" ? category : "instagram";
}

/** Siapa boleh membuat jenis ini (sesuai RLS: konten Sosmed hanya Sosmed; naskah iklan hanya untuk tim sendiri). */
export function bolehBuatNaskah(jenis: NaskahJenis, role: Profile["role"], teamSlug: string | undefined): boolean {
  if (role === "super_admin") return true;
  if (jenis === "youtube") return teamSlug === "marketing";
  if (jenis === "iklan") return teamSlug === "marketing" || teamSlug === "sosmed";
  return teamSlug === "sosmed";
}
