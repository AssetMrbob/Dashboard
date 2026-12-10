"use strict";
/**
 * Notifikasi dari halaman dashboard diterima dari tab mana pun milik app ini (bukan hanya tab pertama).
 * Pemantau notifikasi berjalan di setiap tab dan tab mana pun bisa memenangkan klaim lintas tab;
 * kalau hanya tab pertama yang diterima, popup dari tab lain terbuang diam-diam.
 * Dobel dicegah pushPopup lewat id. Pengirim di luar daftar tab (jendela popup, iframe) ditolak.
 */
function acceptNotify(tabs, sender, payload) {
  if (!payload || typeof payload !== "object") return false;
  return tabs.some((t) => t.view.webContents === sender);
}
module.exports = { acceptNotify };
