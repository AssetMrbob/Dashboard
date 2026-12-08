# Recovery permintaan 8 Des 2026

Status transkrip asli: BELUM DIBACA. Butir bertanda [?] belum bisa diverifikasi.

## Fondasi (terverifikasi)
- [x] Branch recovery/permintaan-8des = main 51fc72c + PR #52 (8c4bb7c)
- [x] typecheck lulus, 525 test lulus (57 file), next build lulus dengan env placeholder
- [ ] lint: 1 error di src/lib/use-autosave.ts (file tidak diubah PR #52)
- [ ] test:rls dan test:e2e belum dijalankan
- [x] Logo baru disalin ke public/logobaru.png (belum dipakai di kode)

## Sudah di production, jangan diulang
- [x] Semua migrasi di main sudah tercatat di riwayat production
- [x] public_booking_code_access (20261204042637) sudah terpasang

## Belum selesai
- [ ] [?] Perubahan website yang belum dipublikasikan: daftar belum diketahui
- [ ] [?] Enam migrasi SQL: kebutuhan belum diketahui
- [ ] [?] Desktop 1.1.0 ke 1.2.0: isi perubahan belum diketahui
- [ ] [?] Pemakaian logo baru: web, desktop, atau keduanya
- [ ] File migrasi public_booking_code_access belum di-commit (menunggu keputusan Owner)
- [ ] GitHub Release untuk tombol download PR #52 belum ada (Windows, Mac Apple, Mac Intel)

## Aturan
Tidak merge ke main, tidak deploy, tidak menjalankan migrasi production tanpa persetujuan Owner.
