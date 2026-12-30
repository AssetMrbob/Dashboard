# Handover operasional terkini

## Shift+Enter baris baru di catatan QC — 30 Desember 2026 (Claude, Pak Jatmiko)

- Permintaan owner 30 Des (dipilih Shift+Enter, bukan Cmd+Enter). Branch `claude/enter-baris-baru`, basis main `ed2df5a`. Tanpa migration.
- Kolom catatan di atas desain/video kini `NoteField` (textarea): Enter mengirim, Shift+Enter pindah baris, sama dengan kolom komentar di panel. Di layar sentuh Enter pindah baris dan kirim lewat tombol panah. "Catatan tambahan" di Kirim revisi juga bisa beberapa baris.
- Uji: typecheck, vitest, eslint 0 error, Chrome dengan halaman uji sementara (sudah dihapus).

## Revisi susulan QC, slide Canva, foto HEIC — 30 Desember 2026 (Claude, Pak Jatmiko)

- Permintaan owner di chat 29 Des, ACC rilis ke main 30 Des. Branch `claude/qc-susulan`, basis main `e762617`.
- Migration `20261229102000_qc_revisi_susulan.sql`: RPC `qc_add_annotations(p_round, p_annotations)`. Hanya penilai yang meminta revisi itu, selama status `revisi` dan putarannya masih yang terakhir. Keputusan, jenis, hitungan revisi, dan skor tidak berubah. Pembuat mendapat satu notifikasi `qc_revisi` "Revisi tambahan". DITERAPKAN di production 30 Des; jangan diulang.
- `qc-v3/preview.tsx`: `onDone(pesan, "tetap" | "lanjut" | "tutup")`. Edit/hapus komentar dan Kirim revisi tidak menutup QC; ACC, teruskan, selesai, dan kirim ulang tetap kembali ke daftar. Kunci halaman tidak lagi memuat `?item=`, karena itu mereset halaman saat data dimuat ulang (QC dari notifikasi tertutup sendiri).
- Caption panel hanya tampil bila ada catatan yang ditulis orang (`catatanAsli`); berlaku juga di panel QC naskah.
- Canva: sematan mengikuti `#nomor`, jadi slide dipindah oleh `DriveAnnotator` dan nomor slide disimpan di `annotation.page` (tanpa `assetId`). Kontrol bawaan Canva ditutup lapisan transparan. Jumlah slide tidak bisa dibaca; nomor di luar jumlah slide kembali ke slide 1. Rasio desain dari oEmbed lewat `/api/link-preview?rasio=1`. Titik lama tanpa `page` tampil di semua slide.
- HEIC: `src/lib/heic.ts` mengubah ke JPG di browser (`heic-to/csp`, dimuat hanya saat perlu). CSP `worker-src 'self' blob:` ditambahkan untuk itu.
- Uji: test-rls, typecheck, vitest 867, eslint 0 error, next build, alur Chrome dengan server tiruan (terang, gelap, 390px). `#nomor` diuji pada desain Canva asli. Belum diuji: akun login asli, Safari/iPhone.

## Video QC lokal, pintasan keyboard, blok teks, Creative AI per naskah — 29 Desember 2026 (Claude, Pak Jatmiko)

- Permintaan owner di chat 29 Des, langsung ke main. Branch `fix/qc-shortcut-video`, basis main `c21dcdb`. Tanpa migration.
- `public/creative-sw.js` kini punya fetch handler, hanya untuk `/qc-video-local/*` (info, play, chunk). Halaman dan data dashboard tetap network-only. Potongan 1 MB disimpan di Cache `qc-video-v1`; batas 600 MB per video, 1 GB total, 7 hari. `/info` selalu memanggil `/api/qc/video-url`, jadi izin tetap dicek server. Bila worker gagal atau tidak ada, pemutar kembali langsung ke R2, lalu Drive seperti sebelumnya.
- `src/lib/qc-local-video.ts` mengunduh 4 potongan bersamaan karena satu koneksi R2 terukur hanya sekitar 3,5 Mbps (tiga koneksi sekitar 18 Mbps). HP dan mode hemat data hanya mengambil 16 MB ke depan.
- Pintasan keyboard di `DriveAnnotator` tidak aktif saat mengetik, saat pop-up lain terbuka, atau untuk pratinjau Drive (iframe). Data dan logika anotasi tidak diubah.
- `BlockEditor`: atribut `data-selecting-text` selama mouse memblok teks (aturan di `globals.css`), mencegah Chrome melompat ke awal dokumen.
- Creative AI: `openItemKey` + localStorage `creative-ai-item-chats` memetakan naskah/QC ke percakapan terakhirnya di browser itu.
- Uji: typecheck, vitest, eslint 0 error, next build, alur Chrome dengan server tiruan (video 60 MB, kecepatan dibatasi) dan editor asli. Creative AI baru diuji lewat unit test. Belum diuji: Safari/iPhone.

## Panel komentar ala IG/TikTok, riwayat pop-up, notifikasi revisi sekali — 29 Desember 2026 (Claude, Pak Jatmiko)

- Permintaan owner (mockup nomor 9–11 di-ACC 29 Des, ditambah 4 perbaikan di chat). Branch `claude/panel-ala-ig`, basis main `eb0c444`; owner minta sampai main.
- Panel kanan naskah, QC video, dan QC desain dibagi tiga: caption (keputusan/kiriman putaran), komentar tanpa kotak dan garis, lalu satu garis pembatas dengan kolom komentar + tombol keputusan. `CommentThread` kini satu komponen untuk ketiganya. Kolom di bawah dipakai untuk komentar, balasan, dan catatan (`ScriptCommentsContext.composer`, `QcComposer`).
- Klik di mana saja pada komentar menuju bagian yang direvisi. Bila bloknya sudah dihapus, menuju posisi terdekat dengan keterangan.
- Edit, Hapus (dengan konfirmasi), dan Riwayat revisi ada di menu "···". Riwayat menjadi pop-up sebelum/sesudah dengan kata yang berubah diwarnai; teks yang dicoret penulis dianggap tidak dipakai (`src/lib/text-diff.ts`). Riwayat putaran QC juga pop-up.
- Form unggah hasil revisi dilipat di balik satu tombol untuk pembuat; untuk SPV ada di menu "···" panel.
- Error "Naskah berubah setelah diajukan": pengaman database tetap. Aplikasi kini membuka pop-up isi terbaru, lalu bila disetujui melepas tanda diajukan dan meng-ACC versi sekarang.
- Migration `20261229030500_notif_revisi_naskah_sekali.sql`: tidak ada notifikasi per komentar selama QC naskah berstatus revisi (cukup satu saat diajukan ulang); tanpa pengajuan ulang, maksimal satu yang belum dibaca per 30 menit. Status penerapan production: lihat daftar migration Supabase.
- Logika anotasi, rumus skor, dan `qc_review` TIDAK diubah.
- Uji: test-rls, typecheck, vitest 852, eslint 0 error, alur browser dengan server tiruan (terang, gelap, 390px). Belum diuji: akun login asli, kanvas QC desain di browser.

## Naskah satu panel kanan + komentar ringkas — 29 Desember 2026 (Claude, Pak Jatmiko)

- Permintaan owner (mockup nomor 8 di-ACC 29 Des). Branch `claude/naskah-satu-panel`, basis main `dca5e8c`; owner minta sampai main. Tanpa migration.
- Halaman naskah yang punya QC: komentar, catatan (dulu bagian "Diskusi" di atas naskah), dan keputusan QC menyatu di panel kanan lewat `ScriptCommentsContext`. Komentar urut letak di naskah dan menampilkan potongan kalimatnya; klik menuju dan menyorot kalimat itu. Naskah tanpa QC, tampilan peek, dan embed tetap seperti sebelumnya.
- `ScriptCommentsContext` sengaja terpisah dari `ScriptReviewContext`: nilai yang terakhir dikirim ke server action, jadi jangan diisi elemen React.
- Komentar naskah, QC video, dan QC desain memakai ukuran ringkas yang sama. Tombol Creative AI pindah ke kiri panel QC. Pesan file desain yang sudah dihapus diperjelas (hanya teks; logika anotasi tidak diubah).
- Uji: typecheck, vitest, eslint 0 error, alur browser dengan server tiruan (1600, 1440, 390px). Belum diuji dengan akun login asli.

## Komentar QC video & desain ala naskah — 29 Desember 2026 (Claude, Pak Jatmiko)

- Permintaan owner (mockup nomor 4–7 di-ACC 29 Des): panel QC video/desain dibuat simpel. Branch `claude/qc-komentar-simpel`, basis main `f7e0bb9`; owner minta sampai main.
- **Logika anotasi TIDAK diubah** (perintah owner): `drive-annotator.tsx`, `design-review.tsx`, `qc-annotation-visibility.ts`, `qc.ts`, `qc-actions.ts`, `actions.ts`, `qc-v3/preview.tsx`, kolom `qc_rounds.annotations`, dan fungsi `qc_review` tidak disentuh.
- Panel `qc-v3/revision-panel.tsx`: daftar komentar semua putaran di lapis itu (`src/lib/qc-thread.ts`, murni tampilan), balas, foto, catatan umum, ACC per komentar, lalu ACC karya / Kirim revisi → Minor/Major (wajib), kategori dan catatan (opsional). "Tolak Karya" dihapus dari tampilan (owner); karya lama yang ditolak tetap bisa dikirim ulang. Kaki panel yang sama dipakai panel QC naskah.
- Migration `20261229021500_qc_komentar.sql`: tabel `qc_comments` dan `qc_comment_acc` + RLS, `qc_can_review`, notifikasi `qc_comment`, foto terbaca lewat `storage_konten_referenced`. Diterapkan ke production 29 Des; jangan diulang. Tanpa tabel ini panel tetap jalan; balas/foto/ACC komentar/catatan disembunyikan.
- Halaman naskah: garis pemisah panel komentar dan antar komentar diperjelas sesuai mockup.
- Uji: test-rls (anotasi, keputusan, hitungan revisi terbukti tidak berubah), typecheck, vitest 848, eslint 0 error, alur browser dengan server tiruan (terang, gelap, 390px). Belum diuji dengan akun login asli.

## Komentar naskah ala YouTube/IG + foto — 28 Desember 2026 (Claude, Pak Jatmiko)

- Permintaan owner (mockup di-ACC 28 Des): komentar koreksi naskah dibuat simpel, tombol "Minta revisi" dihapus (cukup ACC), dan bisa kirim foto. Branch `claude/komentar-simpel-foto`, basis main `e892b8a`; owner minta langsung ke main.
- Tampilan: `src/components/spv3/comment-thread.tsx` (foto profil, nama, waktu singkat, isi, Balas, Lihat perubahan, balasan). Tidak ada lagi lipatan "1 koreksi" dan tombol "Buka semua koreksi". Pemberi komentar/SPV: **ACC** dan "Batalkan ACC". Penulis: **Sudah saya revisi** (dulu "ACC revisi").
- Pengganti "Minta perbaikan lagi": bila pemberi komentar membalas koreksi berstatus "Perlu dicek", status otomatis kembali "Belum direvisi" supaya penulis bisa mengajukan ulang.
- Foto: maks 4 per komentar/balasan/diskusi, pilih file atau tempel; dikompres dan disimpan di bucket privat `konten`. Link http(s) di komentar bisa diklik. File selain gambar belum didukung (batas bucket).
- Migration `20261228074500_komentar_naskah_foto.sql`: kolom `images`, teks boleh kosong bila ada foto, trigger menolak file bukan milik penulis komentar, foto terbaca oleh yang boleh membaca komentarnya. Diterapkan ke production 29 Des atas ACC owner; jangan diulang. Rollback di `supabase/rollback/`.
- Uji: `scripts/test-rls.sh` lulus (termasuk uji foto), typecheck, vitest, eslint 0 error, alur browser dengan server tiruan (terang, gelap, 390px). Belum diuji dengan akun login asli. Hitungan revisi KPI tidak berubah.

## To-do otomatis saat jadwal isi KPI — 24 Desember 2026 (Claude, Pak Jatmiko)

- Permintaan owner: to-do otomatis di hari isi KPI untuk semua tim; KPI tutor 2 mingguan untuk Cindy & Dewi (tutor sosmed) dan Ilham & Reni (tutor marketing). Branch `claude/todo-otomatis-kpi-cloud`, basis main `846e6cc`. Tanpa perubahan kode aplikasi.
- `send_kpi_reminders()` (cron Senin 08.00 WIB, jadwal tetap): selain notifikasi, membuat to-do deadline hari itu, kategori `Pengingat KPI`; KPI umum memakai link `/target-kpi` (URL penuh, constraint `todos_work_url_http`). Notifikasi tutor kini hanya ke 4 orang itu dengan judul per tim. `send_leader_digest('todo')` mengabaikan kategori `Pengingat KPI`. Anti-dobel per orang per hari; belum selesai ikut carry-over.
- Migration `20261224015337_todo_otomatis_kpi.sql` SUDAH diterapkan ke production 24 Des (link URL penuh dipasang lewat SQL sesudahnya; isi fungsi produksi = file repo). Jangan diulang. Jadwal berikutnya Senin 4 Jan 2027 (KPI umum + tutor).
- Uji: dry-run insert untuk 4 Jan di production lalu dibatalkan (14 to-do: 10 KPI umum + 4 tutor, tim terisi, approval `tidak_perlu`). Belum terlihat di browser. Keputusan owner 24 Des: to-do otomatis dihitung di Absen seperti to-do wajib lainnya.
- Lanjutan owner 24 Des: link karya sama boleh asal judul beda. `kpi_phase2_private.guard_completed_output` (trigger `z_todo_completed_output`) kini menolak link dobel hanya bila judul juga sama; cek judul+jenis output per orang tetap. Teks error di `src/lib/errors.ts` disesuaikan. Migration `20261224020500_todo_link_sama_judul_beda.sql` SUDAH diterapkan ke production 24 Des atas ACC owner (versi `20261224020500`-nama `todo_link_sama_judul_beda`); jangan diulang. Uji: vitest errors 16 lulus, typecheck, dry-run produksi (judul beda lolos, judul sama ditolak, dibatalkan), `scripts/test-rls.sh` lokal lulus termasuk tes baru `supabase/tests/todo_link_sama_judul_beda_test.sql`.
- Folder/branch lokal sisa `Dashboard-todo-kpi` di Mac owner sudah dihapus.

## CI merah: kolom reposts tidak ada di database uji — 24 Desember 2026 (Claude, Pak Jatmiko)

- Penyebab: migration `20261224015459` memakai `social_posts.reposts`, padahal kolom itu dibuat di production 11 Des lewat `supabase/drafts/meta_reposts.sql` (versi prod `20261211075631_native_instagram_reposts_engagement`) yang tidak pernah masuk folder migrations. Database uji CI tidak punya kolomnya, `meta_promote_test.sql` gagal sejak `8e64aef`.
- Perbaikan: draft disalin menjadi `supabase/migrations/20261211075631_native_instagram_reposts_engagement.sql` (versi sama dengan production, jadi tidak dijalankan ulang di sana). Langkah `SET EXPRESSION` dibungkus cek versi karena CI memakai PostgreSQL 16; production (17) sudah punya ekspresinya.
- Production TIDAK disentuh. Dicek read-only 24 Des: kolom reposts dan fungsi `content_metrics_guard`, `ingest_meta_instagram_core`, `meta_promote_instagram_core` di production sudah memuat reposts.
- Uji: `scripts/test-rls.sh` (PostgreSQL 16) lulus, 348 uji RLS 0 gagal.
- Catatan: banyak migration lain tercatat di production dengan timestamp berbeda dari file repo (nama sama). Belum dirapikan; tidak mengganggu CI.

## Tombol "Hubungkan ke Kalender" di Performa Sosmed — 24 Desember 2026 (Claude, Pak Jatmiko)

- Permintaan owner: di All Content Performa Sosmed, konten yang belum terhubung ke Kalender diberi tombol hubungkan supaya tim tahu mana yang belum connect (sejak periode 8 Des konten tanpa link Kalender tidak dihitung KPI). Branch `claude/hubungkan-kalender`, basis main `846e6cc`. Owner minta langsung merge ke main.
- Cara kerja: dialog memilih konten Kalender dengan platform sama dan tanpa link postingan valid, urut tanggal publish terdekat (`kandidatKalender` di `src/lib/social-posts.ts`). Pilih = update `content_items.post_url` (RLS `content_update`), trigger `content_items_link_social` menyambungkan `social_posts`. Setelah simpan, dicek `social_posts.content_item_id`; kalau postingan masih menempel ke konten lain, muncul pesan untuk perbaiki di Kalender. Status konten kalender tidak diubah.
- Tombol hanya untuk anggota Sosmed/Super Admin (`canEditMetrics`) dan baris Metricool yang belum terhubung. Banner jumlah + filter "Belum terhubung Kalender" di `content-list.tsx`.
- Tanpa migration, tanpa perubahan rumus KPI. Uji: typecheck, vitest 831 lulus (tambah `tests/link-calendar.test.ts`), eslint tanpa error. Belum diuji di browser dengan akun login.

## KPI likes TikTok memakai total akun — 24 Desember 2026 (Claude, Pak Jatmiko)

- Permintaan owner: total likes akun TikTok (semua video, termasuk lama) ikut tarikan harian; KPI "Penambahan likes TikTok" (Mario) memakai penambahannya. Likes per video tetap disimpan dan tampil sebagai rincian. Branch `claude/likes-tiktok-akun`, basis main `68c4da3`.
- Rumus: total terakhir di periode dikurangi catatan otomatis terakhir sebelum periode (`src/lib/likes-tiktok.ts`). Berlaku periode mulai 8 Des 2026; periode arsip tidak berubah. Dipakai di KPI, kurva KPI, dan halaman Performa TikTok. Absen Leader sudah membaca `likes_count`.
- Migration `20261224012831_tiktok_likes_akun_otomatis.sql` (hanya `ingest_metricool`, kunci opsional `accounts[].likes`) SUDAH diterapkan ke production 24 Des atas ACC owner (versi `20261224012831`, isi fungsi dicocokkan dengan md5). Jangan diulang. Total likes 24 Nov–20 Des (10 catatan) sudah diisi.
- Prompt tugas harian Metricool sudah diperbarui 24 Des (TKEV13, rentang akun 35 hari).
- Uji: typecheck, vitest 830 lulus, eslint tanpa error, `scripts/test-rls.sh` lulus. Belum diuji di browser atau akun login. Owner memberi ACC merge ke main 24 Des.

## Riwayat to-do tim di halaman To-do — 22 Desember 2026 (Claude, Pak Jatmiko)

- Revisi owner 22 Des 10.08, branch `claude/riwayat-todo-ikut-atas`: deretan filter orang dan dropdown tim di riwayat dihapus; riwayat mengikuti anggota yang dipilih di atas. Leader/SPV punya satu tombol "Lihat semua tim".
- Permintaan owner: seluruh riwayat to-do tim di bawah tabel To-do, urut dari hari pertama periode, bisa difilter, untuk tracking manual. Branch `claude/riwayat-todo-tim`, basis main `ef74343`. Tanpa migration, RLS, atau perubahan KPI.
- Keputusan owner: SPV semua tim, Leader timnya, Staff hanya miliknya (ditegakkan RLS `can_access` yang ada). Tugas pindahan tampil sekali di tanggal selesai dengan tanda "dari …". Filter: periode, anggota, status, jenis output, kategori, judul (dan tim untuk SPV).
- File: `src/components/spv3/todo-history.tsx`, `src/lib/todo-history.ts`, `tests/todo-history.test.ts`; board mengirim event `todo:berubah` agar riwayat menyusul. To-do bertanggal besok dan seterusnya tidak dihitung.
- Uji: typecheck, vitest 809 lulus, eslint tanpa error, build, Chrome lokal data contoh (1440 terang, 390 gelap), cakupan baris per peran lewat SQL read-only. Belum diuji: login akun asli di browser. Belum dirilis.

## Notifikasi: pilih kategori yang ditampilkan — 21 Desember 2026 (Claude, Pak Jatmiko)

- Permintaan owner: sakelar on/off per kategori notifikasi. Branch `claude/notif-kategori-tampil`, basis main `686fa5c`.
- Panel lonceng (ikon gerigi) dan halaman Notifikasi: "Tampilkan notifikasi" berisi 8 sakelar (QC, To-do & ACC, Laporan harian, Request, Konten & naskah, Jadwal take, KPI, Lainnya). Kategori mati: tidak tampil di daftar, tidak dihitung di badge, tanpa toast, suara, atau pemberitahuan samping layar. Data notifikasi tidak dihapus. "Hanya notifikasi penting" diganti nama "Hanya bunyikan yang penting" (tetap hanya mengatur suara). Pop-up KPI urgent tetap muncul.
- Migration `20261221021917_notif_hidden_categories.sql` (kolom `notification_preferences.hidden_categories` + `creative_push_private.enqueue` melewati kategori mati untuk Web Push HP) SUDAH diterapkan ke production 21 Des 09.19 WIB atas ACC owner (versi `20261221021917`, kolom dan fungsi diverifikasi). Jangan diulang. Kode tetap tahan bila kolom tidak ada.
- Aplikasi desktop (Electron) dan PWA HP memuat website, jadi ikut otomatis setelah PR #180 rilis; tanpa build aplikasi baru.
- Uji: typecheck, vitest `tests/notification-sound.test.ts` (15 lulus), eslint tanpa error baru. Belum diuji di browser/production.

## QC withdrawal — 18 Desember 2026 (ChatGPT)

- PR #176 released and Vercel READY at `8f6310f`. Migration `20261218063144_qc_delete_pending_with_r2` already applied and verified; exact SQL now aligned in migrations, do not reapply. CI #660 passed 804 unit tests, RLS, security, build. Production release did not delete real QC records or R2 objects.
- Owner then approved role scope: member own, Leader own/same-team, SPV all production teams. Keep untouched first waiting submission only, exclude QA/test data, and preserve existing locks/score safeguards. R2 queue must use creator's storage namespace even when reviewer deletes. Hold 1.5 seconds unchanged.
- Candidate `chatgpt/qc-delete-role-scope`, migration draft `qc_delete_pending_role_scope.sql`. Role-specific unit and disposable DB regression tests include peer/cross-team denial, same-team and SPV success, reviewed protection, creator-key R2 queue, and score/To-do snapshots. CI pending; no role migration applied yet. Source migration alignment includes disposable runner ordering only.

## KPI: output sesuai KPI, request to-do, dan bukti — 16 Desember 2026 (Claude, Pak Jatmiko)

- Permintaan owner. Branch `claude/kpi-output-bukti`, basis main `e41c68e`.
- Pilihan Jenis Output To-do mengikuti indikator KPI pemilik pada periode tanggal itu (`src/lib/kpi-output-options.ts`). Data lama tidak diubah.
- "Request selesai ontime" menghitung to-do request 100% dengan link valid, ditambah Request induk ber-PIC (tetap memakai deadline).
- Detail KPI menampilkan daftar bukti (`Usulan.bukti`, `src/lib/kpi-bukti.ts`, `kpi-v3/bukti-list.tsx`). Indikator manual wajib link atau catatan saat diajukan (validasi di UI).
- Migration `20261222031200_kpi_request_todo_weight.sql` SUDAH diterapkan ke production 22 Des atas ACC owner; jangan diulang. Uji RLS lokal lulus (`kpi_request_todo_weight_test.sql`); definisi baru juga dibaca sebagai SELECT di production: Zakki dan Alin Request 0→10, output pertama kembali ke bobot dasar, total tetap.
- Tes: typecheck, vitest 808 lulus, smoke visual data contoh 1366 dan 390 px. Belum diuji dengan akun login.


## QC: langsung ketik dan lompat ke menit revisi — 16 Desember 2026 (Claude, Pak Jatmiko)

- Permintaan owner. Branch `claude/qc-jump-revisi`, basis main `0293b45`. Tanpa perubahan database, RLS, KPI, atau server action.
- Fokus ketik: mousedown tidak lagi mencabut fokus dari kolom komentar (video dan desain); tombol Beri Komentar memfokuskan kolom bawah di perangkat ber-mouse; teksnya ikut pindah bila karya lalu diklik. Escape di kolom komentar tidak menutup dialog QC.
- "Cek hasil revisi Putaran N" di panel: catatan putaran sebelumnya pada lapis yang sama (`putaranRevisiSebelumnya`, `src/lib/qc.ts`). Klik = lompat ke detik pada video versi terbaru, atau penanda lokasi pada desain versi terbaru. YouTube mulai di detik itu; Mode Drive/iframe lain hanya menampilkan menitnya.
- HP: kanvas video sebelumnya tertekan menjadi tinggi 0 oleh panel; sekarang kanvas 60dvh dan halaman digulir.
- Uji: typecheck, vitest, dan Chrome lokal dengan data contoh (desktop 1440 dan HP 390). Belum diuji: akun asli, iPhone fisik, video R2 asli. Deployment production menunggu merge owner.

## Realtime recovery — 15 Desember 2026 (ChatGPT)

- Owner merged PR #168 (`d9dde71`) before migration; authorized completing release. Applied and verified production migration `20261215085910_dashboard_realtime_invalidation` (56 triggers, topic-bound receive policy, no direct internal function grants); do not repeat. SQL dry runs used rolled-back synthetic fixtures, not business records. Checked shared dedup, private notification/meeting/admin recipients, own/other topic policy, anonymous denial; all passed. PR #168 typecheck/lint/unit/RLS/security passed; build and Vercel deployment still running at last check. Local staging not available; browser/network credentials unavailable. No production user records edited. Shared scope timing is visible to active users; no row content sent. Follow-up branch `chatgpt/realtime-migration-verification` records exact applied migration, local SQL stub/regression and rollback. Still verify real channel delivery and three-account naskah/QC scenario in authenticated browser sessions; do not claim fully verified realtime until then.


## Creative AI — 15 Desember 2026 (Claude, Pak Jatmiko)

- Owner memberi ACC rilis production 15 Des 15.05 WIB dan mengubah jatah menjadi 10.000 token per user per hari (bukan per chat), tampil sebagai lingkaran persen sisa dengan kurva 7 hari. PR #167, branch `claude/creative-ai`.
- Migration additive `20261215082523_creative_ai.sql` SUDAH diterapkan ke production 15 Des 15.25 WIB (versi `20261215082523`); isi dicocokkan dengan file repo. Jangan diulang.
- Kontrak, uji, dan rollback: `docs/ai/creative-ai.md`. Rollback cepat: matikan "Creative AI aktif" di Creative AI Management.
- PR #167 (`ac02167`) dan #169 (`eec70bb`) production READY 15 Des. Smoke akun SPV dengan OpenAI asli lulus: perbandingan tim (angka cocok dengan Dashboard), kurva retention YouTube dan TikTok Ads dari API asli, kurva jatah, chat cepat, Temporary Chat, cari, ganti nama, arsip, Stop, jatah habis, Management. Isolasi Leader/Staff dicek lewat SQL dengan identitas user nyata, read-only. Temuan yang diperbaiki: "Ingat: ..." tidak tersimpan (`explicitMemory`), fokus dialog ganti nama, dan memory tanpa konteks (branch `claude/creative-ai-memory-context`). Tanpa perubahan database.
- Owner menaikkan jatah default menjadi 15.000 token per user per hari (15 Des 16.2x WIB, lewat Creative AI Management; nilai migration tetap 10.000). Regenerate, ingatan di chat baru, konteks memory, dan hapus percakapan + memory lulus di production; seluruh data uji sudah dihapus.
- Belum diuji di production: layar Leader/Staff, HP fisik, visual QC owner.
- Uji lokal: 784 unit, RLS + transaksi serentak, 86 API, 16 browser (OpenAI tiruan). Hasil smoke production dicatat di dokumen Project `claude/CREATIVE-AI-2026-12-15.md`.

## AI Control Center — remove chart summary strip (15 Desember 2026, ChatGPT)

- Owner requested removal of the four statistics below daily cost chart (request model, most active feature, pages/features, active users). Base production/main `62802c5` READY; branch `chatgpt/ai-remove-chart-summary`. Removed only strip and unused topFeature variable; retained chart, ActivityBreakdown, detail, balance, permissions and provider cache. No DB or API changes. Source diff checked; CI and authenticated browser smoke not yet verified. premium-ui-ux skill unavailable via connector; no new design elements.

## Content Calendar bulk reschedule — 15 Desember 2026 (ChatGPT)

- Base production READY `8b975110` (#159); branch `chatgpt/content-calendar-bulk-drag`. Calendar Sosmed only; retains platform tabs, detail links, quick add, status chips and existing role checks. Desktop marquee, Ctrl/⌘ click, day selection, group drag with grabbed card anchor, drop counts, adjacent/other month drop panel, Undo; mobile/keyboard use select mode and exact date input (earliest anchor). Existing single-card update remains available. No KPI, status, permission or unrelated page changes.
- Atomic group RPC candidate `supabase/drafts/content_calendar_bulk_move.sql`, security invoker, existing RLS, timestamp conflict check, no new grants beyond authenticated RPC. **Not applied to production.** Supabase CLI unavailable in sandbox; generate reviewed migration after CI then apply before team release, verify migration history and role smoke. Do not merge to main before RPC available and checks pass.
- Isolated strict TypeScript compile + 9 Node assertions passed for identical pure helper. Full typecheck, UI interaction, Vitest, SQL/RLS, visual QC not run locally because remote repo cannot be cloned/dependencies and local PostgreSQL unavailable; added Vitest and disposable RLS tests. Local worktree of other agents unavailable. Production unchanged. Next: CI, browser QC for marquee/drop/undo across months and mobile date, reviewed DB migration and single coordinated release. No production data altered.
- Conflict resolution: merged latest main `26486bf` into feature branch, retained AI migration recovery documentation and corrected RLS runner filename. Production remains unchanged; draft retained pending CI and database readiness.

## Production recovery — AI Control Center PR #158 (15 Desember 2026, ChatGPT)

- Production READY `8312f30` had PR #158 code but not its required migration. Verified final PR CI passed including typecheck, RLS and build; confirmed missing snapshot table and NOT NULL baseline. Applied exact reviewed SQL to creative-dashboard, Supabase recorded version `20261215041224`. Both tables now have RLS enabled, three policies, authenticated insert and no anon select; nullable baseline pair verified. Production transaction with simulated active SPV context successfully saved manual balance without baseline and created/updated usage snapshot, then rolled back all test fixtures. No actual balance changed. At last check snapshot table empty, so provider recovery and browser save not yet confirmed. Owner should reload and save actual Billing balance; if costs are still unavailable the manual amount is stored but estimate requires reconfirmation after successful sync.
- Align repository migration filename and runner with the actual recorded version; SQL unchanged. This housekeeping PR is not required for the already-applied live DB fix. Before any future release depending on migrations, verify actual target DB migration and smoke test before promoting; green CI alone is insufficient.

## AI Control Center production incident — 15 Desember 2026 (ChatGPT)

- PR #155 merged, final CI (including RLS/build) passed. Production READY `55caebd`. Owner reports disabled balance and partial provider data. Verified `ai_credit_balance` absent in project creative-dashboard; applied the exact reviewed additive migration via Supabase MCP and verified table, RLS, 3 policies, authenticated grant and no anon grant. MCP recorded version `20261215035808`; rename repository migration and test runner to recorded version to avoid future duplicate replay. No manual balance inserted. The OpenAI screen indicates HTTP 429 from Costs API; exact upstream error subtype not logged. Existing forced refresh invalidates cached data and manual save depended on another provider call.
- Follow-up branch `chatgpt/ai-usage-reliability`: DB-backed official snapshots per scope/period with atomic 15-minute refresh claim; temporary 429/unavailable preserves last valid provider data, explicitly marked with age, no fake zero; no polling or refresh bypass. Allow manual Billing balance save even without cost baseline; show confirmed amount with date and require reconfirmation before automatic calculation. New migration is additive/nullable only, not applied yet. CI/RLS/build and authenticated production smoke required. CLI unavailable in connector, migration draft uses UTC filename; reconcile recorded version after approved apply. No API charges, payment, limit or role changes.

## CI follow-up — AI credit balance PR #155 (15 Desember 2026, ChatGPT)

- Commit `b4f222c`: migration dependency order fixed; CI proceeds past Meeting AI and reaches credit test. RLS fails at credit test line 9 due to malformed dollar quoting (`$insert` rather than `$$insert`) introduced by JavaScript replacement-string semantics when moving fixtures. Repair both affected statements using tagged `$sql$` delimiters and function replacements. No policy, production migration, application, or budget changes. Verify exact persisted SQL and rerun CI; production migration remains pending.

## CI fix — AI credit balance PR #155 (15 Desember 2026, ChatGPT)

- CI commit `ebe0cc7`: typecheck, lint, 738 unit tests, Keamanan dan Semgrep lulus. RLS gagal karena runner sengaja menunda migration QA yang menambahkan `profiles.qa_only`, tetapi credit balance dijalankan di loop awal. Pindahkan migration kredit dan tes khusus ke akhir runner setelah QA/Meeting AI; pertahankan kebijakan SPV-only tanpa melonggarkan akses. Tambahkan kasus QA-only dan rollback fixture. CI ulang belum terverifikasi; migration production belum diterapkan oleh ChatGPT.

## Checkpoint — AI credit & layout (15 Desember 2026, ChatGPT)

- Owner QC: center, chart, saldo untuk top-up; owner menyampaikan top-up $5 kemarin dan menerima input manual. Basis main `b61964c` (#153 kalender), production terakhir terverifikasi `f8e6b3d` (#152); perubahan kalender tidak disentuh. Branch `chatgpt/ai-control-center-credit`. Ringkasan dua kolom center, chart batang biaya harian resmi, detail collapse, pengaturan limit internal dipindah dari overview dan form dirapikan.
- Input saldo total dari Billing setelah top-up, tidak otomatis mengasumsikan $5 sebagai saldo. Simpan snapshot Supabase SPV-only per fingerprint admin key, biaya kumulatif resmi sebagai baseline, estimasi saldo mengurangi biaya setelah baseline termasuk lintas bulan, cache 15 menit, refresh existing, warning <=$1 (saran UI saja). Saldo estimasi bukan saldo resmi, koreksi/expiry/lag dapat berbeda; data hilang/stale menampilkan —. Tidak mengubah budget guard atau melakukan pembayaran. Migration additive `20261215033000_ai_credit_balance.sql` harus diuji dan diterapkan sebelum fitur input tersedia; belum diterapkan. CI, visual QC, live RLS dan smoke belum terverifikasi. Premium-ui-ux tidak tersedia via connector; reuse token production.

## Checkpoint — AI Control Center compact (15 Desember 2026, ChatGPT)

- Owner meminta tampilan to the point dan semua refinement yang disarankan. Basis production PR #151 READY `4733124`. Branch `chatgpt/ai-control-center-simple`. Satu strip ringkasan biaya OpenAI aktual, sisa limit global aplikasi dari ledger guard (bukan saldo), status limit global, satu ringkasan aktivitas, detail tertutup default. Jangan menganggap limit Meeting AI $5 sebagai saldo/global. Saldo resmi tetap link Billing. Biaya harian tanpa baris nol, per-model/audio di detail; durasi tidak dianggap nol bila provider mencatat transkripsi di model/biaya tetapi endpoint audio kosong.
- Cache agregat provider 900 detik, dipisah bulan dan fingerprint key, refresh server action khusus SPV aktif non-QA; timestamp sinkronisasi, tanpa polling. Status limit global/per fitur 75/90/100 dari ledger reservasi; tidak mengubah guard atau nilai anggaran. Tidak menambah notifikasi push, inference, migration, credential, atau data dummy. Tes unit budget ditambahkan; local typecheck/runtime dan visual QA belum dijalankan, CI perlu lulus. Premium-ui-ux skill tidak tersedia pada konektor ChatGPT; reuse source production dan komponen SPV existing. Worktree lokal tidak dapat diverifikasi. Owner visual QC sebelum merge.

## Checkpoint — AI Control Center (15 Desember 2026, ChatGPT)

- Owner mengonfirmasi Admin API Key tersedia dan meminta data aktual. Basis production #150 READY `d758b45`; branch `chatgpt/ai-control-center-live`. Menu Administrasi SPV, server-only OpenAI Costs/Completions/Audio Transcriptions APIs, UTC provider month, WIB log aktivitas dashboard terpisah. Saldo prepaid menuju Billing resmi; tidak ada estimasi biaya/saldo yang disajikan sebagai data aktual. Kegagalan/partial response ditandai; paginasi terbatas, no-store, timeout, tanpa memaparkan key. Scope seluruh organisasi, bukan atribusi biaya per anggota. Anggaran existing tidak diubah.
- Tidak ada migration, perubahan permission utama, API inference, atau pembelian kredit. Env `OPENAI_ADMIN_KEY` diperlukan di Production; nilai tidak pernah dibaca dari connector. Verifikasi live key, CI/typecheck/build, visual QC belum dilakukan; local workspace agent lain tidak dapat diakses. Lanjutkan review PR dan QC SPV sebelum release. Jangan memakai saldo perkiraan.

## Checkpoint — Meeting AI home alignment (15 Desember 2026, ChatGPT)

- Owner meminta panel Mulai Meeting dan Riwayat Meeting sama lebar, panel compact, toast sementara, serta draft terpisah. PR #149 sudah merged oleh owner (`b64515a`); branch `chatgpt/meeting-ai-home-refinement` dibuat dari commit tersebut.
- Workspace memakai satu max-w-4xl untuk panel dan riwayat, CTA tetap center, status ringkas, draf idle collapse (tanpa penghapusan), metadata tanggal WIB/durasi/jumlah action yang tersedia melalui RLS, notifikasi auto-dismiss 5 detik. Tidak ada perubahan migration, assignment, model, worker, API, budget, atau data meeting. Hasil pencarian di luar daftar awal tetap dapat dibuka; metadata tambahan tidak direka.
- Verifikasi saat checkpoint: anchor perubahan diperiksa; CI/typecheck/build dan visual smoke belum dijalankan. Rilis melalui PR/CI. Jangan mengulang deployment atau menghapus draft production.

## Checkpoint — Meeting AI focused processing & natural language (15 Desember 2026, ChatGPT)

- Owner menolak progress native hijau dan meminta perbaikan langsung oleh ChatGPT, bahasa report yang natural, serta merge melalui PR. Basis main/production READY `b560b8c` (#148), branch `chatgpt/meeting-ai-focused-progress`. Perbaikan PIC, dropdown dan conversion #148 dipertahankan.
- UI: gunakan CircularProgress SPV existing, estimasi checkpoint yang sama, fokus processing terpisah dari dokumen lama, hilangkan notice duplikat, progress upload memakai token brand. Retry dan pesan error tetap ada; saat upload belum selesai jangan sarankan menutup halaman.
- AI: perketat prompt bahasa natural, ringkas, hindari istilah ASR yang janggal dengan ungkapan netral atau konfirmasi, tanpa menambah fakta. Tidak mengubah schema, model, API, budget, worker, member assignment, database/migration, atau report lama. Regenerasi dari transkrip tersimpan tetap melalui tindakan owner.
- Verifikasi saat penyusunan: anchor source unik dan review perubahan; CI/typecheck/build serta smoke visual belum dijalankan pada checkpoint ini. Worktree lokal agent lain tidak dapat diakses dari konektor; jangan menimpa pekerjaan lokal. Rilis hanya melalui PR dan check yang lulus. Tidak ada perubahan production data.

## Checkpoint — Meeting AI final UX & functional polish (15 Desember 2026, 09.45 WIB, Claude Code)

- **Live:** PR #147 (report tiga section, timeline tunggal, entity resolution) merged ke `main` (`f1c2798`), Vercel Production `dpl_HnP6EnSipPEmdw1419346bqYftVz` READY. Sebelumnya PR #145 (`dpl_DJ9tKu61gZekBmX3puYvrVy7Ante`). Migration production `20261215013701_meeting_ai_normalized_transcript` sudah ada; tidak ada migration baru sejak itu.
- **Worktree:** `/Users/bayuaji/.codex/worktrees/meeting-ai/Dashboard`, branch lokal `claude/meeting-ai-simplify` (sudah squash di #147). Revisi polish **uncommitted**; owner membuat branch baru dari `origin/main` (git Mac lama: pakai `git checkout -b`, bukan `git switch`). Jangan commit `desktop/dist/`.
- **Temuan QC owner (diverifikasi DB 09.20 WIB):** meeting uji `45a6ae35-a2dc-461d-bc0b-87c606f4e44c` belum pernah diregenerasi (job terakhir 14 Des); judul "Meeting baru" dan frasa "logistik kampanye" berasal dari analisis lama. Kelima `meeting_actions.pic_id` null, sehingga dialog Convert menampilkan "Belum ditentukan"; exact match sebelumnya hanya tampil sebagai saran visual.
- **Perubahan (belum rilis):**
  - PIC end-to-end: saat report dibuka oleh user yang boleh edit, exact match unik pada baris draf yang belum disentuh langsung disimpan ke `pic_id` (`pendingExactLinks` di `action-sync.ts`, update `.is('pic_id',null)`). Fuzzy/ambigu tetap kandidat; satu klik konfirmasi menyimpan. Timeline, dialog Convert, export, PDF, dan RPC konversi membaca `pic_id` yang sama. Analisis ulang tidak menduplikasi pekerjaan yang judulnya diparafrasekan (`sameWork`) dan tidak menimpa PIC manual.
  - Dialog Convert to Project baru: toggle Project baru/existing, nama atau project selector dengan pencarian, satu daftar tugas (checkbox, nama bisa diedit, `MemberSelect` dengan avatar, deadline), satu warning ringkas, Opsi lanjutan berisi deskripsi (default dari ringkasan), CTA "Buat N task", secondary "Buat sebagai To-do". Tombol Sarankan Project dihapus dari UI. Duplicate detection, workload check, RPC tetap.
  - Semua native `<select>` Meeting AI diganti: `SelectField` (jenis meeting, filter, prioritas, mikrofon, peserta speaker), `MemberSelect` (PIC, berbasis `MemberPicker` dengan prop baru `showAvatar`), `SearchableSelect` (project). Popover/select z-60 di atas dialog z-50.
  - Timeline spacing: 12px antartugas, 24px antarkelompok tanggal, rail kontinu, angka tanggal sejajar judul tugas. Tanpa card/border baru.
  - Prompt: gaya bahasa sehari-hari profesional, larangan istilah tidak relevan/birokratis, audit salah dengar ASR tanpa koreksi spekulatif angka/PIC/tanggal/keputusan, key_notes tidak mengulang ringkasan (juga difilter di `report-view.ts`).
  - Report dari analisis lama menampilkan baris "Laporan ini dibuat dengan versi AI sebelumnya" + tombol **Perbarui laporan** (analisis ulang dari transkrip tersimpan, tanpa transkripsi ulang).
- **Verifikasi (salinan Linux sandbox):** `tsc --noEmit` lulus; ESLint 0 error (3 warning lama); `vitest run` 725/725; `next build` lulus. **Belum:** visual QC lokal owner, `npm run test:rls`, uji konversi nyata (sengaja tidak, agar tidak membuat project/task sungguhan), acceptance regenerasi di production (worker cron production).
- **Langkah berikutnya:** owner jalankan preview port 3100 → QC (membuka meeting uji akan menyimpan Reni/Alin ke production; Amar/Mario kandidat Konfirmasi) → ACC → branch/commit/PR → merge → satu deploy → klik **Perbarui laporan** pada meeting uji → cek bahasa, judul, PIC, buka dialog Convert (jangan klik Buat).
- **Jangan:** reset/stash worktree, menetapkan PIC dari fuzzy match, menambah section, deploy berulang.

## Checkpoint — Shortcut izin mikrofon lintas perangkat (14 Desember 2026, Codex)

- Owner meminta shortcut izin mikrofon setelah pesan ditolak. Meeting AI kini menampilkan **Atur izin mikrofon** dan **Coba lagi** pada error; dialog memberi langkah sesuai Mac, Windows, browser desktop, iPhone/iPad, dan Android. Retry memakai draft meeting yang sama. Izin tetap dipilih pengguna di OS/browser; website tidak dapat memberikannya otomatis.
- PR #143 merged ke `main` (`a2faab1`). Aplikasi desktop 1.3.6 menambahkan bridge terbatas pada route Meeting AI untuk membuka pengaturan mikrofon macOS/Windows. Pada aplikasi lama tanpa bridge, panduan manual tetap tampil. Kamera, origin lain, dan halaman lain tetap ditolak. Paket Mac ARM, Mac Intel, dan Windows tersedia pada GitHub Release `desktop-v1.3.6`; manifest update memakai URL HTTPS dan SHA-256 masing-masing paket.

## Checkpoint — Izin mikrofon Meeting AI (14 Desember 2026, Codex)

- Screenshot owner menunjukkan `Permission denied` saat mulai rekam di aplikasi desktop. Penyebabnya dua lapis: `Permissions-Policy` website memblokir mikrofon secara global, dan handler Electron tidak mengizinkan media. PR #141 merged ke `main` (`ef4d2ef`); deployment production `dpl_FXURQDjmAJHHQxfm9JTnoR7Cdhyj` READY. Website mengizinkan mikrofon hanya pada route Meeting AI; kamera dan route lain tetap diblokir.
- Aplikasi desktop lokal Mac Apple Silicon diperbarui ke 1.3.5. macOS Privacy & Security menunjukkan izin Creative Dashboard aktif. Uji production pada paket akhir berhasil masuk ke status “Sedang merekam” dengan level audio aktual, lalu dijeda dan tab ditutup tanpa upload. Tiga draft test yang dibuat di production telah dihapus setelah diverifikasi tidak berisi audio/transkrip/analisis. Satu pemeriksaan Electron dengan `mediaType` kosong perlu diizinkan; koreksi akhir tetap menolak `video` dan request media selain audio. Paket desktop belum disebarkan ke perangkat lain karena konektor Drive menolak file 112 MB (batas 100 MB). Browser website production sudah memakai perbaikan header.

## Checkpoint — Upload M4A production (14 Desember 2026, Codex)

- Owner meminta `.m4a` dan format audio lain dapat diunggah. PR #138 (`86c0b07`) memperbaiki pemilihan file, MIME, jalur upload kecil dan besar, serta konversi audio yang dapat didekode browser ke WAV. PR #139 (`6e78a33`) menyamakan daftar ekstensi dengan validasi manifest worker. Keduanya merged ke `main`; deployment terakhir `dpl_FD3ZcJyuejHFyvW5mQzDccQNvpD1` READY.
- Browser lokal akun SPV mengunggah M4A sintetis 4,8 detik sampai 100%. Smoke production pada meeting privat sintetis `441df5d0-3ee4-4b19-9a05-db7b1e5ba0b0` membuktikan transkripsi OpenAI, analisis, dan satu action selesai. Tidak ada migration atau konfigurasi secret baru. Format lain memerlukan codec yang dapat didekode browser; file rusak atau codec proprietary tetap menampilkan error.
- Temuan smoke: durasi pecahan berhasil ditranskripsi melalui checkpoint, tetapi RPC usage bertipe integer menandai event pertama sebagai `error`; budget tetap menghitung estimasi $0,05. Koreksi pembulatan detik dan pembersihan error job sedang dirilis. Jangan klaim usage sukses sebelum smoke setelah koreksi. Visual QC owner dan playback M4A pada native app belum dinyatakan lulus.

## Checkpoint — Meeting AI visual correction released (14 Desember 2026, Codex)

- Atas instruksi owner “merge langsung ke main terus kita test”, PR #136 di-squash ke `main` (`b0677e66519d7eb780cf0e5aafa83ac04b35d433`). Seluruh check PR lulus: Cek kode, Keamanan, Semgrep, Vercel Preview. Vercel Production `dpl_9WL46YzPx3vtGXY3mL58L7VEHEEc` READY dan alias `creative.lkbimrbob.com` aktif.
- Perubahan hanya UI Meeting AI dan project memory; tidak ada migration, API, worker, atau data yang diubah. Preview lokal akun SPV membuktikan landing, consent rekam, report existing, menu report, Ask AI, edit transkrip, dan editor tugas dapat dibuka. Tidak ada permintaan AI atau rekaman baru dalam smoke revisi ini.
- Akun browser production yang tersedia adalah `qa_only` dan diarahkan ke QC oleh guard existing; verifikasi visual dan alur Meeting AI di production dengan akun SPV masih memerlukan sesi owner. Jangan klaim production end-to-end lulus dari check deployment saja.
- Checkpoint “menunggu ACC visual” di bawah adalah riwayat sebelum owner menginstruksikan merge. Lanjutkan test visual owner pada `https://creative.lkbimrbob.com/preview-dashboard/meeting-ai`.

## Checkpoint — Meeting AI visual QC rejected; revisi lokal menunggu ACC (14 Desember 2026, Codex)

- Owner menolak visual production setelah PR #134/#135. Hero horizontal, ukuran CTA, dan form report/action masih tidak memenuhi arahan terakhir. Jangan menganggap visual QC production lulus.
- Revisi presentasi khusus `workspace.tsx` dilakukan di branch lokal `codex/meeting-ai-visual-qc` dari `origin/main`: panel “Mulai Meeting” terpusat, report Center Peek reading mode, Action Plan hanya tugas/PIC/deadline, editor tugas/Ask AI/edit transkrip melalui menu atau dialog. Backend, database, AI, worker, dan business logic tidak diubah.
- Local preview aktif di `http://localhost:3001/preview-dashboard/meeting-ai`, memakai konfigurasi Supabase existing dan akun SPV browser. Report sintetis existing dibuka tanpa menambah data; menu dan dialog edit tugas terverifikasi. Pada viewport 390px, lebar body dan dialog sama-sama 390px. Typecheck dan `git diff --check` lulus.
- **Status:** menunggu ACC visual owner. Jangan merge, push, atau deploy revisi ini sebelum ACC. Production tetap memakai PR #134.

## Checkpoint — Meeting AI UX released (14 Desember 2026, Codex)

- PR #134 merged ke `main` (`3acbc619d5540948926ba2d32c10a23e3b8f4491`) atas permintaan owner. Vercel Production `dpl_7rpXhb1V2QQpdApsiU8z1nhJXCAr` READY dan alias `creative.lkbimrbob.com` aktif. Tidak ada migration baru atau perubahan data existing.
- CI PR lulus kode, keamanan, Semgrep, dan Vercel Preview. Sebelum merge: 706 unit tests, RLS lokal, typecheck, lint, dan build lulus. Browser lokal dengan akun SPV membuka workspace, laporan existing dan action plan. Browser production akun QA-only diarahkan ke QC sesuai desain; belum ada smoke rekaman/transkripsi baru memakai akun SPV pada versi production ini.
- Database `meeting_ai` tetap enabled dengan budget aplikasi $5/bulan; `deep_insight` tetap enabled dengan $3/bulan. Supabase Cron `meeting-ai-worker` aktif dan respons terakhir HTTP 200 `idle`. Worker UX baru menyambung transkripsi ke analisis otomatis. Bila ada error pemrosesan, gunakan retry pada report; bila masalah kritis, nonaktifkan gate database Meeting AI dan cron tanpa mengganggu Deep Insight, lalu rollback Vercel ke deployment READY sebelum UX `dpl_6CWn4FUgBBJBZypHehRhW2UZSZjL` bila perlu.
- Owner dapat memakai website production sekarang. Pantau rekam/upload serta visual mobile/light/dark saat penggunaan; visual QC versi UX oleh owner belum dicatat sebagai lulus. Jangan menyatakan transkripsi production versi UX telah diuji end-to-end hingga bukti tersedia.

## Checkpoint — Meeting AI UX simplification (14 Desember 2026, Codex)

- **Release instruction:** owner pada 14 Desember 2026 meminta versi UX ini langsung di-merge ke `main` agar dapat dipakai. Persetujuan ini menggantikan penantian visual QC tambahan pada preview; jangan menyatakan visual QC versi baru sudah lulus. Jalankan PR/CI dan verifikasi deployment production.
- Owner telah melakukan visual QC production dan meminta alur **Record → Process → Read → Execute** karena UI lama terlalu padat. Pekerjaan berlangsung di branch `codex/meeting-ai-ux` dari `origin/main` terbaru; tidak ada migration, perubahan data production, atau deployment baru.
- Local functional preview tersedia di `http://localhost:3100/preview-dashboard/meeting-ai` pada worktree Meeting AI. `.env.local` hanya ditautkan secara lokal, diabaikan Git, dan nilai secret tidak dibaca. Preview ini memakai konfigurasi Supabase existing; gunakan data aman saat QC.
- Halaman awal kini menampilkan CTA rekam, upload, catatan, pencarian dan recent meetings. Rekaman fokus dengan meter audio aktual, pause/resume, catatan cepat, izin, consent, dan recovery. Upload privat memulai transkripsi otomatis; worker menjadwalkan analisis setelah transkripsi selesai. Laporan Center Peek memakai dialog dan Editor Naskah existing; default mode membaca, edit rich text disimpan dalam `analysis.report_blocks` tanpa mengubah action row terstruktur. Konversi dipindah ke review dialog.
- Pemeriksaan lokal: typecheck, lint file terdampak, tes Meeting AI, dan build lulus. Local browser membuka workspace dan laporan fixture production; action plan, PIC/deadline kosong, serta section laporan terlihat sesuai desain. Dialog notifikasi global menahan otomasi flow rekam; owner visual QC desktop/mobile serta light/dark masih menunggu. Jangan push/deploy berulang selama iterasi QC.

## Checkpoint — Meeting AI production active (14 Desember 2026, Codex)

- PR #123 di-squash ke `main` (`2e7c5b0`); Vercel Production `dpl_8thUFtUJheDBb2KACHtg6TKks1ZM` READY. Dua migration additive `20261214011807` dan `20261214011814` sudah terpasang; jangan terapkan ulang. Database `ai_settings('meeting_ai')` aktif dengan budget aplikasi $5/bulan; Deep Insight tetap aktif dengan budget tersendiri $3/bulan.
- Production Vercel mempunyai `OPENAI_INTERNAL_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, dan `MEETING_AI_WORKER_SECRET` sebagai server-side Sensitive, serta flag Meeting/background aktif. Jangan baca atau cetak nilainya. Supabase Cron `meeting-ai-worker` aktif tiap menit memakai URL/token Vault; respons terakhir HTTP 200 `idle`. Retensi audio otomatis tetap nonaktif.
- Smoke aman: meeting sintetis privat `4ab4e2cd-59cc-40c1-b0ac-042897e68727` diproses worker pada satu attempt; analisis OpenAI nyata selesai, satu action tersimpan tanpa PIC rekaan, satu event usage sukses tercatat. Pengujian audio/transkripsi dan konversi telah lulus lokal, tetapi belum terbukti lewat sesi browser production. Browser production terbuka, namun dialog suara global tidak tertutup melalui otomasi; visual QC owner masih diperlukan. Jangan klaim seluruh alur hosted telah lulus.
- Jika ada kegagalan production: nonaktifkan `ai_settings('meeting_ai')`, hentikan cron `meeting-ai-worker`, lalu rollback Vercel ke deployment READY sebelumnya `dpl_Agk2gdULzXJwNhZgk9XmGvyP9S8Q` bila kode perlu dipulihkan. Simpan tabel dan data additive untuk diagnosis. Jangan ganggu Deep Insight.
- Tindak lanjut: uji audio pendek, Ask AI, konversi, recovery, dan tampilan dengan akun SPV pada website production; akun `qa_only` memang diarahkan ke QC. Bersihkan fixture sintetis setelah verifikasi sesuai kebijakan data. Jangan membuat deployment ulang untuk SHA aplikasi yang sama.

## Checkpoint — Meeting AI production integration (14 Desember 2026, Codex)

- **Update 08:14 WIB:** Meeting AI kini memakai `ai_usage_events`/`ai_settings` AI core melalui migration additive baru; ledger dan reservasi duplikat dihapus dari migration Meeting yang belum diterapkan. Fitur database awalnya disabled dengan budget $5. Local RLS suite, 688 unit tests, typecheck, dan production build lulus. Vercel Production diberi budget=5 serta flag Meeting AI/background=0 saat migration; OpenAI key existing tetap ada. Owner mengizinkan release tanpa verifikasi backup; service-role key Production Sensitive sudah terverifikasi dari metadata.
- **Status:** owner memberi ACC untuk melewati staging cloud dan rilis Meeting AI lewat PR #123/main. Branch `codex/meeting-ai` disinkronkan dengan `origin/main` `38af6d3`; konflik dengan AI-1 Claude Code diselesaikan di branch fitur. PR masih draft, belum merge.
- **Production existing:** Deep Insight aktif; migration `20261213083540_ai_core_usage_cache` sudah diterapkan dan jangan diulang. `OPENAI_INTERNAL_API_KEY` Production sudah ada. Budget Deep Insight $3/bulan, global belum diatur.
- **Meeting AI:** E2E lokal sebelumnya lulus OpenAI, Supabase Storage/RLS/TUS, transkripsi audio dua potongan, analisis bertahap, konversi project/To-do, recovery rekaman dan lease. Migration Meeting AI sudah diterapkan production dengan fitur nonaktif; implementasi sudah memakai AI core bersama tanpa mengubah Deep Insight.
- **Update 08:20 WIB:** kedua migration Meeting AI diterapkan ke Supabase production (`20261214011807`, `20261214011814`), melalui tool migration; tabel/Storage privat dan ledger bersama terverifikasi, fitur DB masih disabled, budget $5, tiga event Deep Insight existing tetap ada. CI, keamanan, Semgrep, dan Vercel Preview lulus pada commit `8ed60c4`. Versi file migration disamakan dengan riwayat production. Guard API/worker kini juga membaca saklar database untuk aktivasi terkontrol; menunggu CI terakhir.
- **Gate berikutnya:** CI terakhir, PR merge, deployment nonaktif, konfigurasi worker, aktivasi terkontrol, smoke test QA dan OpenAI nyata. Jika pengujian gagal, nonaktifkan Meeting AI tanpa mengganggu Deep Insight.
- **Larangan:** jangan ulangi migration AI core; jangan mengubah pekerjaan checkout utama atau branch Claude; jangan cetak secret.


## Checkpoint — OpenAI production integration / AI-1 (13 Desember 2026, 17:00 WIB, Claude Code)

- **Status:** RILIS. PR #124 di-squash ke `main` (`ba3f8eb`) atas instruksi owner (uji langsung di production karena login preview tidak tersedia). Production Vercel `dpl_8xw98isBhMx31Abf5GrNuR7jVLR4` READY (redeploy setelah owner memperbaiki key).
- **Database:** migration `20261213083540_ai_core_usage_cache` sudah diterapkan di production — jangan jalankan lagi.
- **Environment (nama saja):** `OPENAI_INTERNAL_API_KEY` Sensitive, target Production. Preview umum belum diisi (hanya branch `codex/meeting-ai`).
- **Uji production (akun SPV, creative.lkbimrbob.com):** percobaan pertama ditolak OpenAI (key salah ketik, sudah diperbaiki owner) — Smart Insight tetap tampil, error tercatat. Setelah redeploy: analisis OpenAI aktual berhasil (gpt-5.4-mini, 703 token); klik ulang memakai cache ("dari cache, tanpa biaya"); halaman `/preview-dashboard/ai-usage` menampilkan 2 request berbayar, 1 cache, 1 gagal, estimasi $0.10. Pemindaian HTML + 23 bundle JS: tidak ada key OpenAI atau nama env key di browser.
- **Uji role:** SPV online lulus. Leader Sosmed, Leader Marketing, Staff diuji di level database (uji rollback RPC sebelum migration: scope, spoofing, cache lintas scope, rate limit, kuota, anggaran, akses settings). Uji online dengan login akun-akun itu **belum** — menunggu owner login di Chrome.
- **Sebelumnya:** typecheck lulus, eslint bersih, vitest `tests/ai-service.test.ts` 6/6, CI PR (Cek kode, Keamanan, Semgrep) lulus.
- **Anggaran:** Deep Insight US$3/bulan disimpan SPV lewat halaman Penggunaan AI (ACC owner, 13 Des 17:05 WIB); global belum diatur.
- **Langkah berikutnya:** uji online Leader Sosmed (harus bisa, scope tim), Leader Marketing & Staff (tidak ada tombol Deep Insight; aksi server ditolak). Owner menetapkan anggaran USD bila mau. Codex mengintegrasikan Meeting AI ke `src/lib/ai/*` (lihat `docs/ai/README.md`, komentar di PR #123).
- **Jangan ulangi:** migration `ai_core_usage_cache`; pemakaian kuota file lokal; perubahan file Meeting AI dari branch Claude.

## Checkpoint sebelumnya (Codex, 11 Desember 2026)

- **Diperbarui:** 11 Desember 2026, 12:37 WIB
- **Agent terakhir:** Codex
- **Tujuan:** Menutup rekonsiliasi memori proyek dan aturan lintas agent; tanpa pekerjaan fitur QC.
- **Branch aktif / Git:** `codex/project-memory-deploy-race` dari `origin/main` `806b7c0`; PR #106 dan #107 sudah terintegrasi. Periksa `git status` dan HEAD baru saat mengambil alih. Checkout utama `codex/rebranding` milik pekerjaan lain.

## Progress dan kepemilikan

- **Selesai:** Audit `main` dan adapter Codex/Claude Code/Antigravity; PR #104 (`c473167`) dan pernyataan owner menunjukkan QC selesai oleh agent lain. Checkpoint QC-2/QC-3/QC-4 lama obsolete, tidak boleh diteruskan.
- **Selesai:** MEM-REC melalui PR #106 (`b63bff4`); checkpoint penutup PR #107 (`806b7c0`). Kedua PR hanya dokumen allowlist. Delapan dokumen/adapter berhasil dibaca dari GitHub `main` setelah merge.
- **File dikerjakan:** `AGENTS.md`, `DECISIONS.md`, `HANDOVER.md`, `CHANGELOG.md` untuk aturan antrean deployment. Adapter `CLAUDE.md` dan `.agents/rules/project-memory.md` tidak perlu diubah.
- **Subtask lain:** OPS-1, PLAN-12, RADAR tetap pada status di `TASK_QUEUE.md`; periksa ulang saat diambil. Jangan mengedit file milik agent lain.

## Database, pengujian, deployment

- **Perubahan kode/aplikasi/database:** Tidak ada dalam pekerjaan ini.
- **Migration:** Tidak dibuat atau diterapkan. Status migration QC pada staging/production tidak diperiksa di audit dokumentasi ini; cek riwayat environment sebelum tindakan database dan jangan terapkan ulang yang sudah ada.
- **Pengujian:** Referensi adapter, keberadaan delapan dokumen di GitHub, scope PR enam dokumen allowlist, dan `git diff --check` lulus. Typecheck/build/tes aplikasi tidak dijalankan untuk diff dokumentasi.
- **Error/blocker:** Tidak ada blocker dokumentasi saat checkpoint ini.
- **Risiko:** Snapshot status bisa usang karena kerja paralel. Verifikasi `origin/main`, Git, dan environment aktual sebelum handover berikutnya.
- **Deployment:** Tidak ada deployment manual atau perubahan environment. Vercel `b63bff4` READY: guard menjalankan build karena sejak deployment sukses sebelumnya ada perubahan aplikasi dari agent lain. Vercel `806b7c0` mulai build duplikat sebelum `b63bff4` READY; build itu dibatalkan pada 12:37 WIB. Auto-deploy tetap aktif dan allowlist/fail-open tidak berubah.

## Langkah berikutnya

1. Integrasikan aturan antrean ini melalui satu PR dokumentasi; verifikasi `main` dan Vercel skip setelah deployment aplikasi terdahulu READY.
2. Agent berikutnya verifikasi `origin/main` dan keadaan aktual; ambil hanya tugas terbuka di `TASK_QUEUE.md`, tanpa memulai ulang QC.

**Jangan ulangi:** QC yang sudah diselesaikan agent lain, migration yang sudah diterapkan, audit penuh tanpa alasan, pengujian/build/deployment tak perlu, `git reset --hard`, force push, atau perubahan file agent lain.

## Checkpoint — To-do output guard (11 Desember 2026)
- Agent ChatGPT, branch `chatgpt/todo-future-output-guard`; owner meminta hapus panel verifikasi dan validasi output baru saat 100%. Data lama tidak dibersihkan, nilai KPI tersimpan tidak ditulis ulang.
- SQL checkpoint `21ee697`; migration production `20261211070633_todo_future_output_guard` sudah diterapkan, jangan ulangi. Uji rollback dengan akun Alin: link kosong, link Drive duplikat, judul + jenis output duplikat ditolak; output valid dan non-output berhasil; catatan lama dapat diedit. Tidak ada data fixture permanen.
- UI: hapus panel beserta fetch per anggota di halaman To-do, hilangkan teks pending verifikasi pada usulan KPI. Perubahan usulan hanya membaca kandidat yang memenuhi syarat existing; tidak ada penulisan nilai KPI aktual. Cek status build dan uji browser sebagai langkah berikutnya. Typecheck lokal belum tersedia. Jangan ubah workflow approval, QC atau output lama.

## Checkpoint — To-do no duplicate approval (11 Desember 2026)
- Agent ChatGPT; owner meminta panel Menunggu Persetujuan ACC dihapus karena review dilakukan di QC. UI To-do lainnya tetap. Hapus panel, state/aksi dan query antrean; status historis tidak diubah. Deep link lama tetap menuju task jika task tersedia.
- Migration production `20261211072150_todo_skip_new_manual_approval` sudah diterapkan setelah uji rollback menggunakan Alin: output baru tidak perlu ACC manual, link kosong tetap ditolak, output valid 100% berhasil, tidak ada notifikasi approval tambahan. Jangan ulangi migration. Tidak mengubah formula KPI atau QC.
- PR #110 CI order fix lulus pada branch lama; main `52ec0cf` membawa QA dari agent lain, CI gagal dependency refresh_day. Gabungkan perbaikan urutan harness lokal agar guard dan QA migration diterapkan setelah draft dependency, tidak mengubah fitur QA. Rerun CI dan browser smoke belum terverifikasi.
