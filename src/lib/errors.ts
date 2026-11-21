// Versi sederhana sementara. Saat digabung, versi Mas Joko (Backend) yang dipakai;
// signature harus tetap: pesanError(error: unknown): string.

type Galat = { message?: unknown; code?: unknown };

/** Ubah error apa pun (Supabase, fetch, Error biasa) menjadi pesan ramah berbahasa Indonesia. */
export function pesanError(error: unknown): string {
  if (!error) return "Terjadi kesalahan. Coba lagi.";
  const e = (typeof error === "object" ? error : { message: error }) as Galat;
  const msg = typeof e.message === "string" ? e.message : typeof error === "string" ? error : "";
  const code = typeof e.code === "string" ? e.code : "";

  if (/failed to fetch|networkerror|network request failed|load failed|fetch failed/i.test(msg))
    return "Koneksi terputus. Periksa internet lalu coba lagi.";
  if (code === "23505" || /duplicate key|unique constraint/i.test(msg)) return "Data yang sama sudah ada.";
  if (code === "42501" || /row-level security|permission denied/i.test(msg)) return "Anda tidak punya izin untuk melakukan ini.";
  if (code === "PGRST116") return "Data tidak ditemukan atau sudah dihapus.";
  if (code === "23514" || code === "23502") return "Isian belum memenuhi aturan. Periksa kembali.";
  if (code === "P0001" && msg) return msg; // pesan dari trigger/fungsi database (sudah berbahasa Indonesia)
  return "Terjadi kesalahan. Coba lagi.";
}
