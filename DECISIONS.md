# Keputusan permanen

Dokumen ini hanya berisi keputusan lintas sesi yang masih berlaku. Otoritas desain, komponen, warna, dan protokol visual tetap di `AGENTS.md` serta `docs/design-system/spv-v3.md`; riwayat keputusan desain lama ada di `docs/redesign/HANDOVER.md`.

## 2026-12-10 — Protokol memori proyek

- Enam dokumen akar repository menjadi konteks bersama semua coding agent: `AGENTS.md` (aturan), `PROJECT_STATE.md` (keadaan faktual), `TASK_QUEUE.md` (antrean), `HANDOVER.md` (checkpoint terakhir), `DECISIONS.md` (keputusan tetap), dan `CHANGELOG.md` (riwayat). Arsip fase desain tetap di `docs/redesign/HANDOVER.md`.
- Checkpoint subtask disimpan pada feature branch dengan commit deskriptif. Status dokumentasi harus mengikuti Git dan, bila relevan, database/environment aktual. Perbedaan atau hal yang belum dapat diperiksa dinyatakan terbuka.
- Kepemilikan file dicatat di antrean dan dicek lewat worktree/status Git sebelum pengeditan. Status Git bukan sistem lock; agent harus berkoordinasi saat pekerjaan tumpang tindih.
- Tidak ada deployment production hanya karena checkpoint dokumentasi. Migration hanya dijalankan setelah status penerapan pada environment tujuan dipastikan. Larangan di `AGENTS.md` tetap berlaku.
