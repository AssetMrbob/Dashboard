# Bug register

| ID | Module | Severity | Issue/root cause | Fix applied | Changed files | Regression test | Final status | Evidence |
|---|---|---|---|---|---|---|---|---|
| B001 | SPV/Leader reporting timeline | P1 | Live timeline omitted live props and fell back to fixture members, dates, reports, today | Passed live data through SPV, Leader and insight views; Leader loader now carries reports | `spv3-live-dashboard.tsx`, `leader-dashboard.tsx`, `insight-detail.tsx`, `leader-types.ts`, `leader-loader.ts` | 28 targeted tests, 479 full unit tests, typecheck, build pass; browser retest pending | FIXED, VERIFIED (SPV, prod `38d84ba`, 3 Dec 21:2x WIB) | Production SPV AX showed 3 Dec heading and “Hari ini (30 Nov)” fixture legend |
| B002 | Migration tracking | P2 | Local booking SQL version `20261203015944` differed from production history `20261203021009` | Renamed local file to recorded production version after read-only catalog comparison; no SQL executed | `supabase/migrations/20261203021009_v3_booking_notifications.sql` | All 9 function bodies match byte-for-byte after trimming outer whitespace; columns, defaults, constraints, triggers, indexes, RLS policy and key grants match | RESOLVED for production | Supabase migration history and catalog, 3 Dec |
| B003 | SPV team detail | P1 | Modal metadata looked up live team ID only in fixture `TEAM_SUMMARY`, then dereferenced missing entry; live `teamSummaries` also had nested counters incompatible with detail panel | Resolve modal metadata from active data context, flatten live team counters, and handle unknown team ID safely | `detail-host.tsx`, `people-details.tsx`, `spv3-live-dashboard.tsx`, `spv-team-summary.ts` | Live-ID regression test and 479 full unit tests, typecheck, lint, build pass; browser retest pending | FIXED, VERIFIED (SPV, prod `38d84ba`) | Production Chrome AX: same card click crashed to global error screen twice; static trace of fixture-only lookup |
| B004 | SPV/Leader member/team KPI detail | P2 | KPI detail tab always read fixture `KPI`/`KPI_REAL`, so live members could display fixture or empty results | Live tab now queries actual indicators and realisasi through the authenticated client for the active period and selected members; action links to KPI V3 | `people-details.tsx` | Typecheck/build pass; browser retest pending | FIXED; SPV team modal + Leader member KPI tab VERIFIED (live indicators, realisasi '—') | Leader Sosmed live member KPI tab showed fixture-based empty state; source review found the prior local fix still linked to classic `/target-kpi` |
| B005 | Leader live insight detail | P1 | Modal metadata looked up live insight ID only in fixture `INSIGHTS`, then dereferenced missing entry | Resolve insight title from active data context with safe fallback | `detail-host.tsx` | Typecheck, 479 unit tests, and build pass; browser retest pending | FIXED, VERIFIED (Leader Sosmed, prod `38d84ba`) | Production Leader Sosmed AX: discipline insight click crashed; static trace of fixture-only lookup |

No P0 or P3 defect was confirmed. Media playback failure on one QC detail remains untriaged and is not registered as an application defect.

## Continuation findings (3 December)

| ID | Module | Severity | Finding | Status / evidence |
|---|---|---|---|---|
| B006 | KPI production parity | P1 release gap | Staff Sosmed KPI displayed current indicators but explicitly marked scorecard “Simulasi lokal”. Vercel production flag is actually `true` and current KPI period is active; the label is unconditional in the scorecard component. | FIXED and browser VERIFIED for Staff Sosmed on deployed `cadc33d`: “Data aktual”, Cindy indicators and score shown. KPI write permission/persistence remains untested. |
| B007 | Navigation transition | P2 investigation | Owner reports black flicker. Reporting → KPI → Reporting showed URL/title update before old content disappeared; black frame itself was not captured. Source inspection found child `AppShell` cleanup removing `data-spv3` before route loading, leaving token-based loading surfaces unset and the dark document base black. | Theme-token fix deployed; Staff dark navigation retained theme. A separate To-do hard refresh and notification in-tab navigation yielded blank grey Chrome surfaces, while fresh tabs loaded both routes. Root cause remains unconfirmed; do not claim smoothness PASS. | (retest PASS 2026-12-03)
| B008 | Security / data exposure | P2 (keputusan owner) | View `marketing_request_tracking` (SECURITY DEFINER) dapat dibaca anon: 125 baris berisi judul request dan nama PIC. | Terbukti via role anon (3 Des). Lihat 07_SECURITY_AUDIT. | FIXED dan LIVE. Prod `2939409` (PR #32) READY 3 Des 2026. Verifikasi: privilege `anon` pada view = false, RPC `track_marketing_request` anon = true; `/tracking-request` publik hanya menampilkan form lookup. Retest browser per role menyusul. |

### B008 — UPDATE 3 Des 2026: FIXED di DB (menunggu deploy kode)
- Migrasi `20261203151300_b008_public_tracking_by_token` diterapkan ke produksi: `revoke all` pada view untuk `anon`; RPC `track_marketing_request(uuid)` (SECURITY DEFINER, 1 baris maks, kolom terbatas) untuk anon/authenticated. Token = UUID v4 acak milik request (122-bit, tidak berurutan).
- Uji RLS (rollback): anon view=DENIED 42501, anon tabel=DENIED, RPC id valid=1 baris, id acak=0, null=0, SPV (authenticated) view=125 baris.
- Kode: `/tracking-request` — publik tanpa token melihat form lookup; dengan `?r=<uuid>` melihat hanya 1 request; akun login tetap papan penuh. request-v3 punya tombol "Salin link tracking" untuk request lama (transisi). Rollback: `supabase/rollback/20261203151300_b008_public_tracking_by_token.rollback.sql`.
- Catatan: link lama `/tracking-request` tanpa token tidak lagi menampilkan daftar publik (disengaja).

### B009 — Tema gelap tidak persisten (P3, ditemukan 3 Des 2026 malam)
- Pengaturan > Tema tampilan > Dark hanya berlaku di halaman itu. `src/components/spv3/app-shell.tsx` menyinkronkan tema tersimpan (next-themes) hanya saat `mode=operasional` di `NODE_ENV=development`; di production tema berasal dari `?tema=gelap`.
- Dampak: pengguna yang memilih Dark kembali ke Light saat pindah halaman atau reload. Teks bantuan di Pengaturan mengklaim tema disimpan.
- Workaround: tambahkan `tema=gelap` pada URL. Status: FIX DITULIS di working tree (`app-shell.tsx`: tema tersimpan dipakai di semua halaman nyata, bukan hanya mode operasional dev), belum diuji/commit. Tes unit tidak bisa dijalankan dari lingkungan QA; jalankan `npm run typecheck && npm test` lalu verifikasi di browser.

### B010 — Kerangka loading sempat tampil terang pada mode gelap (P3)
- Ditemukan 3 Des 23:26 WIB (Leader Marketing, produksi `5ae8b57`): setelah pindah halaman/reload, kerangka "Memuat dashboard…" tampil terang sekitar 1 detik sebelum berubah gelap.
- Penyebab: `loading.tsx` memilih tema dari atribut `data-spv3` yang belum ada saat reload (dan dihapus saat pindah rute), sehingga selalu mulai terang.
- Perbaikan (belum di-commit/diuji di browser): kerangka memakai `data-spv3-boot`; `theme.css` memilih token gelap lewat class `dark` di `<html>` (dipasang next-themes sebelum paint). typecheck, 483 test, dan build lolos lokal.

### B011 — Label "boleh lintas divisi" dan kotak anggota salah untuk Staff (P3)
- Ditemukan 3 Des 2026 (Alin, Staff Marketing, produksi `5ae8b57`): form project menampilkan legend "boleh lintas divisi" dan kotak daftar anggota kosong. Staff hanya boleh membuat project untuk dirinya sendiri (`project-v3-loader.ts` mengisi daftar anggota hanya `[profile]` untuk member).
- Dampak: teks menyesatkan, tidak ada kebocoran data. Fix: sembunyikan kotak anggota dan ganti legend untuk `role === "member"` di `src/components/spv3/project-section.tsx`. Belum diperbaiki.

### B012 — Ubah format konten gagal setelah judul diketik (P2)
- Ditemukan 4 Des 2026 (Dewi, scripts-v3 editor): setelah judul tersimpan otomatis, memilih Format "Carousel" menampilkan "Konten sudah diubah orang lain. Muat ulang halaman sebelum menyimpan." dan format kembali ke Reels/Video. Setelah muat ulang, ubah format berhasil.
- Penyebab dugaan: token versi (updated_at) di panel pengaturan konten tidak diperbarui setelah autosave judul, sehingga dianggap konflik dengan diri sendiri. Belum diperbaiki.
- Catatan terkait: judul baru ditambahkan ke teks placeholder "Tanpa judul" (nilai awal bukan kosong).

### B013 — Thumbnail yatim di storage setelah konten dihapus (P3)
- Ditemukan 4 Des 2026: hapus konten menghapus baris `content_items`, tetapi objek `konten/fc21dee2-.../c0b4bf70-....webp` tetap ada. Objek uji ini (1 file kecil) tidak bisa dihapus lewat SQL (dilindungi); hapus lewat dashboard Supabase Storage.
- Fix: hapus objek storage saat konten dihapus. Belum diperbaiki.

### Catatan: Kelola metrik (tidak diperbaiki, akan dimatikan)
- Form Follower di Kelola metrik gagal menyimpan ("Gagal menyimpan") karena kode mengirim kolom `created_by`, padahal tabel `follower_metrics` memakai `recorded_by` dan `sumber`. Owner memutuskan fitur ini dimatikan (data otomatis dari API), jadi tidak diperbaiki. Pilihan Pillar di editor konten hanya berisi "Tanpa pillar" (belum ada daftar pillar).
