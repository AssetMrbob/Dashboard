// Pemetaan error Postgres/Supabase/Storage ke pesan ramah Bahasa Indonesia.
// Aman dipakai di server maupun client (tanpa import server-only).

/** Error yang pesannya memang untuk pengguna (Bahasa Indonesia, buatan kita). */
export class PesanError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PesanError";
  }
}

export const PESAN_UMUM = "Terjadi kesalahan. Coba lagi sebentar lagi.";

const PESAN_KODE: Record<string, string> = {
  "23505": "Data yang sama sudah ada. Gunakan nilai lain.",
  "23503": "Data terkait tidak ditemukan atau masih dipakai data lain.",
  "23502": "Ada isian wajib yang kosong.",
  "22P02": "Format data tidak valid.",
  "22001": "Isian terlalu panjang.",
  "23514": "Data tidak memenuhi aturan yang berlaku.",
  "42501": "Anda tidak punya hak akses untuk aksi ini.",
  PGRST116: "Data tidak ditemukan.",
  PGRST301: "Sesi berakhir. Silakan masuk lagi.",
  "401": "Sesi berakhir. Silakan masuk lagi.",
  "403": "Anda tidak punya hak akses untuk aksi ini.",
  "413": "Ukuran file melebihi 2 MB.",
  "415": "Jenis file tidak diizinkan. Hanya gambar JPG, PNG, WebP, atau GIF.",
  "429": "Terlalu banyak permintaan. Coba lagi sebentar lagi.",
};

/** Pesan khusus per nama CHECK constraint (kode 23514) agar pengguna tahu isian mana yang salah. */
const PESAN_CHECK: [RegExp, string][] = [
  [/^Isi link karya HTTP\/HTTPS yang valid sebelum output mencapai 100%\.$/, "Link karya belum diisi atau tidak valid. Isi kolom Link pekerjaan dengan URL lengkap (https://), lalu centang lagi."],
  [/^Link karya sudah digunakan untuk output selesai\./, "Link karya ini sudah tercatat pada output selesai dengan judul yang sama. Bedakan nama kontennya, atau hubungi leader jika ini bukan duplikat."],
  [/^Judul pekerjaan dan jenis output sudah tercatat selesai\./, "Judul tugas dan jenis output sama dengan pekerjaan yang sudah selesai. Ubah judul menjadi judul konten yang spesifik, lalu centang lagi."],
  [/^Jadwal publikasi hanya untuk to-do Video\/Grafis SMO\./, "Jadwal publikasi hanya untuk tugas Video atau Grafis milik SMO tim Sosmed."],
  [/^Pilih konten Instagram\/TikTok dengan tanggal yang sama\./, "Tanggal konten kalender harus sama dengan tanggal tugas. Pilih konten Instagram atau TikTok yang sesuai."],
  [/qc_rounds_file_url/, "Link karya tidak valid. Pakai alamat lengkap berawalan https:// tanpa spasi."],
  [/qc_rounds_note|qc_rounds_keterangan/, "Isian terlalu panjang."],
  [/published_needs_link/, "Isi link postingan dulu sebelum status Published."],
  [/post_url_format/, "Link postingan harus berupa alamat lengkap yang diawali http:// atau https://."],
  [/thumbnail_format/, "Gambar thumbnail tidak valid. Unggah ulang gambarnya."],
  [/avatar_url_format/, "Foto profil tidak valid. Unggah ulang fotonya."],
  [/_len\b|_size\b/, "Isian terlalu panjang."],
  [/progress/, "Progres harus antara 0 dan 100."],
  [/weight/, "Bobot harus antara 0 dan 100."],
];

type ErrLike = { code?: unknown; message?: unknown; statusCode?: unknown; status?: unknown; name?: unknown };

function teks(v: unknown): string {
  return typeof v === "string" ? v : typeof v === "number" ? String(v) : "";
}

/**
 * Ubah error apa pun (PostgrestError, StorageError, Error, string) menjadi
 * pesan ramah. Detail asli dicatat lewat console.error bila `konteks` diisi.
 */
export function pesanError(error: unknown, konteks?: string): string {
  if (konteks) console.error(`[${konteks}]`, error);
  if (!error) return PESAN_UMUM;
  if (error instanceof PesanError) return error.message;
  if (typeof error === "string") return PESAN_UMUM;

  const e = error as ErrLike;
  const code = teks(e.code);
  const message = teks(e.message);

  // Raise dari fungsi database kita (P0001) berbahasa Indonesia: teruskan.
  if (code === "P0001" && message) return message.replace(/^ERROR:\s*/, "");

  if (code === "23514") {
    const hit = PESAN_CHECK.find(([re]) => re.test(message));
    if (hit) return hit[1];
  }

  if (code === "23505" && /qc_rounds_open_idx/.test(message)) {
    return "Karya ini sudah punya putaran yang menunggu dinilai. Muat ulang halaman.";
  }

  if (code && PESAN_KODE[code]) return PESAN_KODE[code];

  const m = message.toLowerCase();
  if (m.includes("row-level security") || m.includes("permission denied")) return PESAN_KODE["42501"];
  if (m.includes("exceeded the maximum allowed size") || m.includes("payload too large")) return PESAN_KODE["413"];
  if (m.includes("mime type") && m.includes("not supported")) return PESAN_KODE["415"];
  if (m.includes("duplicate key")) return PESAN_KODE["23505"];
  if (m.includes("jwt expired") || m.includes("invalid jwt")) return PESAN_KODE["401"];
  if (m.includes("failed to fetch") || m.includes("networkerror") || m.includes("fetch failed")) {
    return "Koneksi gagal. Periksa internet lalu coba lagi.";
  }

  const status = teks(e.statusCode) || teks(e.status);
  if (status && PESAN_KODE[status]) return PESAN_KODE[status];

  return PESAN_UMUM;
}
