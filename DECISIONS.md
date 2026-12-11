# Keputusan permanen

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
- Nilai setting **Ignored Build Step** (satu baris):

```sh
node -e 'const{spawnSync}=require("node:child_process");const allow=new Set(["AGENTS.md","CLAUDE.md",".agents/rules/project-memory.md","PROJECT_STATE.md","TASK_QUEUE.md","HANDOVER.md","DECISIONS.md","CHANGELOG.md"]);const sha=process.env.VERCEL_GIT_PREVIOUS_SHA;if(!/^[0-9a-f]{40}$/.test(sha||""))process.exit(1);const run=args=>spawnSync("git",args,{encoding:"utf8"});if(run(["cat-file","-e",sha+"^{commit}"]).status!==0||run(["merge-base","--is-ancestor",sha,"HEAD"]).status!==0)process.exit(1);const diff=run(["diff","--name-only","-z","--no-renames","--no-ext-diff",sha,"HEAD","--"]);if(diff.status!==0)process.exit(1);const files=diff.stdout.split("\0").filter(Boolean);process.exit(files.length>0&&files.every(path=>allow.has(path))?0:1)'
```

- Uji perubahan aturan dengan fixture Git untuk dokumen saja (skip), aplikasi saja (build), campuran (build), serta failure case. Dokumentasi Vercel: https://vercel.com/docs/project-configuration/project-settings dan https://vercel.com/docs/environment-variables/system-environment-variables.
