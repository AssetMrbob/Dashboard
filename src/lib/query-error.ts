/**
 * Dipakai di halaman server: bila query Supabase gagal, lempar error supaya
 * `error.tsx` tampil, bukan menampilkan daftar kosong yang menyesatkan.
 */
export function cekError(error: { message: string } | null | undefined, konteks: string): void {
  if (error) throw new Error(`Gagal memuat ${konteks}: ${error.message}`);
}
