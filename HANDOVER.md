# Handover operasional terkini

## Checkpoint — Meeting AI quality & daily timeline (15 Desember 2026, 08.35 WIB, Claude Code mengambil alih dari Codex)

- **Konteks:** Codex mencapai usage limit; Claude Code (Pak Jatmiko) mengambil alih worktree `/Users/bayuaji/.codex/worktrees/meeting-ai/Dashboard` (gitdir `.git/worktrees/Dashboard7`), branch `codex/meeting-ai-quality-timeline`, HEAD `e420112` (= PR #144 di `main`). Tidak ada aktivitas Codex setelah 08.15 WIB. **Semua perubahan masih uncommitted** (13 file modified, 12 untracked di `src/`, `supabase/`, `tests/`); sengaja tidak di-commit dari sandbox karena git di sandbox tidak bisa menghapus lock file dan repo utama sudah punya lock basi (`packed-refs.lock`, `refs/stash.lock`, `objects/maintenance.lock`, `worktrees/w3/*.lock`) milik worktree lain. Commit dari Mac setelah ACC visual. `desktop/dist/` adalah paket build desktop, jangan di-commit.
- **Sudah ada dari Codex (terverifikasi di source):** Timeline harian (`src/lib/meeting-ai/timeline.ts`, `src/components/meeting-ai/timeline-section.tsx`), PIC ambigu hanya label "(konfirmasi)" dan `pic_id` hanya untuk kecocokan unik scoped (`pic-match.ts`, `context.ts`), WIB (`datetime.ts`), progres dari checkpoint job (`processing-progress.ts`, kolom `progress_completed/total`), judul otomatis hanya mengganti "Meeting baru" (`title.ts`), transkrip raw vs `transcript_normalized`, prompt notulen ringkas, dialog "Izin merekam" ringkas, urutan Ringkasan → Timeline → sisa laporan → Action Plan, PDF A4 putih (`[id]/print/print.css`), export Markdown/Text/Transkrip terpisah, tombol "Mulai Rekam" besar terpusat, aksi sekunder di menu ⋯.
- **Ditambahkan Claude Code:** (1) hash checkpoint worker kembali kompatibel: transkripsi tidak lagi memasukkan konteks anggota (edit peserta tidak menggagalkan job), analisis memakai hash lama bila `transcript_normalized` kosong; (2) konteks anggota ditaruh di depan prompt transkripsi agar tidak terpotong `slice(0,1000)`; (3) deadline tampil "17 Des 2026" di Action Plan, PDF, export (`formatDeadline`); (4) export Markdown/Text dan PDF memuat Peserta, Tautan, Poin diskusi, Isu terbuka, Rekomendasi AI, Ide bila tidak kosong; (5) label Indonesia: "Meeting terbaru", "Transkrip lengkap", "Mikrofon", "Edit detail".
- **Verifikasi 15 Des (salinan Linux di sandbox, node_modules terpisah):** `tsc --noEmit` lulus; ESLint file Meeting AI 0 error, 3 warning lama dari `main`; `vitest run` 719/719 lulus (91 file, termasuk 7 test `meeting-ai-report-quality`); `next build` lulus. Build Mac Codex 08.15 juga lulus (sebelum perubahan Claude). **Belum dijalankan:** `npm run test:rls` (butuh Supabase lokal/Docker di Mac), PDF aktual dari versi terbaru, visual QC.
- **Database production (dibaca 08.30 WIB, tanpa perubahan):** migration terakhir `20261214011814`; `20261214153000_meeting_ai_normalized_transcript` **belum diterapkan**; kolom `transcript_normalized`, `progress_completed`, `progress_total` belum ada; 0 job aktif. Migration additive dan aman untuk kode production lama.
- **Urutan release wajib:** terapkan migration `20261214153000` ke production **sebelum** merge/deploy kode ini, karena worker dan dialog Edit detail/transkrip membaca/menulis kolom baru. Lalu PR → CI → merge → satu deployment → smoke singkat (1 audio pendek akun SPV).
- **Local preview:** belum berjalan (tidak ada server di port 3001/3100). Owner menjalankan `cd "/Users/bayuaji/.codex/worktrees/meeting-ai/Dashboard" && npm run dev -- -p 3100`, lalu buka `http://localhost:3100/preview-dashboard/meeting-ai`. Preview memakai database production; sebelum migration diterapkan, **Simpan detail/transkrip akan gagal** (kolom belum ada) dan progres persen hanya estimasi tahap. Baca report, menu, PDF, export aman.
- **Langkah berikutnya:** ACC visual owner (desktop/mobile 390px, light/dark, PDF dari dark mode) → commit di Mac → `npm run test:rls` → migration production → PR/CI → merge → deploy sekali → smoke. **Jangan:** reset/stash worktree ini, menebak PIC, menerapkan ulang migration lama, deploy sebelum ACC.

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
