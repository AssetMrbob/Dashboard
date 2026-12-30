## 2026-12-30 — Shift+Enter baris baru di catatan QC

- Catatan revisi di atas desain/video bisa beberapa baris: Shift+Enter pindah baris, Enter mengirim. Label titik menampilkan barisnya dan tidak lagi memanjang satu baris.

## 2026-12-30 — Revisi susulan QC, slide Canva, foto HEIC

- Penilai bisa menambah revisi yang kelewat setelah "Kirim revisi", selama tim belum mengirim hasilnya. Hitungan revisi dan skor tidak ikut naik. Migration `20261229102000`.
- Halaman QC tetap terbuka setelah mengedit, menghapus, atau mengirim revisi. Keterangan otomatis di atas panel dihapus; hanya catatan tambahan yang tampil.
- Revisi pada link Canva menyimpan nomor slide, dengan tombol pindah slide dan daftar slide yang direvisi.
- Foto HEIC bisa dikirim di komentar naskah dan QC.

## 2026-12-29 — Video QC tersimpan di perangkat, pintasan keyboard, blok teks, Creative AI per naskah

- Video QC dari R2 diunduh 4 jalur mendahului posisi putar dan disimpan di perangkat (maks. 1 GB, 7 hari), jadi putar ulang tidak mengunduh lagi. Spasi = putar/jeda, panah kiri/kanan = mundur/maju 5 detik. Halaman di belakang detail QC tidak ikut bergulir (satu scrollbar).
- Memblok teks naskah tidak lagi loncat ke atas saat kursor keluar ke sisi kiri editor.
- Creative AI membuka percakapan naskah yang sedang dibuka, atau mulai baru bila belum ada. Percakapan lama tetap di Riwayat.

## 2026-12-29 — Panel komentar ala IG/TikTok

- Panel kanan naskah dan QC: caption, komentar tanpa kotak, lalu tombol di bawah. Klik komentar menuju bagian yang direvisi, riwayat jadi pop-up, Edit/Hapus di menu "···".
- ACC tidak buntu lagi saat naskah diubah setelah diajukan. Notifikasi revisi naskah cukup sekali saat diajukan ulang (migration `20261229030500`).

## 2026-12-29 — Naskah satu panel kanan

- Komentar, catatan, dan keputusan QC naskah menyatu di satu panel kanan; ukuran komentar diringkas di naskah dan QC. Tombol Creative AI tidak lagi menutupi "Kirim revisi".

## 2026-12-29 — Komentar QC video & desain simpel

- Panel QC bergaya komentar: balas, foto, catatan, ACC per komentar, lalu ACC karya atau Kirim revisi (Minor/Major). Logika anotasi dan rumus skor tidak berubah. Migration `20261229021500`.
- Garis pemisah komentar di halaman naskah diperjelas.

## 2026-12-28 — Komentar naskah simpel dan bisa kirim foto

- Komentar koreksi naskah bergaya YouTube/IG, satu tombol ACC untuk pemberi komentar dan "Sudah saya revisi" untuk penulis. Komentar, balasan, dan diskusi bisa berisi sampai 4 foto; tautan bisa diklik. Migration `20261228074500`.

## 2026-12-24 — To-do otomatis saat jadwal isi KPI

- Senin isi KPI (tiap 4 minggu): semua anggota tim (member + leader) dapat to-do "Isi KPI periode ini". Senin KPI tutor (tiap 2 minggu): Cindy & Dewi "Isi KPI tutor sosmed", Ilham & Reni "Isi KPI tutor marketing". Kategori `Pengingat KPI`, tidak dihitung di ringkasan leader "belum isi to-do". Migration `20261224015337` (sudah diterapkan).
- Link karya (mis. Drive) boleh dipakai di beberapa to-do output asal judul/nama kontennya berbeda; ditolak hanya bila link dan judul sama. Migration `20261224020500` (sudah diterapkan).

## 2026-12-24 — CI: migration reposts Instagram masuk repo

- Migration production `20261211075631_native_instagram_reposts_engagement` (sebelumnya hanya di `supabase/drafts`) masuk folder migrations agar database uji CI punya kolom `reposts`. Tidak diterapkan ulang ke production.

## 2026-12-24 — Hubungkan konten Performa Sosmed ke Kalender

- All Content di Performa Instagram/TikTok: konten yang belum terhubung ke Kalender Konten punya tombol "Hubungkan ke Kalender", banner jumlah yang belum terhubung, dan filter status "Belum terhubung Kalender". Memilih konten kalender mengisi link postingannya; trigger database yang menyambungkan data. Tanpa migration.

## 2026-12-24 — Followers IG satu rumus: masuk − keluar

- Absen, Performa (kartu Followers, Target performance, grafik kumulatif), dan KPI "Pertumbuhan follower" memakai satu rumus (`src/lib/pertumbuhan-follower.ts`): followers masuk − keluar; hari yang belum dirilis Meta (1–2 hari terakhir) memakai selisih total sementara.
- Penarik data Meta kini mengisi `net_growth` saat masuk/keluar tiba; catatan 9–22 Des yang tertinggal 0 diisi ulang. Migration `20261224015459` (sudah diterapkan di produksi).

## 2026-12-24 — KPI likes TikTok memakai total akun

- "Penambahan likes TikTok" dan halaman Performa TikTok memakai penambahan total likes akun, termasuk video lama; likes per video tetap tampil. Migration `20261224012831` (sudah diterapkan).

## 2026-12-23 — Komentar naskah lintas paragraf + kategori koreksi tambahan

- Komentar naskah: teks yang diblok melewati beberapa paragraf ikut tersimpan dan tersorot semua (dulu hanya paragraf pertama). Data lama tetap terbaca.
- Panel QC: Leader/Super Admin bisa menambah kategori koreksi lewat tombol "+". Tabel baru `qc_custom_categories` (migration `20261223050000`, menunggu rilis).

## 2026-12-22 — Riwayat to-do tim

- Bagian riwayat di bawah to-do harian: semua tugas periode urut dari hari pertama, jumlah selesai per anggota dan per hari, dengan filter.

## 2026-12-21 — Pilihan kategori notifikasi

- Sakelar on/off per kategori notifikasi di panel lonceng dan halaman Notifikasi; kategori mati tidak tampil, tidak dihitung, dan tidak berbunyi.

## 14 Des 2026 — Shortcut izin mikrofon Meeting AI

- 2026-12-16: KPI — jenis output To-do mengikuti KPI anggota, to-do request masuk "Request selesai ontime", detail KPI menampilkan bukti. Migration `20261222031200_kpi_request_todo_weight` (menunggu rilis).


## 2026-12-15 — Creative AI

- Quick Chat di semua halaman dashboard, layar penuh, Personal Memory, Temporary Chat, dan Creative AI Management untuk SPV. Jatah setara 10.000 token per hari dan anggaran US$5/bulan ditegakkan di database.

## 2026-12-15 — AI Control Center chart cleanup

- Remove redundant four-stat strip below daily costs chart; retain activity details.

## 2026-12-15 — AI usage reliability (ChatGPT)

- Apply reviewed credit migration in production; align recorded version. Preserve official usage snapshot during provider failures and separate manual balance from unavailable cost baseline. 15-minute shared cooldown.

## 2026-12-15 — AI credit & layout (ChatGPT)

- Center ringkasan dan form, chart biaya harian, saldo manual dari Billing dengan estimasi pengurangan biaya aktual dan peringatan top-up. Limit aplikasi terpisah. Tambah tabel snapshot SPV-only.

## 2026-12-15 — AI Control Center compact (ChatGPT)

- Ringkas halaman menjadi overview biaya resmi, status limit internal, ringkasan penggunaan dan detail on demand. Cache resmi 15 menit dengan refresh manual; durasi transkripsi yang tidak lengkap tidak ditampilkan sebagai nol. Tanpa migration atau perubahan limit.

## 2026-12-15 — AI Control Center (ChatGPT)

- Tambah monitoring OpenAI aktual server-side dan menu Administrasi SPV. Pisahkan log internal dari biaya resmi; saldo prepaid melalui Billing. Pertahankan pengaturan anggaran existing.

## 2026-12-15 — Meeting AI home alignment (ChatGPT)

- Samakan lebar container Mulai Meeting dan riwayat; ringkas hero, pisahkan draft, dan ubah banner menjadi toast sementara. Tambah metadata riwayat yang tersedia tanpa migration.

## 2026-12-15 — Meeting AI focused processing & natural language (ChatGPT)

- Ubah progress native ke CircularProgress bertema dashboard, pisahkan processing dari report, dan perbaiki copy serta prompt analisis tanpa mengubah worker atau data.

## Belum dirilis — Meeting AI final UX & functional polish (15 Desember 2026, Claude Code)

- PIC exact match tersimpan sebagai member ID dan dipakai konsisten oleh timeline, export, dialog Convert, dan project task; analisis ulang tidak menduplikasi tugas. Dialog Convert to Project disederhanakan menjadi satu daftar tugas dengan pemilih anggota beravatar. Native select diganti komponen dashboard dengan pencarian. Jarak antartanggal timeline diperbesar. Prompt bahasa lebih natural. Report lama punya tombol Perbarui laporan.

## 15 Des 2026 — Meeting AI strict simplification & member linking (PR #147, live)

- Report default tiga section (Ringkasan, Timeline & Action Plan, Catatan Penting) seragam di Center Peek, PDF, Markdown, Text; analisis detail dan transkrip menjadi export terpisah. Timeline dan Action Plan digabung dengan avatar dan pemilih anggota. PIC dihubungkan ke member ID lewat exact match unik; fuzzy match hanya saran. Regenerasi analisis mempertahankan tugas yang diedit atau dikonversi.

## 15 Des 2026 — Meeting AI quality & daily timeline (PR #145, live)

- Timeline harian dari Action Plan dan event bertanggal, progres berbasis checkpoint, judul meeting otomatis, konteks anggota scoped, transkrip raw/koreksi terpisah, dialog perekaman ringkas, serta export PDF/Markdown/Text yang konsisten (Codex).
- Lanjutan Claude Code: hash checkpoint worker kompatibel dengan job lama dan edit peserta, deadline terbaca (mis. 17 Des 2026), export/PDF memuat peserta, tautan, dan semua bagian laporan yang terisi, label Indonesia. Typecheck, lint, 719 test, dan build lulus.

- Tambah bantuan kontekstual Mac, Windows, browser, iPhone/iPad, dan Android saat mikrofon ditolak; retry memakai draft yang sama. Desktop 1.3.6 membuka pengaturan OS melalui IPC terbatas ke route Meeting AI. Paket Mac ARM, Mac Intel, dan Windows diterbitkan melalui GitHub Release dengan pemeriksaan SHA-256 pada pembaruan aplikasi.

## 14 Des 2026 — Izin mikrofon Meeting AI (PR #141)

- Perbaiki header website dan handler aplikasi desktop yang menyebabkan “Permission denied” saat mulai rekam. Website production READY; aplikasi desktop Mac lokal 1.3.5 mencapai status “Sedang merekam”. Koreksi tambahan menangani pemeriksaan Electron dengan tipe media kosong tanpa membuka akses kamera. Distribusi installer desktop ke perangkat lain masih terbuka.

## 14 Des 2026 — Upload M4A production (PR #138/#139)

- Picker menerima audio, MIME M4A dinormalisasi, upload kecil memakai Storage standar, upload besar memakai TUS, dan audio browser-decodable dikonversi ke WAV. Worker menerima manifest M4A/MPGA. Production smoke M4A sintetis menyelesaikan transkrip OpenAI, analisis, dan satu action. Perbaikan lanjutan membulatkan detik usage dan menghapus pesan error job setelah retry berhasil.

## 14 Des 2026 — Meeting AI visual correction released (PR #136)

- Atas instruksi owner, PR #136 merged ke `main` (`b0677e6`); Vercel Production READY. CI kode, keamanan, Semgrep, dan Preview lulus. Local SPV browser smoke membuka landing, consent rekam, report, menu, Ask AI, edit transkrip, dan editor tugas tanpa mutasi data. Production QA-only redirect ke QC; test visual SPV production masih perlu sesi owner. Tidak ada migration/API/worker/AI baru.

## 14 Des 2026 — Meeting AI visual QC correction (lokal, belum rilis)

- Setelah owner menolak visual production PR #134/#135, panel landing diganti fokus terpusat dengan tombol “Mulai Rekam” lebar. Report reading mode mempertahankan Center Peek/Editor Naskah; Action Plan menampilkan tugas, PIC, deadline; edit tugas, Ask AI, dan edit transkrip dipindah ke menu/dialog.
- Hanya presentasi `workspace.tsx` berubah. Typecheck, `git diff --check`, dan preview lokal SPV lulus; report sintetis existing serta editor kontekstual dibuka. Mobile 390px tanpa overflow halaman/dialog. Menunggu ACC visual owner; belum push/merge/deploy.

- 2026-12-14: Follow-up Meeting AI menampilkan status/deadline/dependensi aktual dan saran PIC dari peserta, job title, serta pekerjaan terlihat. Brief menambah laporan dan pekerjaan terlambat yang boleh diakses; Ask AI memvalidasi kutipan sumber. Browser recovery IndexedDB lulus setelah reload dan selective cleanup; worker melanjutkan dari checkpoint setelah lease disimulasikan kedaluwarsa. TUS lokal menguji progress dan download privat. Retry OpenAI dalam invokasi Vercel dibatasi satu percobaan agar tidak melewati 60 detik. Kontrak capability provider, estimasi harga configurable, monthly usage UI, dan retensi audio opsional default nonaktif ditambahkan.
- 2026-12-13: Supabase lokal E2E lulus Auth, RLS, Storage privat, OpenAI dua potongan, analisis bertahap, usage, To-do dan project conversion. Chrome headless membagi audio 12 menit menjadi dua WAV aman. Belum ada migration/deploy production.
- 2026-12-13: Tambah leased Meeting AI job queue, worker dengan checkpoint dan retry, saran project terstruktur, serta panduan aktivasi Supabase Cron hanya setelah staging terisolasi.
- 2026-12-13: Tambah uji shared AI budget dan koreksi nullability migration sebelum penerapan hosted; local RLS suite lulus.
- 2026-12-13: Local RLS suite now covers normalized duplicate project task and To-do titles; full local Supabase remains unavailable because Colima VM image download stalled.
- 2026-12-13: Shared server-side AI, Deep Insight Vercel enablement, key existing dan budget $5 khusus Preview branch; real API audio diarization dan model teks existing terverifikasi. TUS progress/resume, duplicate guard, dan workload hint ditambahkan. Staging cloud dan release production tetap tertahan.
- 2026-12-13: PR draft #123 dan Vercel preview Meeting AI READY; seluruh pemeriksaan PR lulus. Migration dan secret/budget belum diterapkan, jadi belum siap rilis.
- 2026-12-13: Meeting AI workspace, schema/RLS, OpenAI server service, konversi project/to-do, dan uji lokal pada branch `codex/meeting-ai`; belum dirilis.
- 2026-12-13: Ubah otoritas desain menjadi Dynamic Design Authority — Production First; pertahankan protokol memori dan keamanan. Meeting AI dimulai pada branch terpisah.
# Catatan Perubahan (Changelog)

Format: tanggal, lalu ringkasan per bagian dan siapa yang mengerjakan.

## 14 Des 2026 — Meeting AI UX production release (Codex, PR #134)

- PR #134 merged ke `main` (`3acbc61`), deployment Production READY. CI kode, keamanan, Semgrep, Preview, 706 unit tests lokal, RLS, typecheck, lint, dan build lulus. Worker dan budget guard existing tetap aktif; tidak ada migration baru. Browser lokal SPV membuka laporan existing; QA-only production tetap diarahkan ke QC. Rekaman/transkripsi baru pada versi UX dan visual QC production belum diverifikasi.

## 14 Des 2026 — Meeting AI UX simplification preview (Codex)

- Setelah preview lokal dan pemeriksaan teknis lulus, owner meminta merge langsung ke `main` agar dapat memakai versi UX; release melalui PR sedang berjalan. Visual QC tambahan pada versi baru belum tercatat.
- Setelah visual QC owner, workspace Meeting AI disederhanakan menjadi rekam, upload, catatan, dan recent meetings. Perekaman memakai tampilan fokus, upload otomatis memulai transkripsi dan worker menjadwalkan analisis, laporan menggunakan Center Peek/Editor Naskah, action plan tampil ringkas, dan konversi pindah ke dialog review. Backend, RLS, budget, serta data production tidak dimigrasi ulang. Local preview siap di port 3100; typecheck, lint, tes Meeting AI dan build lulus; visual QC owner atas versi baru menunggu.

## 14 Des 2026 — Meeting AI production activation (Codex, PR #123)

- PR #123 merged ke `main` (`2e7c5b0`); deployment Production READY. Dua migration Meeting additive, server env Sensitive, database gate $5/bulan, dan worker Supabase Cron aktif. Analisis OpenAI nyata pada meeting sintetis privat selesai dengan satu action tanpa PIC rekaan dan satu usage event sukses. Audio/transkripsi serta konversi lulus lokal; uji browser production dan visual QC owner belum lengkap.

## 14 Des 2026 — Meeting AI integrasi ke AI core (Codex, PR #123)

- Merge `origin/main` terbaru ke branch Meeting tanpa mengubah Deep Insight yang sudah live. Meeting AI memakai transport OpenAI internal dan ledger/budget `ai_*` bersama; migrasi Meeting duplikat dihapus sebelum production. Migration additive baru memulai fitur disabled dengan budget $5/bulan, rate guard, dan metadata penggunaan per meeting.
- Local RLS suite, 688 unit tests, typecheck, dan production build lulus. Vercel Production disiapkan dengan budget $5 serta flag Meeting AI/background nonaktif. Owner melewati konfirmasi backup; service-role key Sensitive terverifikasi. Kedua migration Meeting AI diterapkan production dengan fitur disabled. API dan worker memeriksa saklar database sebelum memproses; merge, deployment, dan smoke test masih terbuka.

## 13 Des 2026 — Deep Insight OpenAI online & layanan AI terpusat (Claude Code, `claude/openai-deep-insight-prod`)

- Pembatas local-only Deep Insight (file kuota di folder Mac) diganti layanan server `src/lib/ai/*` dengan ledger database: saklar, cache bersama per scope, cegah request ganda, rate limit per user, kuota/anggaran bulanan, pencatatan token dan biaya estimasi.
- Akses sesuai keputusan owner 13 Des: SPV (divisi) dan Leader Sosmed (tim sendiri); Staff tetap Smart Insight. Halaman SPV baru `/preview-dashboard/ai-usage` untuk pengaturan dan monitoring.
- Migration `20261213083540_ai_core_usage_cache.sql` (additive) lulus uji rollback, lalu diterapkan di production setelah ACC owner.
- PR #124 masuk `main` (`ba3f8eb`) dan terbit di production. Uji SPV: analisis OpenAI aktual berhasil, klik ulang memakai cache, key tidak terlihat di browser, halaman Penggunaan AI menampilkan biaya dan pemakaian.

## 11 Des 2026 — Rekonsiliasi memori proyek (Codex)

- Audit `origin/main` menemukan PR #104 (`c473167`) sudah mengintegrasikan pekerjaan komentar QC yang sebelumnya tercatat terbuka. Atas keterangan owner, checkpoint QC lama ditandai obsolete dan dikeluarkan dari pekerjaan aktif; status migration environment tidak disimpulkan dari Git.
- `AGENTS.md` menegaskan verifikasi `main` dan environment aktual sebelum handover, koordinasi kerja paralel, checkpoint berkala, serta pemeriksaan sesuai risiko. `PROJECT_STATE.md`, `TASK_QUEUE.md`, dan `HANDOVER.md` diringkas. Adapter Claude Code dan Antigravity tetap merujuk ke satu sumber aturan.
- Perubahan hanya dokumentasi; tidak ada aplikasi, database, KPI, UI, atau deployment manual yang diubah.
- PR #106 (`b63bff4`) dan checkpoint #107 (`806b7c0`) masuk `main`. Guard Vercel menjalankan build #106 karena perubahan aplikasi agent lain sejak deployment sukses terakhir; build #106 READY. Build duplikat #107 yang mulai saat #106 masih berjalan dibatalkan. Aturan antrean deployment ditambahkan tanpa mengubah allowlist.

## 11 Des 2026 — Integrasi memori proyek ke GitHub `main` (Codex)

- PR #97 mengintegrasikan delapan file aturan/dokumentasi pada commit `e9626f4`; kedelapannya dibaca ulang langsung dari GitHub. Perubahan source aplikasi, migration, dependency, dan konfigurasi aplikasi tidak terbawa.
- Vercel membatalkan deployment untuk commit dokumentasi itu karena Ignored Build Step exit 0; log menyatakan hanya dokumen memori yang berubah. Production build terakhir tetap commit script guard `428fa572`; auto-deploy tetap aktif.
- CI RLS PR #95 dan #97 gagal pada migration `20261210072122_script_mentions.sql` yang tidak diubah. Status ini dicatat terpisah; tidak ada migration/database yang dijalankan oleh pekerjaan memori proyek.

## 11 Des 2026 — Vercel Ignored Build Step untuk memori proyek (Codex)

- Script `scripts/vercel-ignore-memory-docs.mjs` masuk `main` melalui PR #95 (`428fa572`). Setting Ignored Build Step project `creative-dashboard` memakai `node scripts/vercel-ignore-memory-docs.mjs`; auto-deploy tetap aktif.
- Aturan hanya melewati build bila diff sejak deployment sukses terakhir terverifikasi dan seluruh path termasuk delapan file aturan/dokumentasi memori yang disebut di `DECISIONS.md`. Jika SHA/diff tidak tersedia atau ada perubahan lain, build tetap berjalan. Sebelas fixture lokal lulus.
- Build production untuk perubahan script READY. CI PR gagal dua kali pada migration RLS lama yang tidak diubah; keamanan, Semgrep, dan preview Vercel lulus. Tidak ada perubahan fitur, database, KPI, atau tampilan.

## 10 Des 2026 — Kompatibilitas Codex, Claude Code, Antigravity (Codex, `codex/project-memory`)

- Menambahkan adapter `CLAUDE.md` dan aturan workspace `.agents/rules/project-memory.md` yang merujuk ke satu sumber aturan `AGENTS.md`, sesuai format native masing-masing agent.
- `AGENTS.md` kini mewajibkan checkpoint otomatis tiap subtask atau paling lambat 30 menit kerja aktif, dengan isi progress, kode, migration/environment, pengujian, blocker, risiko, dan langkah berikutnya. `HANDOVER.md`, `PROJECT_STATE.md`, `TASK_QUEUE.md`, dan `DECISIONS.md` diselaraskan.
- Tidak ada perubahan aplikasi, database, KPI, UI, atau deployment production.

## 10 Des 2026 — Memori proyek dan handover lintas agent (Codex, branch `codex/project-memory`)

- `AGENTS.md` menambahkan checkpoint, recovery, koordinasi file, dan proteksi production untuk seluruh coding agent. `DECISIONS.md`, `PROJECT_STATE.md`, `TASK_QUEUE.md`, dan `HANDOVER.md` dibuat sebagai konteks bersama; `docs/redesign/HANDOVER.md` tetap menjadi arsip fase desain.
- Audit menemukan checkout `codex/rebranding` memiliki perubahan aplikasi yang belum di-commit. Dokumentasi dikerjakan di worktree dan feature branch terpisah, dengan checkpoint `a589059` dan `6028b32`. Status database/deployment yang tidak dapat diperiksa ditandai belum diverifikasi.
- Tidak ada perubahan fitur, KPI, UI, database, atau deployment. Pemeriksaan dokumentasi dicatat di `HANDOVER.md`.

## 1 Des 2026 — Durasi & completion rate TikTok, jam tayang WIB (database production, Owner SETUJU #1-#3)

- **Pak Slamet (Database)**: migration `0023_tiktok_durasi_completion.sql` (hanya menambah): kolom `social_posts.duration_seconds` dan `social_posts.completion_rate` (kosong = belum ada data, bukan 0) dan `ingest_metricool` menyimpan keduanya. Sudah terpasang di production.
- **Pakdhe Karjo (DevOps)**: tugas terjadwal Metricool 07.13 WIB menarik TKPO06 (durasi) dan TKPO13 (completion rate). Jam postingan Metricool dibaca sebagai UTC (sebelumnya dianggap WIB, sehingga jam tayang IG dan TikTok tersimpan 7 jam lebih awal).
- **Perbaikan data**: jam tayang 9 postingan lama (6 IG, 3 TikTok, 9-15 Nov) ditambah 7 jam; dicocokkan dengan waktu di ID postingan. Postingan 16 hari terakhir terkoreksi oleh tarikan harian.
- Per 1 Des 2026 Metricool belum mengisi completion rate untuk satu video pun; durasi terisi untuk semua video.
- **Pak Slamet (Database), pencegahan (SETUJU #4)**: migration `0024_penjaga_jam_tayang.sql`. `ingest_metricool` mencocokkan jam tayang dengan waktu yang tertanam di ID postingan (fungsi `social_post_id_time`); selisih lebih dari 2 jam = postingan tidak disimpan dan dihitung `ditolak_jam`. Laporan harian menulis "PERLU DICEK" bila ada yang ditolak.
- Tidak ada perubahan tampilan dan hitungan KPI.

## 25 Nov 2026 (bagian 2) — Grafik tambahan & angka kosong TikTok (branch, menunggu SETUJU untuk produksi)

- **Mbak Ayu (Frontend)**: hari yang dikirim Metricool sebagai "0 masuk, 0 keluar" tanpa total follower kini dianggap belum ada datanya (sebelumnya tertulis 0 di halaman TikTok).
- **Mbak Sekar (UI/UX Designer) + Mbak Ayu (Frontend)**: lima grafik baru: waktu posting (hari dan jam), story dibanding followers masuk (Instagram), konten paling sering dan paling jarang dibagikan/disimpan, capaian per PIC, followers terkumpul dibanding garis target.
- Tidak ada perubahan database dan tidak ada perubahan hitungan KPI Scorecard.

## 25 Nov 2026 — Redesign halaman Performa Instagram & TikTok (dirilis ke produksi, commit `add5b2b`, PR #14)

- **Mbak Sekar (UI/UX Designer) + Mbak Ayu (Frontend)**: grafik selebar kartu; grafik garis followers masuk vs keluar; ringkasan angka terbaru, selisih harian, laju terhadap target, dan insight yang dihitung dari data; kontras warna dipertegas di halaman Performa; menu lompat antar bagian; daftar konten berupa kartu dengan thumbnail dan judul, judul kolom berbentuk pil yang bisa diurutkan, saringan format/status, dan pencarian.
- **Perbaikan data**: grafik lama memakai angka karangan (rincian follower dari rumus, hari kosong diisi, teks "AI Generated" tetap) dan angka cadangan follower yang ditulis di kode. Semua dihapus; data yang belum ada ditampilkan "–".
- **Mas Joko (Backend) + Pak Slamet (Database)**: migration `0018_performa_lengkap.sql` (hanya menambah): kolom `thumbnail_url`, `avg_watch_seconds`, `skip_rate`; tabel `social_daily` dan `social_audience` (RLS, baca saja); `ingest_metricool` versi baru yang tetap menerima bentuk lama; hak anon pada `social_post_key` dicabut. Dipasang ke staging lalu produksi (setelah disetujui Owner). Data follower Instagram 10–15 Nov dilengkapi di produksi.
- **Pemeriksaan**: uji unit, cek tipe, lint, uji RLS, build; halaman uji terpisah (bukan aplikasi dengan login) diklik di lebar 360–1440px.

## 24 Nov 2026 (sore, bagian 6) — QC revisi 2 lapis, nilai revisi, penanda di pratinjau Drive

- **Mas Joko (Backend)**: migration `0013_qc_revisi.sql` (tabel `qc_items`, `qc_rounds`; fungsi `qc_submit`, `qc_resubmit`, `qc_review`, `qc_forward`, `qc_leader_options`). Semua perubahan lewat fungsi; tabel hanya bisa dibaca. Notifikasi dibuat di dalam fungsi.
- **Alur**: tim mengajukan (putaran 1), leader ACC / Minta Revisi (Minor atau Major dipilih leader tiap putaran) / Tolak. Tim kirim link baru di card yang sama sampai ACC. Setelah ACC leader, leader boleh meneruskan ke SPV; siklus mengulang dari putaran 1 di lapis SPV.
- **Nilai revisi** (rumus qc-dashboard): No Revisi 1, Minor 0,5, Major 0. Dihitung dari lapis leader; hasil lapis SPV dicatat terpisah. Jenis project = revisi terberat; ACC putaran 1 = No Revisi.
- **KPI**: indikator "Akurasi revisi" dan "Penurunan major revision" diubah ke semi-otomatis (`supabase/seed/kpi_qc_semi_otomatis.sql`) dan terisi dari nilai revisi.
- **Mbak Sekar (UI/UX Designer)**: form QC baru; kontras hijau mode terang (`emerald-700`); perbaikan `border-line/NN` yang tidak menghasilkan garis.
- **Penanda koreksi**: pratinjau file Google Drive (gambar dan video) disematkan lewat `/preview`, dengan pin atau kotak di atasnya; waktu video diketik manual. CSP ditambah `frame-src https://drive.google.com`. Hanya link file Drive; folder dan situs lain dibuka lewat tombol.
- **Mbah Joko (DevOps)**: migration dipasang ke staging lalu produksi.

## 24 Nov 2026 (sore, bagian 5) — Scorecard Tabel Biasa, Proporsi Kartu Hero, & Phase 5 Performa Konten

- **Scorecard KPI Format Tabel Biasa**: Tampilan indikator diubah kembali dari grid kartu menjadi tabel standar yang rapi dan mudah dibaca:
  - Kolom lengkap: Nomor (`#`), `Indikator` (Nama, Bobot, Sumber, Arah, Usulan Otomatis), `Target`, `Realisasi` (bisa diisi manual), `Skor` (angka + bar progress), `Keterangan` (catatan manual + link bukti yang bisa diisi), `Status`, dan `Aksi`.
  - Input Realisasi & Keterangan: Pengguna dapat mengisi nilai capaian, catatan manual, dan link bukti secara langsung dan mengajukannya dalam sekali klik.
  - Footer tabel menyajikan ringkasan total bobot, jumlah terisi, skor total periode, dan grade akhir.
- **Kartu Hero Scorecard Proporsional**: Angka pada kartu `Terisi (7/7)`, `Valid (7/7)`, dan `Total Bobot (100%)` diperbesar secara proporsional (`text-4xl sm:text-5xl font-black`) sehingga sejajar dan seimbang dengan kartu Skor KPI utama di sisi kiri.
- **Phase 5 (Performa Konten) Selesai Dibangun**:
  - Migrasi `0012_content_metrics.sql`: Tabel `content_metrics` (views, reach, likes, komentar, shares, saves, watch time, 3s hook retention, hitung otomatis ER %, deteksi konten viral) dan `follower_metrics` (pelacak follower harian per platform). RLS dan audit log lengkap.
  - Halaman `/performa`: Dashboard komprehensif metrik konten sosial media dengan kartu ringkasan (Total Views, Rata-rata ER, Konten Viral, Follower Aktif), filter platform (Semua, Instagram, TikTok, YouTube), tabel capaian per konten, modal input/ubah metrik manual, serta modal pencatatan follower.
  - Integrasi KPI Otomatis: `src/lib/kpi-otomatis.ts` kini otomatis mengusulkan angka capaian untuk indikator performa konten (konten viral, postingan IG dengan ER ≥ 4%, visual impact save + share ≥ 30, hook retention ≥ 30%, pertumbuhan follower, dan rata-rata views).
  - Pengujian: 193 unit test lulus (100%), typecheck 100% lulus, dan build Next.js lulus tanpa error.

## 24 Nov 2026 (sore, bagian 4) — Leaderboard bergaya kaca (contoh untuk dicek Owner)

- Leaderboard dirombak mengacu ke dashboard QC: kartu kaca (glass) di atas latar lembut, ringkasan 4 angka besar, podium juara 1-3 dengan foto, daftar peringkat berbatang skor + grade, dan grafik rata-rata per tim. Tema terang/gelap tetap.
- Utility baru `.glass` / `.ambient` di globals.css (token terang & gelap). Belum dipakai di halaman lain; menunggu persetujuan Owner untuk diterapkan ke semua halaman.
- Perbaikan: peringkat dengan skor sama berantai kini benar.

## 24 Nov 2026 (sore, bagian 3) — Indikator otomatis

- Scorecard menampilkan angka usulan otomatis (`src/lib/kpi-otomatis.ts`) dari To-do, Project, dan Laporan Harian: daily report (jumlah hari kirim), kedisiplinan/penyelesaian project (Intime 1, Ontime 0,5, Overtime 0), request selesai ontime, ide/trend baru, dan "dealdone" per jenis output (selesai + disetujui leader). Angka terisi di kolom realisasi; pemilik menekan Ajukan, leader memvalidasi. Indikator yang bergantung pada performa konten/Instagram/kalender tetap manual (menunggu Fase 5).
- 8 tes baru (total 188).

## 24 Nov 2026 (sore, bagian 2) — Validasi, Leaderboard, Panduan, Rapor

- Validasi KPI (/validasi): antrean realisasi yang menunggu, validasi atau tolak dengan alasan; leader tidak memvalidasi miliknya sendiri. Anggota dialihkan ke Scorecard.
- Leaderboard: peringkat dari realisasi yang sudah valid saja; yang dilihat mengikuti hak akses (anggota hanya dirinya, leader timnya, Bayu semua).
- Panduan KPI: penjelasan rumus, grade, ketepatan waktu, alur, dan status.
- Rapor KPI (/scorecard/rapor): halaman cetak dengan tombol Cetak / Simpan PDF (lewat browser), hanya realisasi valid.
- Menu: Scorecard, Leaderboard, Panduan, Validasi tidak lagi "segera hadir"; Scorecard kini bisa dibuka semua role.
- Tes: 4 tes peringkat (vitest, total 180) dan 17 tes RLS realisasi KPI oleh Pak Wiryo (total 284 tes RLS, 0 gagal, di database lokal).

## 24 Nov 2026 (sore) — Realisasi KPI dan Scorecard, perbaikan lint

- Database produksi: migrasi 0011 `kpi_realisasi` (nilai, bukti, status draft/diajukan/valid/ditolak, audit, RLS). Hanya menambah tabel baru; data lama tidak diubah. Penjaga trigger: anggota hanya bisa mengajukan, validasi hanya leader tim atau Bayu, tidak boleh memvalidasi data sendiri (kecuali Bayu).
- Halaman KPI Scorecard (/scorecard): ringkasan skor KPI + grade, isi realisasi + link bukti, validasi oleh leader/Bayu. Memakai mesin skor `skor.ts`. Sumber otomatis/semi-otomatis belum terhubung, semua diisi manual dulu. Belum diuji manual di aplikasi sungguhan.
- Lint CI diperbaiki: memakai konfigurasi flat bawaan eslint-config-next 16 (crash "circular structure" hilang). Dua aturan React Compiler baru dijadikan peringatan karena kode lama belum dirapikan (18 peringatan, 0 error).
- Staging dan Preview tidak dipakai; keputusan Owner: langsung ke produksi.

## 24 Nov 2026 (siang) — To-do untuk diisi, awal Phase 6

- To-do: tanpa strip dashboard dan insight (halaman ini untuk mengisi). Kolom Tugas kini paling kiri setelah centang. Tombol "Tambah tugas" di bawah tabel; baris input muncul saat ditekan.
- Phase 6 langkah 1: mesin skor KPI `src/lib/skor.ts` (rumus BLUEPRINT bagian 4, grade, ketepatan waktu) dengan tes, termasuk kasus Reni. Belum terhubung ke database atau halaman.
- Kedisiplinan project di Target Mingguan kini memakai aturan KPI (H-2 = 1, H-1 = 0,5, H-0 = 0), bukan sekadar "selesai sebelum deadline".

## 24 Nov 2026 — To-do Bayu, Target Mingguan seragam, strip KPI dan insight (branch, menunggu SETUJU Owner)

Permintaan Owner. Dikerjakan Mbak Ayu (Frontend) dan Mas Joko (logika insight). Belum masuk main.
- To-do: Bayu (super admin) kini punya To-do sendiri, urutan pertama dan pilihan awal. Tidak ada perubahan database: aturan akses sudah mengizinkan. To-do Bayu tidak ikut hitungan disiplin tim dan tidak muncul di Aktivitas terbaru.
- Project di To-do dan Target Mingguan memang sudah satu tabel. Kini juga satu nama ("Target Mingguan"), satu komponen papan, dan angka ringkasan yang sama. Di To-do ada tautan "Buka halaman lengkap" ke orang yang sama.
- Laporan Tim: strip angka, insight, tabel per anggota, tren, dan kalender disiplin di atas rekap harian.
- To-do, Target Mingguan, Target KPI: strip angka dan insight di bagian atas. Aturan insight ada di `src/lib/insight.ts` (35 tes baru).

## 23 Nov 2026 — Perbaikan pembaruan paket (Dependabot)

Dikerjakan DevOps (pipeline & deploy), diuji QA.
- Main sempat tidak bisa menginstal paket: `@mantine/core` 9 ikut ter-merge tanpa `@mantine/hooks` 9, dan Mantine 9 gagal build di Next 15 (butuh React 19.2 penuh). Mantine dikembalikan ke versi 8.
- `lucide-react` 0.460 → 1.74 (lolos typecheck, lint, 106 tes, build).
- TypeScript 7 ditolak: merusak build dan lint di Next 15. Tetap di 5.x.
- Dependabot kini mengabaikan major `@mantine/*` dan `typescript` sampai Next dinaikkan.

## 21 Nov 2026 — Login cepat (mode uji)

Permintaan Owner: login tanpa password untuk memudahkan uji, dan ganti pengguna dengan satu klik.
Dikerjakan Mas Joko (Backend), Mbak Ayu (Frontend), ditinjau Pak Harjo (Keamanan).
- Halaman login menampilkan kartu nama per kelompok; klik = masuk. Tombol "Ganti pengguna" di menu samping/HP.
- Mati total bila env tidak diisi; di Production Vercel butuh `QUICK_LOGIN_ALLOW_PRODUCTION=true`. Banner kuning "MODE UJI" saat menyala.
- Memakai 10 akun yang sudah ada dan satu password bersama (server saja); skrip `supabase/uji/atur_password_login_cepat.sql` (dijalankan manual) menyamakannya. Email tidak ada di repo (env `QUICK_LOGIN_ACCOUNTS`).
- Panduan menyalakan, mematikan, dan memulihkan: SETUP.md bagian 11.

## 21 Nov 2026 — Perbaikan hasil inspeksi

Tindak lanjut dari laporan inspeksi 21 Nov 2026. Koordinator: **Pak Jatmiko** (Lead / koordinator tim).

### Database — Pak Slamet (Database & keamanan data)
- Laporan harian tidak bisa dipalsukan (isi to-do dan status tepat waktu dikunci server).
- `team_id` dikunci: pengguna tidak bisa memindahkan datanya ke tim lain.
- Cap waktu (waktu kirim, waktu selesai) diisi oleh server, bukan oleh browser.
- Status ACC otomatis di-reset bila item yang sudah disetujui diedit.
- PIC divalidasi (harus anggota yang sah untuk tim/konten tersebut).
- Target KPI milik leader hanya bisa diubah Bayu.
- Reset password oleh Bayu ikut mengeluarkan semua sesi login akun tersebut.
- Bucket Storage baru `konten` bersifat **privat** (bucket `uploads` tetap publik untuk avatar).
- Validasi data di database (panjang teks, rentang angka, format).
- Index tambahan untuk mempercepat halaman yang sering dibuka.
- Pendaftaran akun bebas (signup) dimatikan.
- Semua lewat migrasi baru `0010` (menunggu persetujuan Bayu sebelum dijalankan di produksi).

### Backend — Mas Joko (Backend / server)
- Header keamanan HTTP di semua halaman.
- Batas percobaan login (rate limit).
- Validasi input dengan zod sebelum disimpan.
- Pesan error yang ramah (tanpa detail teknis bocor ke pengguna).
- Gambar konten privat dibuka lewat link sementara.
- ESLint (`npm run lint`) dan uji unit Vitest (`npm test`).

### Frontend — tim Frontend (tampilan)
- To-do nyaman dipakai di HP.
- Tampilan loading dan error di setiap halaman.
- Peringatan bentrok bila dua orang mengedit item yang sama.
- Board Target Mingguan di HP: menu "Pindah ke…".
- Pesan jelas saat simpan gagal.
- Aksesibilitas (label, fokus keyboard) dan kontras warna diperbaiki.
- Design system: warna, huruf, dan komponen dirapikan agar konsisten.

### DevOps & Dokumentasi — Pakdhe Karjo (DevOps) & Mbak Ningsih (Dokumentasi)
- CI lengkap: typecheck, lint, test, uji RLS, build; pemindaian keamanan Gitleaks, npm audit,
  Semgrep; jadwal malam; action dikunci ke SHA; hak token minimal.
- Dependabot: update paket npm dan GitHub Actions tiap minggu.
- Backup mingguan: dump database **terenkripsi** (GPG AES256) dan diverifikasi, backup file
  gambar (`uploads`, `konten`), Issue otomatis bila backup gagal.
- Dokumen: staging, daftar secret backup, restore & rollback, latihan restore bulanan,
  perlindungan branch `main`, setelan keamanan Supabase (SETUP.md); README diperbarui;
  template Pull Request dan CODEOWNERS.

- 2026-12-11: To-do — panel verifikasi duplikat dihapus; guard penyelesaian output baru memerlukan link valid dan menolak duplikat. Migration production `20261211070633_todo_future_output_guard`; data lama tetap utuh.

- 2026-12-11: Hapus panel ACC To-do dan hentikan permintaan ACC manual baru; migration `20261211072150_todo_skip_new_manual_approval`. Perbaikan urutan migrasi pada CI lokal, tanpa perubahan fitur QA.
