import { en } from "@blocknote/core/locales";

type Dict = typeof en;

const t = (title: string, subtext: string, group: string) => ({ title, subtext, group });

/** Kamus Bahasa Indonesia untuk editor (BlockNote belum punya locale "id"). */
export const id: Dict = {
  ...en,
  slash_menu: {
    ...en.slash_menu,
    heading: { ...en.slash_menu.heading, ...t("Judul 1", "Judul besar", "Judul") },
    heading_2: { ...en.slash_menu.heading_2, ...t("Judul 2", "Judul sedang", "Judul") },
    heading_3: { ...en.slash_menu.heading_3, ...t("Judul 3", "Judul kecil", "Judul") },
    heading_4: { ...en.slash_menu.heading_4, ...t("Judul 4", "Subjudul", "Judul") },
    heading_5: { ...en.slash_menu.heading_5, ...t("Judul 5", "Subjudul kecil", "Judul") },
    heading_6: { ...en.slash_menu.heading_6, ...t("Judul 6", "Subjudul terkecil", "Judul") },
    toggle_heading: { ...en.slash_menu.toggle_heading, ...t("Judul lipat 1", "Judul yang bisa dibuka-tutup", "Judul") },
    toggle_heading_2: { ...en.slash_menu.toggle_heading_2, ...t("Judul lipat 2", "Judul yang bisa dibuka-tutup", "Judul") },
    toggle_heading_3: { ...en.slash_menu.toggle_heading_3, ...t("Judul lipat 3", "Judul yang bisa dibuka-tutup", "Judul") },
    quote: { ...en.slash_menu.quote, ...t("Kutipan", "Kutipan atau catatan penting", "Blok dasar") },
    toggle_list: { ...en.slash_menu.toggle_list, ...t("Daftar lipat", "Isi tersembunyi yang bisa dibuka", "Blok dasar") },
    numbered_list: { ...en.slash_menu.numbered_list, ...t("Daftar bernomor", "Langkah berurutan", "Blok dasar") },
    bullet_list: { ...en.slash_menu.bullet_list, ...t("Daftar poin", "Daftar tanpa urutan", "Blok dasar") },
    check_list: { ...en.slash_menu.check_list, ...t("Daftar centang", "Checklist tugas", "Blok dasar") },
    paragraph: { ...en.slash_menu.paragraph, ...t("Teks", "Paragraf biasa", "Blok dasar") },
    code_block: { ...en.slash_menu.code_block, ...t("Kode", "Blok kode", "Blok dasar") },
    page_break: { ...en.slash_menu.page_break, ...t("Pemisah halaman", "Pindah halaman saat dicetak", "Lainnya") },
    table: { ...en.slash_menu.table, ...t("Tabel", "Tabel baris dan kolom", "Lanjutan") },
    image: { ...en.slash_menu.image, ...t("Gambar", "Unggah gambar (maks 2 MB)", "Media") },
    video: { ...en.slash_menu.video, ...t("Video", "Sisipkan video", "Media") },
    audio: { ...en.slash_menu.audio, ...t("Audio", "Sisipkan audio", "Media") },
    file: { ...en.slash_menu.file, ...t("File", "Sisipkan file", "Media") },
    emoji: { ...en.slash_menu.emoji, ...t("Emoji", "Cari dan sisipkan emoji", "Lainnya") },
    divider: { ...en.slash_menu.divider, ...t("Garis pemisah", "Garis untuk memisahkan bagian", "Blok dasar") },
  },
  placeholders: {
    ...en.placeholders,
    default: "Tulis sesuatu, atau ketik '/' untuk perintah",
    heading: "Judul",
    toggleListItem: "Lipat",
    bulletListItem: "Daftar",
    numberedListItem: "Daftar",
    checkListItem: "Tugas",
  },
  suggestion_menu: { ...en.suggestion_menu, no_items_title: "Tidak ada yang cocok" },
  file_panel: {
    ...en.file_panel,
    upload: { ...en.file_panel.upload, title: "Unggah", file_placeholder: { ...en.file_panel.upload.file_placeholder, image: "Unggah gambar", file: "Unggah file" }, upload_error: "Gagal: gambar harus di bawah 2 MB" },
    embed: { ...en.file_panel.embed, title: "Tautan", embed_button: { ...en.file_panel.embed.embed_button, image: "Sisipkan gambar", file: "Sisipkan" }, url_placeholder: "Tempel tautan…" },
  },
  side_menu: { ...en.side_menu, add_block_label: "Tambah blok", drag_handle_label: "Buka menu blok" },
  drag_handle: { ...en.drag_handle, delete_menuitem: "Hapus", colors_menuitem: "Warna" },
  file_blocks: { ...en.file_blocks, add_button_text: { ...en.file_blocks.add_button_text, image: "Tambah gambar", file: "Tambah file" } },
};
