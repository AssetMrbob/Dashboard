import { afterEach, describe, expect, it, vi } from "vitest";
import { PESAN_UMUM, PesanError, pesanError } from "@/lib/errors";

afterEach(() => vi.restoreAllMocks());

describe("pesanError", () => {
  it.each([
    ["23505", "Data yang sama sudah ada. Gunakan nilai lain."],
    ["22P02", "Format data tidak valid."],
    ["23514", "Data tidak memenuhi aturan yang berlaku."],
    ["42501", "Anda tidak punya hak akses untuk aksi ini."],
  ])("kode %s dipetakan", (code, pesan) => {
    expect(pesanError({ code, message: "duplicate key value violates unique constraint \"x\"" })).toBe(pesan);
  });

  it("P0001 (raise dari fungsi kita) diteruskan", () => {
    expect(pesanError({ code: "P0001", message: "Hanya Bayu yang bisa mengelola akun" })).toBe("Hanya Bayu yang bisa mengelola akun");
  });

  it("23514 dari CHECK baru (0009/0010) diberi pesan spesifik", () => {
    const cek = (c: string) => ({ code: "23514", message: `new row for relation "content_items" violates check constraint "${c}"` });
    expect(pesanError(cek("content_items_post_url_format"))).toMatch(/http:\/\/ atau https:\/\//);
    expect(pesanError(cek("published_needs_link"))).toBe("Isi link postingan dulu sebelum status Published.");
    expect(pesanError(cek("content_items_thumbnail_format"))).toMatch(/thumbnail/);
    expect(pesanError(cek("todos_title_len"))).toBe("Isian terlalu panjang.");
    expect(pesanError(cek("tidak_dikenal"))).toBe("Data tidak memenuhi aturan yang berlaku.");
  });

  it.each([
    ["Isi link karya HTTP/HTTPS yang valid sebelum output mencapai 100%.", "Link karya belum diisi atau tidak valid"],
    ["Link karya sudah digunakan untuk output selesai. Gunakan link karya yang berbeda.", "Link karya ini sudah tercatat"],
    ["Judul pekerjaan dan jenis output sudah tercatat selesai. Gunakan judul spesifik untuk karya berbeda.", "Judul tugas dan jenis output sama"],
    ["Jadwal publikasi hanya untuk to-do Video/Grafis SMO.", "Jadwal publikasi hanya untuk tugas Video atau Grafis"],
    ["Pilih konten Instagram/TikTok dengan tanggal yang sama.", "Tanggal konten kalender harus sama"],
  ])("menjelaskan penolakan output 23514: %s", (message, expected) => {
    expect(pesanError({ code: "23514", message })).toContain(expected);
  });

  it("raise P0001 constraint bisnis baru (PIC Sosmed, to-do tanggal lampau) diteruskan", () => {
    expect(pesanError({ code: "P0001", message: "PIC Eksekutor harus anggota aktif tim Sosmed" })).toBe("PIC Eksekutor harus anggota aktif tim Sosmed");
    expect(pesanError({ code: "P0001", message: "To-do tidak bisa dibuat untuk tanggal yang sudah lewat" })).toMatch(/sudah lewat/);
  });

  it("PesanError diteruskan apa adanya", () => {
    expect(pesanError(new PesanError("GIF maksimal 2 MB."))).toBe("GIF maksimal 2 MB.");
  });

  it("error Storage dikenali dari pesan/status", () => {
    expect(pesanError({ message: "new row violates row-level security policy" })).toBe("Anda tidak punya hak akses untuk aksi ini.");
    expect(pesanError({ message: "The object exceeded the maximum allowed size", statusCode: "413" })).toBe("Ukuran file melebihi 2 MB.");
    expect(pesanError({ message: "mime type image/svg+xml is not supported" })).toMatch(/Jenis file/);
    expect(pesanError(new TypeError("Failed to fetch"))).toMatch(/Koneksi gagal/);
  });

  it("error tak dikenal / Error biasa / string / null → pesan umum (tidak membocorkan detail)", () => {
    expect(pesanError(new Error("relation \"secret_table\" does not exist"))).toBe(PESAN_UMUM);
    expect(pesanError({ code: "XX000", message: "internal" })).toBe(PESAN_UMUM);
    expect(pesanError("boom")).toBe(PESAN_UMUM);
    expect(pesanError(null)).toBe(PESAN_UMUM);
    expect(pesanError(undefined)).toBe(PESAN_UMUM);
  });

  it("mencatat detail asli dengan console.error bila konteks diisi", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const err = { code: "23505", message: "detail asli" };
    pesanError(err, "uji");
    expect(spy).toHaveBeenCalledWith("[uji]", err);
    spy.mockClear();
    pesanError(err);
    expect(spy).not.toHaveBeenCalled();
  });
});
