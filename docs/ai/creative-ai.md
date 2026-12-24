# Creative AI

Asisten pribadi untuk seluruh user internal aktif (SPV, Leader, Staff). Satu mesin AI, ruang kerja terpisah per user.

## Alur satu pertanyaan (`src/lib/creative-ai/engine.ts`)

1. `server.ts` membaca sesi dan profil. `user_id` dari browser ditolak skema.
2. Percakapan dibaca lewat sesi user (RLS). Bukan miliknya = 404.
3. `context.ts` memvalidasi halaman, periode, anggota, dan konten. `planner.ts` memilih maksimal dua sumber data tanpa panggilan AI.
4. `creative_ai_reserve` (database, satu kunci) mengecek kuota, anggaran, saklar, dan satu generation per user. Gagal mencatat = tidak ada generation.
5. `data.ts` mengambil data dengan sesi user melalui `readonly-db.ts` (semua tulisan diblokir).
6. Model menjawab secara streaming; bila perlu satu putaran tambahan lewat alat `ambil_data`.
7. Jawaban disimpan, memory diperiksa, thread panjang diringkas dengan model ringan.
8. `creative_ai_finish` mengganti reservasi dengan token aktual. Biaya dihitung database.

Judul, saran lanjutan, dan memory ikut dalam jawaban sebagai penanda `[[...]]` (`markers.ts`), jadi tidak ada panggilan API tambahan. Grafik dan kartu dibuat server dari data asli; model hanya menunjuk id visual.

## Batas data

| Sumber | SPV | Leader | Staff |
|---|---|---|---|
| KPI, to-do, laporan, project, ringkasan | semua anggota | tim sendiri | diri sendiri |
| `tim`, `kpi_tim` | kedua tim | tim sendiri | tidak |
| Sosmed, konten, kalender | ya | tim Sosmed | tim Sosmed |
| Iklan (leads, CTR, hook), YouTube | ya | tim Marketing | tim Marketing |

Spend, CPL, CPM, dan omzet tidak pernah dikirim ke model. Kurva retention asli tersedia untuk YouTube (per posisi video) dan TikTok Ads (kuartil), dibaca langsung dari API. Konten organik Instagram/TikTok hanya punya hook 3 detik (Instagram) dan rata-rata durasi tonton.

## Isolasi

- `ai_conversations`, `ai_messages`, `ai_conversation_summaries`, `ai_user_memories`, `ai_user_settings`: RLS pemilik saja, tanpa pengecualian SPV/Leader. FK gabungan `(conversation_id, user_id)` mencegah pesan menempel pada percakapan user lain.
- Pesan dan ledger hanya ditulis `service_role`. Trigger `ai_usage_events_creative_guard` menutup RPC `ai_finish` untuk baris Creative AI.
- Setiap jawaban menyimpan `access_scope` (role + tim). Bila role/tim berubah, jawaban dan ringkasan di luar akses baru disembunyikan RLS.
- Admin yang memegang akses langsung ke database Supabase secara teknis tetap bisa membaca tabel.

## Memory

Disimpan hanya bila isinya cocok dengan kalimat user pada giliran itu; rahasia, hal sensitif, dan angka performa ditolak (`memory.ts`). Menghapus memory menyimpan hash-nya agar tidak tersimpan otomatis lagi dan membuang ringkasan percakapan asal. Menghapus percakapan menyisakan memory kecuali user mencentang pilihan hapus. Arsip tidak menjadi sumber memory baru.

Temporary Chat: tidak ada baris percakapan, pesan, ringkasan, atau memory; konteks hanya di memori tab. Jumlah pemakaian tetap dicatat. Request memakai `store:false`, tetapi OpenAI dapat menyimpan log penyalahgunaan sesuai kebijakannya; zero retention belum diverifikasi.

## Kuota dan anggaran

Jatah dihitung per token, sama untuk semua role: 10.000 token per hari (nilai uji awal), reset 00.00 WIB. Jumlah chat tidak dibatasi; hanya ada penahan spam 60 pertanyaan per jam. User melihat lingkaran persen sisa dan kurva 7 hari; angka token hanya untuk SPV. Pertanyaan terakhir boleh selesai walau sisa tipis, jadi pemakaian bisa melewati jatah paling banyak sekitar 4.000 token. Anggaran US$5 per bulan, reset tanggal 1; satu generation bersamaan. Semua diubah di `/preview-dashboard/creative-ai-management` (SPV). Anggaran kosong berarti berhenti, bukan tanpa batas. Peringatan 70/90/100% dikirim ke notifikasi SPV.

Batas aplikasi bukan batas tagihan OpenAI. Bila server mati di tengah jawaban, reservasi penuh tetap dihitung. Token stream yang dihentikan diperkirakan karena OpenAI tidak mengirim pemakaian akhir.

## Environment (tidak ada yang baru)

`OPENAI_INTERNAL_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Opsional `AI_FEATURES_ENABLED=0`. `SUPABASE_SERVICE_ROLE_KEY` saat ini hanya ada di Production, jadi di Preview Vercel tombol kirim nonaktif.

## Menambah halaman atau sumber data

Halaman: satu entri di `pages.ts`. Sumber: tambah nama di `types.ts`, izin di `allowedSources`, handler di `data.ts`, kata kunci di `planner.ts`.

## Item yang sedang dibuka (24 Des 2026)

Bila user membuka satu item, `context.ts` mengisi `ctx.item` (dicek lewat RLS): naskah konten `/scripts-v3/<id>`, naskah iklan `/scripts-v3/ads/<id>`, peek kalender `?peek=<id>`, dan kartu QC `/qc-v3?item=<id>` (video/desain/naskah). Sumber `item` (`item.ts`) mengirim isi naskah (maks ~4.200 karakter), koreksi di naskah (belum direvisi dulu), dan riwayat QC (keputusan, kategori, keterangan, anotasi + detik video). Di halaman item, `planner.ts` selalu mengambil `item` dulu; kalender hanya bila user menyebut "jadwal/kalender", data performa hanya bila menyebut views/reach/engagement dsb. AI tidak menonton video atau melihat desain: penilaian dari catatan QC saja.

## Pengujian

- `npm test` (unit), `npm run test:rls` (RLS, kuota, reset WIB, transaksi serentak).
- `POSTGREST_BIN=/path/postgrest bash scripts/creative-ai-local/run.sh` (API ujung ke ujung dengan OpenAI tiruan; `CAI_UI=1` untuk browser).

## Rilis

1. Terapkan `supabase/migrations/20261215082523_creative_ai.sql` (additive). Sudah diterapkan ke production 15 Des 2026 dan isinya dicocokkan dengan file ini; jangan diulang.
2. Merge dan deploy. Bila urutannya terbalik, tombol Creative AI tidak tampil dan halaman lain tetap normal.
3. Uji satu chat nyata per role. Rollback cepat: matikan "Creative AI aktif" di halaman management.
