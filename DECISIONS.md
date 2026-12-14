# Keputusan permanen

## 2026-12-13 — Meeting AI worker dan audio panjang

- Audio di atas 25 MB atau 10 menit dipotong di browser menjadi WAV mono 16 kHz maksimal 10 menit per file. Worker memproses satu potongan per invokasi dan menyimpan checkpoint. Label speaker antar potongan dipisahkan karena provider tidak membuktikan identitas yang sama.
- Token worker khusus wajib; `CRON_SECRET` bukan fallback. Supabase hosted hanya default `main`, sehingga migration/worker Meeting AI belum boleh diterapkan di cloud sebelum staging terisolasi tersedia. Supabase lokal terisolasi menjadi tempat uji integrasi sementara.
- Metadata Vercel menunjukkan key internal OpenAI sudah tersedia untuk Production. Nilainya tidak dibaca atau diubah; budget dan service role Production masih harus disiapkan saat gate rilis setelah final QC/ACC. Kode Deep Insight tetap fail closed sebelum seluruh prasyarat tersedia.
- Meeting AI memakai kontrak capability terpisah untuk transkripsi, analisis teks, generasi terstruktur, Q&A, dan embedding opsional. Hanya implementasi OpenAI aktif; `MEETING_AI_PROVIDER` selain `openai` gagal tertutup sampai provider, data sharing, model access, dan biaya disetujui owner.
- Estimasi harga AI dapat diubah lewat server environment tanpa mengubah business logic; angka di aplikasi bukan tagihan aktual. Retensi audio otomatis default nonaktif (`MEETING_AI_AUDIO_RETENTION_DAYS=0`) dan baru boleh disetel setelah owner menentukan kebijakan rilis karena penghapusan audio tidak dapat dibatalkan.

## 2026-12-13 — Shared server-side AI untuk seluruh perangkat

- Deep Insight, Meeting AI, dan fitur AI berikutnya memakai credential OpenAI internal existing melalui `src/lib/ai-service.ts`. Tidak ada key, project, kredit, atau provider baru. Key hanya di server dan tidak pernah dikirim ke client; `OPENAI_PUBLIC_API_KEY` dilarang sebagai fallback.
- Batas aplikasi Preview Meeting AI $5/bulan disetujui owner dan bukan pembelian kredit. Shared reservation/usage di Supabase membatasi permintaan produksi setelah migration dan service role terkonfigurasi; Deep Insight tetap hanya untuk super admin. Production env/deploy menunggu staging, final QC, dan ACC owner.
- Job Meeting AI memakai antrean PostgreSQL dan worker Vercel yang dipanggil melalui Supabase Cron (`pg_cron`/`pg_net` yang sudah terpasang), dengan token worker terpisah di Vault. Aktifkan jadwal hanya pada staging terisolasi setelah worker/env diverifikasi; production menunggu ACC. Workflow SDK dievaluasi tetapi tidak dipakai karena membawa kerentanan dependency tingkat tinggi.
- Database production tidak boleh menjadi staging. Tanpa staging cloud terisolasi, gunakan PostgreSQL lokal dan jangan menerapkan migration hosted atau mengklaim Preview siap E2E. Keputusan teknis dalam scope Meeting AI dapat dilanjutkan otonom.

## 2026-12-13 — Dynamic Design Authority — Production First

- Source commit deployment production aktif adalah single source of truth identitas visual. Audit sebelum implementasi fitur UI; perubahan owner yang sudah disetujui tetapi belum terdeploy dicatat dan tidak dikembalikan secara sembarangan.
- Skill `premium-ui-ux` menjadi panduan utama. `mrbob-ui`, SPV V3, token, komponen, layout, dan baseline lama bukan aturan wajib permanen. Reuse pola production yang sesuai; improvement UI/UX diizinkan dalam scope fitur tanpa redesign global.
- Aturan lintas agent tetap di `AGENTS.md`; `CLAUDE.md` dan aturan Antigravity tetap adapter. Memori proyek, keamanan, testing, business logic, dan protokol approval tetap berlaku.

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
- Bandingkan HEAD dengan `VERCEL_GIT_PREVIOUS_SHA` (deployment sukses terakhir pada branch yang sama). Validasi SHA, ketersediaan commit, dan hubungan ancestor. Pakai `git diff --name-only -z --no-renames --no-ext-diff` agar rename dari path lain tidak luput. Diff kosong atau tidak dapat diverifikasi menghasilkan build. Perubahan source, migration, dependency, dan konfigurasi selalu menghasilkan build.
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
