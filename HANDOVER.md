# Handover operasional terkini

## Checkpoint — OpenAI production integration / AI-1 (13 Desember 2026, 15:30 WIB, Claude Code)

- **Tujuan:** Deep Insight menjalankan OpenAI dari website online untuk SPV dan Leader (keputusan owner 13 Des, lihat `DECISIONS.md`), di atas layanan AI terpusat yang juga dipakai Meeting AI.
- **Git:** branch `claude/openai-deep-insight-prod` dari `origin/main` `8ba4793`; PR draft ke `main` (nomor di `TASK_QUEUE.md`/PR). Checkout utama Mac (`codex/rebranding`, banyak perubahan belum di-commit) dan PR #123 Codex **tidak disentuh**.
- **Kode:** baru `src/lib/ai/{openai,service,deep-insight}.ts`, `src/app/preview-dashboard/ai-usage/*`, `tests/ai-service.test.ts`, `docs/ai/README.md`; ubah `social-v3/{page,preview,deep-insight-action}`, `spv3/deep-insight-page.tsx`, `deep-insight-contract.ts` (`cached?`), `.env.example`; hapus `src/lib/deep-insight-local.ts`.
- **Database:** migration `20261213090000_ai_core_usage_cache.sql` (tabel `ai_settings`, `ai_usage_events`, `ai_response_cache` + RPC). **Belum diterapkan** di production (auto mode memblokir penerapan langsung; menunggu ACC owner). Uji rollback penuh di database production lulus, tidak ada sisa tabel.
- **Uji:** `npm run typecheck` lulus; eslint file terkait bersih; `vitest tests/ai-service.test.ts` 6/6 lulus. Uji rollback RLS/RPC: scope SPV=division, Leader Sosmed=tim sendiri, Leader Marketing & Staff ditolak, spoof scope ditolak, request ganda `in_progress`, cache hit, cache tidak lintas scope, Leader tidak bisa menyelesaikan reservasi SPV, rate limit per jam, kuota & anggaran bulanan, saklar off, settings/summary hanya SPV. Uji OpenAI aktual & preview online **belum** (butuh migration + env).
- **Environment (nama saja):** `OPENAI_INTERNAL_API_KEY` belum ada untuk Production/Preview umum (hanya preview branch `codex/meeting-ai`). Owner perlu memasangnya sendiri (Sensitive) — agent tidak memasukkan API key.
- **Langkah berikutnya:** (1) owner ACC penerapan migration; (2) owner pasang env key; (3) redeploy preview branch, uji 4 akun dengan 1–2 request hemat; (4) ACC final, merge, verifikasi production.
- **Jangan ulangi:** jangan terapkan migration dua kali (cek `list_migrations` nama `ai_core_usage_cache`); jangan pakai lagi kuota file lokal; jangan ubah file Meeting AI dari branch ini.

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
