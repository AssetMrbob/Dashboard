# Aplikasi desktop Creative Dashboard (Windows & Mac)

Electron yang membuka https://creative.lkbimrbob.com: notifikasi kaca di atas layar (realtime), buka otomatis saat komputer menyala, pengaturan awal saat pertama dibuka.

- Jalankan lokal: `cd desktop && npm ci && npm start` (pakai `MRBOB_URL=http://localhost:3000/` untuk dev).
- Build Windows: `npx electron-builder --win dir --x64`, lalu `makensis build/installer.nsi`.
- Build Mac: `npx electron-builder --mac zip --arm64 --x64` (belum bertanda tangan; pengguna menjalankan kode pemasangan di Terminal).
- v1.3.3: layar update. Begitu ada versi baru di `latest.json`, jendela utama ditutup layar di tengah ("Creative Dashboard vX sudah tersedia" + tombol Update sekarang, progres unduh); tidak bisa dilewati; jendela otomatis dimunculkan walau aplikasi sedang di tray. Bila update gagal muncul Coba lagi dan Keluar aplikasi. Kartu notifikasi: area tutup ✕ 44px di pojok kanan atas, klik di sana tidak lagi membuka aplikasi.
- v1.3.1: klik tengah / ⌘/Ctrl+klik / klik kanan "Buka di tab baru" berlaku untuk semua tombol yang membuka halaman. Menu, pencarian, notifikasi diberi `data-open-href`; tombol lain dicoba dalam mode tangkap (perpindahan alamat berikutnya dibuka di tab baru, tab asal kembali). Tombol berisiko (hapus/simpan/kirim/ACC…) dan elemen `data-no-new-tab` dikecualikan.
- v1.3.0: tab seperti Notion (⌘/Ctrl+T, ⌘/Ctrl+W, Ctrl+Tab, ⌘/Ctrl+1–9, seret untuk urutkan; tab dipulihkan saat dibuka lagi). Klik tengah, ⌘/Ctrl+klik, atau klik kanan → "Buka di tab baru" pada link dan kartu dashboard (atribut `data-open-href`). Notifikasi & suara hanya dari tab pertama. Update dari dalam aplikasi: tombol "Update" di bar tab.
- v1.2.2: klik notifikasi membuka jendela di layar & Space yang sedang dipakai; jendela tetap bisa dikecilkan/ditutup (Dock kembali dulu sebelum jendela tampil; tanpa zoom/maximize di Mac).
- v1.2.1: ikon menu bar/tray pakai logo baru; jendela selalu memenuhi layar saat dibuka dari notifikasi atau tray.
- v1.2.0: logo baru, pengaturan dikunci aktif (layar awal hanya daftar "sudah aktif"), notifikasi diklik di Mac membawa jendela ke depan.
- Rilis (sejak v1.3.0, update otomatis):
  1. Naikkan `version` di package.json dan `VERSION` di build/installer.nsi, lalu build Mac (arm64 zip) dan Windows (makensis).
  2. Unggah kedua file ke folder Drive tim (nama tetap, lihat bawah); bagikan "siapa pun yang punya link".
  3. `node scripts/release-manifest.js --mac <file.zip> <link-drive> --win <file.exe> <link-drive> --notes "…"` menulis `public/desktop/latest.json` (versi + SHA-256 + link).
  4. Commit & push. Aplikasi v1.3.0+ di semua komputer menampilkan tombol "Update" dalam ≤3 jam (atau menu File → Periksa update).
- Pemasangan pertama: build lalu unggah ke folder Google Drive tim (link di `src/components/app-download.tsx`) dengan nama tetap `Creative-Dashboard-Windows.exe`, `Creative-Dashboard-Mac-Apple.zip`, `Creative-Dashboard-Mac-Intel.zip`. Di Linux, installer Windows dibuat dengan `makensis` setelah mengganti `\\` jadi `/` di path installer.nsi.
