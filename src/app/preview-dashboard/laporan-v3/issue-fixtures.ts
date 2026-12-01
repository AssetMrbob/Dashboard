/** Contoh terisolasi untuk desain Team Issue Report. Belum ada tabel atau mutasi issue. */
export type TeamIssue = {
  id: string;
  teamSlug: "sosmed" | "marketing";
  category: "Internal" | "Eksternal" | "Platform" | "Resource" | "Lainnya";
  priority: "Rendah" | "Sedang" | "Tinggi";
  title: string;
  description: string;
  impact: string;
  solution: string;
  help: string;
  pic: string;
  response: string;
  status: "Open" | "On Progress" | "On Hold" | "Solved";
  history: { at: string; status: TeamIssue["status"]; note: string }[];
};

export const ISSUE_FIXTURES: TeamIssue[] = [
  {
    id: "issue-sosmed-platform", teamSlug: "sosmed", category: "Platform", priority: "Tinggi",
    title: "Jadwal publikasi kanal tertunda", description: "Antrean publikasi tidak bergerak pada satu kanal.",
    impact: "Konten yang disetujui belum tayang sesuai jadwal.", solution: "Periksa antrean dan siapkan publikasi manual setelah verifikasi.",
    help: "Butuh konfirmasi akses kanal dari admin.", pic: "Leader Sosmed", response: "Akses sedang diperiksa bersama admin.",
    status: "On Progress", history: [
      { at: "2026-11-27 10:15 WIB", status: "Open", note: "Masalah dicatat." },
      { at: "2026-11-28 09:30 WIB", status: "On Progress", note: "Pemeriksaan antrean dimulai." },
    ],
  },
  {
    id: "issue-marketing-resource", teamSlug: "marketing", category: "Resource", priority: "Sedang",
    title: "Materi kampanye menunggu aset", description: "Satu aset desain belum tersedia untuk revisi akhir.",
    impact: "Rilis materi dapat mundur satu hari kerja.", solution: "Gunakan aset alternatif yang sudah disetujui bila tersedia.",
    help: "Perlu keputusan prioritas aset dari SPV.", pic: "Leader Marketing", response: "Menunggu keputusan prioritas.",
    status: "On Hold", history: [
      { at: "2026-11-26 14:20 WIB", status: "Open", note: "Kebutuhan aset dicatat." },
      { at: "2026-11-27 11:00 WIB", status: "On Hold", note: "Menunggu keputusan SPV." },
    ],
  },
  {
    id: "issue-sosmed-internal", teamSlug: "sosmed", category: "Internal", priority: "Rendah",
    title: "Penyelarasan format brief", description: "Format brief antar anggota sempat berbeda.",
    impact: "Waktu review bertambah.", solution: "Template brief bersama telah digunakan.",
    help: "Tidak perlu bantuan tambahan.", pic: "Leader Sosmed", response: "Format sudah disepakati tim.",
    status: "Solved", history: [
      { at: "2026-11-24 13:00 WIB", status: "Open", note: "Perbedaan format dicatat." },
      { at: "2026-11-26 16:10 WIB", status: "Solved", note: "Template bersama diterapkan." },
    ],
  },
  {
    id: "issue-marketing-external", teamSlug: "marketing", category: "Eksternal", priority: "Sedang",
    title: "Umpan balik mitra belum diterima", description: "Mitra belum mengirim persetujuan naskah.",
    impact: "Jadwal penyerahan materi berpotensi bergeser.", solution: "Tindak lanjuti kontak mitra dan siapkan versi cadangan.",
    help: "Butuh eskalasi bila belum ada balasan.", pic: "Leader Marketing", response: "Pengingat telah dikirim.",
    status: "Open", history: [{ at: "2026-11-29 09:00 WIB", status: "Open", note: "Menunggu umpan balik mitra." }],
  },
  {
    id: "issue-sosmed-other", teamSlug: "sosmed", category: "Lainnya", priority: "Rendah",
    title: "Penyesuaian alur persetujuan", description: "Urutan pemeriksaan perlu diperjelas.",
    impact: "Potensi tanya ulang saat review.", solution: "Dokumentasikan urutan persetujuan pada panduan tim.",
    help: "Butuh tinjauan Leader.", pic: "Leader Sosmed", response: "Panduan sedang diperbarui.",
    status: "On Progress", history: [{ at: "2026-11-28 15:00 WIB", status: "On Progress", note: "Panduan mulai diperbarui." }],
  },
];
