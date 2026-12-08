# Aplikasi desktop Creative Dashboard (Windows & Mac)

Electron yang membuka https://creative.lkbimrbob.com: notifikasi kaca di atas layar (realtime), buka otomatis saat komputer menyala, pengaturan awal saat pertama dibuka.

- Jalankan lokal: `cd desktop && npm ci && npm start` (pakai `MRBOB_URL=http://localhost:3000/` untuk dev).
- Build Windows: `npx electron-builder --win dir --x64`, lalu `makensis build/installer.nsi`.
- Build Mac: `npx electron-builder --mac zip --arm64 --x64` (belum bertanda tangan; pengguna menjalankan kode pemasangan di Terminal).
- v1.2.2: klik notifikasi membuka jendela di layar & Space yang sedang dipakai; jendela tetap bisa dikecilkan/ditutup (Dock kembali dulu sebelum jendela tampil; tanpa zoom/maximize di Mac).
- v1.2.1: ikon menu bar/tray pakai logo baru; jendela selalu memenuhi layar saat dibuka dari notifikasi atau tray.
- v1.2.0: logo baru, pengaturan dikunci aktif (layar awal hanya daftar "sudah aktif"), notifikasi diklik di Mac membawa jendela ke depan.
- Rilis: build lalu unggah ke folder Google Drive tim (link di `src/components/app-download.tsx`) dengan nama tetap `Creative-Dashboard-Windows.exe`, `Creative-Dashboard-Mac-Apple.zip`, `Creative-Dashboard-Mac-Intel.zip`. Di Linux, installer Windows dibuat dengan `makensis` setelah mengganti `\\` jadi `/` di path installer.nsi.
