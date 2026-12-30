# Keputusan permanen

## Revisi susulan dan keterangan panel QC — 30 Desember 2026
- Keputusan owner: revisi yang kelewat boleh ditambah setelah dikirim dan menempel di putaran yang sama, jadi tidak menambah hitungan revisi. Panel QC tidak menampilkan kalimat otomatis; hanya catatan yang ditulis orang.

## Panel komentar dan notifikasi revisi — 29 Desember 2026
- Keputusan owner: panel komentar memakai pembagian IG/TikTok (caption, komentar, tombol) tanpa kotak per elemen. Notifikasi revisi naskah dikirim saat diajukan ulang, bukan per komentar.

## Komentar QC video & desain — 29 Desember 2026
- Keputusan owner: tampilan komentar QC mengikuti naskah; "Tolak Karya" tidak dipakai lagi; logika anotasi tidak boleh ikut berubah. ACC per komentar hanya penanda, tidak memengaruhi keputusan karya atau skor. Catatan bukan poin revisi.

## Komentar koreksi naskah — 28 Desember 2026
- Keputusan owner: tidak ada tombol "Minta revisi" di komentar, karena komentar memang berarti revisi; cukup ACC. Balasan pemberi komentar pada revisi yang sudah diajukan mengembalikan status ke "Belum direvisi". Hitungan revisi KPI tetap hanya dari "Minta Revisi" di panel QC.

## KPI likes TikTok — 24 Desember 2026
- Keputusan owner: "Penambahan likes TikTok" dihitung dari penambahan total likes akun (Metricool TKEV13, semua video termasuk lama), bukan jumlah likes per video. Likes per video tetap disimpan dan ditampilkan sebagai rincian. Berlaku mulai periode 8 Des 2026.

## KPI request dan jenis output — 16 Desember 2026
- Keputusan owner: to-do request (output Konten/Naskah Request, atau kategori Request dengan jenis output) dihitung tepat waktu bila selesai 100% dan punya link karya valid, tanpa deadline. Request induk tetap memakai deadline; link yang sama tidak dihitung dua kali.
- Keputusan owner: pilihan Jenis Output hanya yang dihitung KPI pemilik to-do. Naskah Request/Konten Request mengikuti pembagian anggota yang sudah ada; Grafis, Video, Story untuk SMO karena KPI Maintenance akun dan tautan Kalender.
- Keputusan owner: setiap KPI harus punya bukti yang bisa dibuka. Indikator manual wajib link atau catatan.


## 15 Desember 2026 — Creative AI (keputusan owner)

- Jatah harian setara untuk semua user tanpa membedakan role, dihitung per token dan bukan per chat: 10.000 token input+output untuk masa testing (revisi owner 15 Des 15.05 WIB), tampil sebagai lingkaran persen sisa, reset 00.00 WIB, tanpa akumulasi. Anggaran khusus Creative AI US$5/bulan, reset tanggal 1. Satu generation bersamaan per user. SPV mengubah semuanya lewat Creative AI Management, termasuk kuota khusus per user. Ini menggantikan kuota per role.
- Kuota setara bukan akses data setara: data mengikuti gerbang halaman existing dan RLS. Leader/Staff tidak mendapat lintas tim.
- Percakapan dan memory hanya milik user; SPV hanya melihat agregat pemakaian. Creative AI baca-saja terhadap data bisnis; biaya iklan dan omzet di luar cakupan.
- Memakai ledger `ai_usage_events`/`ai_settings` dan key OpenAI existing. Anggaran kosong = berhenti. Kontrak: `docs/ai/creative-ai.md`.

## 15 Desember 2026 — Report Meeting AI tiga section dan PIC terhubung anggota

- Report default hanya Ringkasan, Timeline & Action Plan (satu komponen), dan Catatan Penting, dengan struktur yang sama di Center Peek, PDF, Markdown, Text. Section analisis lain hanya tersedia melalui export analisis detail; transkrip export terpisah.
- PIC disimpan sebagai `pic_id`. Resolusi: hapus sapaan, normalisasi, exact match unik terhadap direktori anggota aktif non-QA sesuai jangkauan pemohon (SPV semua, lainnya tim sendiri/tim meeting, plus peserta). Fuzzy match hanya saran berlabel Konfirmasi dan tidak pernah ditetapkan otomatis; PIC tidak ditentukan dari jenis pekerjaan. AI menulis nama persis seperti diucapkan.
- Exact match unik juga disimpan otomatis ke `pic_id` saat report dibuka oleh user yang boleh edit, hanya untuk baris draf yang belum disentuh dan PIC kosong. Tidak boleh ada PIC yang hanya tampil sebagai saran visual sementara datanya null bila match-nya exact dan unik.
- Dropdown Meeting AI memakai komponen dashboard (`SelectField`, `MemberPicker`/`MemberSelect` beravatar, `SearchableSelect` untuk project), bukan native `<select>`.
- Analisis ulang mengganti hanya draf action yang belum disentuh (updated_at ≈ created_at, belum dikonversi); baris yang diedit, di-assign, atau dikonversi dipertahankan.

## 15 Desember 2026 — Timeline dan kualitas report Meeting AI

- Dynamic Design Authority — Production First dan `premium-ui-ux` profil MINIMAL berlaku untuk report. Timeline vertikal compact setelah Ringkasan; sumbernya action rows, status task terkait, dan event analisis dengan tanggal serta source reference valid. Tidak ada Gantt atau tanggal kosong.
- Persentase pemrosesan adalah estimasi tahapan dari byte upload aktual dan jumlah checkpoint job tersimpan. Angka 100% hanya setelah report tersimpan. Browser hanya membaca penghitung job, bukan payload transkrip.
- Output provider disimpan utuh pada `meetings.transcript`; normalisasi aman/koreksi pengguna pada `transcript_normalized`. PIC menjadi `pic_id` hanya jika satu anggota dalam scope meeting cocok tepat. Nama yang belum terkonfirmasi boleh tampil dengan label konfirmasi bila ada bukti teks, tanpa dianggap assignment.
- Judul AI mengganti hanya placeholder `Meeting baru`; judul manual dilindungi. Semua tampilan/ekspor memakai Asia/Jakarta. PDF A4 putih dengan teks gelap terisolasi dari tema.
- Hash checkpoint worker hanya mencakup identitas audio/isi sumber, bukan konteks anggota, agar edit peserta dan job yang sedang berjalan saat release tidak gagal. Export Markdown/Text/PDF mencerminkan semua bagian laporan yang terisi di UI; transkrip diekspor terpisah. Migration additive diterapkan sebelum kode yang membacanya dideploy.

## 2026-12-14 — Shortcut izin mikrofon lintas platform

- UI menjelaskan cara mengizinkan mikrofon saat ditolak, menyediakan retry tanpa membuat meeting baru, dan membuka pengaturan OS hanya melalui aplikasi desktop dengan IPC yang memverifikasi origin serta route Meeting AI. Browser/HP menampilkan langkah manual karena halaman web tidak boleh mengubah izin perangkat secara otomatis. Akses kamera dan origin lain tetap tertutup.

## 2026-12-14 — Izin mikrofon Meeting AI

- `Permissions-Policy` hanya mengizinkan `microphone=(self)` pada route Meeting AI; kamera, geolokasi, dan mikrofon halaman lain tetap ditolak. Electron mengizinkan permission check media audio atau tipe kosong pada route yang sama dan origin aplikasi, sedangkan permission request hanya menerima satu tipe `audio`. Permintaan video, screen capture, subframe, dan origin lain tetap ditolak.

## 2026-12-14 — Upload audio Meeting AI

- Terima format yang didukung provider secara langsung, termasuk M4A; audio lain yang dapat didekode browser dikonversi menjadi WAV dalam batas ukuran dan durasi existing. Gunakan daftar format bersama antara picker, MIME Storage, dan validasi worker. Jangan menjanjikan codec proprietary/rusak yang tidak dapat didekode.
- Pencatatan durasi audio ke RPC usage harus memakai detik integer yang dibulatkan ke atas. Event gagal tetap dihitung secara konservatif terhadap budget; checkpoint worker mencegah pengulangan panggilan provider saat retry.

## 2026-12-14 — Owner meminta rilis revisi visual Meeting AI lalu testing

- Instruksi terbaru owner menggantikan larangan merge/deploy pada checkpoint QC sebelumnya untuk revisi ini. PR #136 merged ke `main` setelah check kode, keamanan, Semgrep, dan Vercel Preview lulus; deployment production READY.
- Scope tetap UI dan project memory. Testing production dengan akun SPV masih terbuka karena sesi browser production yang tersedia adalah QA-only dan diarahkan ke QC. Jangan klaim alur audio/AI telah diuji ulang oleh rilis visual ini.

## 2026-12-14 — Revisi Meeting AI setelah visual QC ditolak

- ACC merge sebelumnya berlaku untuk rilis PR #134, bukan persetujuan visual atas hasilnya. Owner telah menolak tampilan production dan meminta revisi khusus landing/report. Revisi dikerjakan lokal dari `main` terbaru memakai `premium-ui-ux` dan Dynamic Design Authority — Production First.
- Pertahankan backend, database, worker, OpenAI, budget, dan business logic. Tampilkan local preview aktual, lalu tunggu ACC visual owner sebelum merge/deploy. Jangan menganggap CI/typecheck sebagai pengganti QC visual.

## 2026-12-14 — Meeting AI UX setelah visual QC owner

- PR #134 sudah di-merge ke `main` (`3acbc61`) dan production READY atas ACC owner. Tidak ada migration baru. Verifikasi release memakai CI, local functional preview, dan worker health; audio/transkripsi baru serta visual QC versi UX pada production tetap dicatat sebagai belum terverifikasi, bukan dianggap lulus otomatis.
- Owner pada 14 Desember 2026 meminta implementasi UX ini di-merge ke `main` agar dapat dipakai tanpa menunggu putaran QC preview tambahan. Ini adalah ACC untuk integrasi/deployment versi UX dalam scope Meeting AI; catat batas verifikasi visual yang belum teruji, dan lakukan smoke production setelah deployment.
- Owner meminta UI Meeting AI mengikuti **Record → Process → Read → Execute** dengan skill `premium-ui-ux`, Dynamic Design Authority — Production First, dan pola Center Peek/Editor Naskah production. Halaman awal sederhana; detail, ekspor, biaya, brief, dan konversi kontekstual. Data meeting dan backend existing dipertahankan.
- Audio yang disetujui dan diunggah memulai transkripsi otomatis; worker menjadwalkan analisis setelah transkripsi tersimpan. Retry manual, checkpoint, budget guard, permission, dan linked action rows tetap berlaku. Edit rich text report disimpan sebagai `analysis.report_blocks` tanpa mengubah struktur action item.
- Owner meminta local functional preview sebelum deployment dan visual QC dilakukan bersama owner. Jangan deploy setiap revisi; push/CI setelah QC iterasi lokal. Production Meeting AI tetap aktif pada kode PR #123 sampai rilis UX disetujui.

## 2026-12-14 — ACC owner untuk Meeting AI production

- Implementasi PR #123 masuk `main` (`2e7c5b0`) dan fitur diaktifkan setelah worker Supabase Cron terhubung ke Vercel Production. AI core dan ledger tetap dibagi dengan Deep Insight, namun anggaran fitur terpisah. Production smoke OpenAI analisis sukses; audio/UI hosted dan visual QC owner masih perlu diverifikasi sebelum acceptance end-to-end dinyatakan lengkap.
- Owner mengizinkan Meeting AI dari PR #123 melalui `main` tanpa staging cloud, memakai Supabase/Vercel/OpenAI existing dan saldo existing. Tidak membuat layanan, project, database, atau key baru. Owner pada 14 Des 2026 secara eksplisit mengizinkan release tanpa menunggu konfirmasi backup setelah audit additive/backward compatible dan final CI/security lulus; lanjutkan smoke test produksi, nonaktifkan fitur bila gagal.
- Meeting AI memakai `ai_usage_events`/`ai_settings` milik AI core dan transport OpenAI server-side bersama. Ledger/reservasi duplikat Meeting dihapus dari migration yang belum pernah diterapkan. Fitur Meeting mulai disabled di database, lalu diaktifkan setelah deployment dan worker berhasil.
- Meeting AI wajib memakai layanan AI terpusat `src/lib/ai/*` dan tabel `ai_*` yang sudah aktif untuk Deep Insight. Migration `20261213083540_ai_core_usage_cache` sudah diterapkan production dan tidak diulang. Anggaran Meeting AI $5/bulan adalah batas fitur Meeting AI, bukan anggaran global atau Deep Insight.
- Audio >25 MB dipotong di browser menjadi WAV mono 16 kHz maksimal 10 menit per bagian. Worker memproses satu bagian per invokasi dan menyimpan checkpoint; label speaker antarbagian tidak disamakan tanpa verifikasi. Retensi audio otomatis default nonaktif hingga kebijakan owner ditentukan.
- Otoritas desain tetap Dynamic Design Authority — Production First dengan skill `premium-ui-ux`; tidak ada redesign global dalam rilis ini.

## 2026-12-14 — Deployment Efficiency Protocol

- Latar: Deployment Storage team `creative-mrbob` mencapai sekitar 75% dari 10 GB. Audit 14 Des 2026 (Pak Jatmiko/Claude): 2 project (`creative-dashboard`, `bobfest`); di 200 deployment terbaru `creative-dashboard` terdapat 67 production READY, 88 preview READY, 39 CANCELED, 5 ERROR; `bobfest` 51 deployment (42 READY, 9 ERROR), semuanya production.
- Sumber pemborosan yang ditemukan: SHA production yang sama dibangun 2–3 kali; branch non-`main` dideploy ke target production (`codex/qa-tester*`); push beruntun ke satu branch; branch baru berisi dokumen saja tetap membangun preview karena `VERCEL_GIT_PREVIOUS_SHA` belum ada; Dependabot membangun preview untuk setiap bump.
- Aturan kerja ada di `AGENTS.md` bagian 8. Ignored Build Step existing tetap dipakai tanpa dilonggarkan.
- Retention Policy usulan (menunggu ACC owner; diatur di Vercel Project Settings): canceled 1 minggu, errored 1 minggu, preview 2 minggu, production 30 hari. Deployment production aktif dan yang beralias tetap dilindungi.
- Pembersihan 14 Des 2026 selesai (ACC owner): sekitar 680 deployment lama dihapus lewat `vercel remove`. Tersisa production aktif + 4 versi sebelumnya (creative-dashboard), 3 production (bobfest), dan preview branch aktif. Retention team diterapkan: canceled 1 minggu, errored 1 minggu, pre-production 2 minggu, production 30 hari.
- Branch `dependabot/**` tidak membuat preview Vercel; CI GitHub Actions tetap menguji setiap PR Dependabot.

## 2026-12-13 — Akses Deep Insight OpenAI dan layanan AI terpusat (keputusan owner)

- Owner menyetujui Deep Insight OpenAI untuk SPV dan seluruh Leader. SPV: seluruh data divisi sesuai permission existing. Leader: hanya data tim dan anggota di bawah tanggung jawabnya; tanpa analisis tim lain atau perbandingan lintas tim. Staff tetap Smart Insight tanpa generate OpenAI. Persetujuan ini tidak perlu diminta ulang selama batas data existing dipatuhi.
- Role dan team ID dibaca dari database (`profiles`, `teams`), bukan nama orang. Otorisasi dan scope ditegakkan di server/RPC (`ai_allowed_scope`, `ai_begin`), bukan hanya frontend. Akses data tidak diperluas: Social Performance hanya milik SPV dan tim Sosmed, sehingga Leader Marketing belum punya permukaan Deep Insight.
- Satu key OpenAI internal dan satu saldo untuk semua pengguna berwenang. Cache bersama hanya untuk data, periode, dan scope akses identik. Pemakaian dicatat per user, role, tim, dan fitur. Pengaturan anggaran dan monitoring biaya hanya SPV.
- Semua fitur AI baru memakai layanan `src/lib/ai/*` dan tabel `ai_*` (kontrak di `docs/ai/README.md`). Anggaran aplikasi bukan batas tagihan OpenAI. Batas $5 Meeting AI tidak dijadikan anggaran global tanpa ACC owner.
- 13 Des 2026 (ACC owner): anggaran aplikasi Deep Insight US$3/bulan, tetap dengan batas 100 request berbayar/bulan, 6/jam dan 20/hari per user. Anggaran global belum diatur. Diubah hanya oleh SPV lewat `/preview-dashboard/ai-usage`.

## 2026-12-11 — Rekonsiliasi checkpoint lintas agent

- Saat recovery, verifikasi `origin/main`, status branch/worktree, dan environment relevan sebelum mengikuti `HANDOVER.md`; fakta aktual mengoreksi checkpoint yang usang. Tandai pekerjaan yang diselesaikan agent lain sebagai selesai, checkpoint lama sebagai obsolete, dan jangan implementasikan ulang atau menerapkan migration yang sudah diterapkan.
- Koordinasikan kepemilikan file pada pekerjaan paralel. Scoped Autonomy tetap mengizinkan keputusan teknis dalam scope tanpa konfirmasi ulang. Checkpoint berkala dan pemeriksaan sesuai risiko menjaga kelanjutan kerja tanpa tes, build, atau deployment yang tidak perlu. Rincian prosedur hanya di `AGENTS.md`.
- Integrasikan checkpoint dokumentasi dalam satu PR bila memungkinkan. Jika deployment aplikasi sebelumnya masih berjalan, tunggu hasilnya sebelum merge dokumen: Ignored Build Step membandingkan dengan deployment **sukses terakhir**, sehingga merge paralel bisa mengulang build aplikasi meski PR hanya berisi dokumen. Jangan melonggarkan allowlist atau fail-open untuk mengatasi antrean ini.

## 2026-12-11 — Scoped Autonomy

- `AGENTS.md` bagian 2.6 menjadi aturan otorisasi tunggal bagi Codex, Claude Code, Antigravity, dan agent lain. Permintaan fitur atau perbaikan bug owner mengizinkan perubahan teknis yang langsung diperlukan, termasuk frontend, backend, database schema, migration, RPC, RLS, dan API, tanpa konfirmasi berulang.
- Batas yang memerlukan izin tambahan serta syarat keamanan database tercantum di bagian tersebut. Adapter agent tetap mengacu ke `AGENTS.md` tanpa menyalin aturan.

Dokumen ini hanya berisi keputusan lintas sesi yang masih berlaku. Otoritas desain, komponen, warna, dan protokol visual tetap di `AGENTS.md` serta `docs/design-system/spv-v3.md`; riwayat keputusan desain lama ada di `docs/redesign/HANDOVER.md`.

## 2026-12-10 — Protokol memori proyek

- Enam dokumen akar repository menjadi konteks bersama semua coding agent: `AGENTS.md` (aturan), `PROJECT_STATE.md` (keadaan faktual), `TASK_QUEUE.md` (antrean), `HANDOVER.md` (checkpoint terakhir), `DECISIONS.md` (keputusan tetap), dan `CHANGELOG.md` (riwayat). Arsip fase desain tetap di `docs/redesign/HANDOVER.md`.
- Checkpoint subtask disimpan pada feature branch dengan commit deskriptif. Status dokumentasi harus mengikuti Git dan, bila relevan, database/environment aktual. Perbedaan atau hal yang belum dapat diperiksa dinyatakan terbuka.
- Kepemilikan file dicatat di antrean dan dicek lewat worktree/status Git sebelum pengeditan. Status Git bukan sistem lock; agent harus berkoordinasi saat pekerjaan tumpang tindih.
- Tidak ada deployment production hanya karena checkpoint dokumentasi. Migration hanya dijalankan setelah status penerapan pada environment tujuan dipastikan. Larangan di `AGENTS.md` tetap berlaku.

## 2026-12-10 — Adapter instruksi agent

- `AGENTS.md` tetap menjadi sumber aturan tunggal. `CLAUDE.md` memakai impor native `@AGENTS.md`; aturan workspace Antigravity `.agents/rules/project-memory.md` memakai `trigger: always_on` dan referensi ke `AGENTS.md` tanpa mengulang isinya.
- Semua agent menyimpan checkpoint selama subtask panjang paling lambat tiap 30 menit kerja aktif, juga pada batas subtask dan sebelum perpindahan/risiko. Isi wajib dan mekanisme recovery didefinisikan hanya di `AGENTS.md`.

## 2026-12-11 — Vercel Ignored Build Step untuk dokumen memori

- Project: `creative-dashboard` (repository `AssetMrbob/Dashboard`). Auto-deploy tetap aktif. Exit `0` pada Ignored Build Step melewati build; exit selain itu menjalankan build.
- Allowlist **path persis**: `AGENTS.md`, `CLAUDE.md`, `.agents/rules/project-memory.md`, `PROJECT_STATE.md`, `TASK_QUEUE.md`, `HANDOVER.md`, `DECISIONS.md`, `CHANGELOG.md`. Tidak ada pola direktori atau ekstensi umum.
- Bandingkan HEAD dengan `VERCEL_GIT_PREVIOUS_SHA` (deployment sukses terakhir pada branch yang sama). 14 Des 2026 (ACC owner): bila SHA itu kosong pada branch preview selain `main` (branch baru), pembanding adalah merge-base HEAD dengan `origin/main` (fetch `--depth=200`); fetch atau merge-base gagal tetap build. Production tanpa SHA tetap build. Uji: `node --test scripts/vercel-ignore-memory-docs.test.mjs`. Validasi SHA, ketersediaan commit, dan hubungan ancestor. Pakai `git diff --name-only -z --no-renames --no-ext-diff` agar rename dari path lain tidak luput. Diff kosong atau tidak dapat diverifikasi menghasilkan build. Perubahan source, migration, dependency, dan konfigurasi selalu menghasilkan build.
- Nilai setting **Ignored Build Step**:

```sh
node scripts/vercel-ignore-memory-docs.mjs
```

- Script tersebut berada di luar allowlist sehingga setiap perubahannya menjalankan build. Uji perubahan aturan dengan fixture Git untuk dokumen saja (skip), aplikasi saja (build), campuran (build), serta failure case. Dokumentasi Vercel: https://vercel.com/docs/project-configuration/project-settings dan https://vercel.com/docs/environment-variables/system-environment-variables.

## To-do — validasi output saat selesai (11 Desember 2026)
- Keputusan owner: output lama dibiarkan; mulai sekarang To-do dengan jenis output wajib link karya valid saat 100%. Tidak ada panel/verifikasi duplikat manual.
- Duplikat link dicegah untuk PIC yang sama (lintas jenis output) atau tim yang sama dengan jenis output sama; judul dinormalisasi dan dicegah untuk PIC dan jenis output sama. Link publik/Drive dinormalisasi oleh helper existing. To-do tanpa output dan aktivitas QC otomatis tidak dipaksa menyertakan link. Perubahan identitas karya selesai divalidasi, perubahan catatan biasa tidak.
- Tidak menghapus data lama, review historis, atau menulis ulang nilai KPI tersimpan. Usulan KPI memakai kandidat existing tanpa gate duplikat; klasifikasi platform dan syarat progress/link existing dipertahankan.

- 11 Des 2026 — QC adalah tempat review/ACC; To-do hanya pencatatan progress. Panel ACC manual dan permintaan approval baru di To-do dihapus, riwayat approval lama tetap disimpan. Validasi link dan duplikat saat penyelesaian tetap berlaku; tidak mengubah workflow QC.
