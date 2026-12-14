"use strict";
/**
 * Jembatan halaman dashboard → aplikasi desktop.
 * Dashboard memanggil `new Notification(...)` atau `registration.showNotification(...)`
 * (lihat src/lib/notification-sound.ts di repo). Di aplikasi ini keduanya dibelokkan ke
 * pop-up melayang milik aplikasi, jadi tidak bergantung pada izin notifikasi Windows/macOS.
 * Web Push dimatikan di sini supaya dashboard memakai jalur realtime di tab (tidak dobel).
 */
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("mrbobDesktop", {
  isDesktop: true,
  openMicrophoneSettings: () => ipcRenderer.invoke("meeting:microphone-settings"),
  openTab: (url, activate) => ipcRenderer.send("tab:open", String(url || "").slice(0, 2000), !!activate),
  notify: (n) => {
    if (!n || typeof n !== "object") return;
    ipcRenderer.send("desktop:notify", {
      id: String(n.id || "").slice(0, 200), title: String(n.title || "").slice(0, 120), body: String(n.body || "").slice(0, 400),
      icon: String(n.icon || "").slice(0, 1000), url: String(n.url || "").slice(0, 1000),
    });
  },
});

function patchMainWorld() {
  const bridge = window.mrbobDesktop;
  if (!bridge || window.__mrbobDesktopPatched) return;
  window.__mrbobDesktopPatched = true;
  const abs = (u) => { try { return u ? new URL(String(u), location.href).href : ""; } catch { return ""; } };
  const forward = (title, opts) => {
    const o = opts || {};
    bridge.notify({ id: o.tag || "", title: title, body: o.body || "", icon: abs(o.icon), url: abs(o.data && o.data.url) });
  };

  class DesktopNotification extends EventTarget {
    constructor(title, opts) {
      super();
      const o = opts || {};
      this.title = String(title); this.body = o.body || ""; this.tag = o.tag || ""; this.data = o.data; this.icon = o.icon || "";
      this.onclick = null; this.onclose = null; this.onshow = null; this.onerror = null;
      forward(this.title, o);
    }
    close() {}
    static get permission() { return "granted"; }
    static get maxActions() { return 0; }
    static requestPermission(cb) { if (typeof cb === "function") cb("granted"); return Promise.resolve("granted"); }
  }
  Object.defineProperty(window, "Notification", { value: DesktopNotification, configurable: true, writable: true });

  if (window.ServiceWorkerRegistration) {
    ServiceWorkerRegistration.prototype.showNotification = function (title, opts) { forward(title, opts); return Promise.resolve(); };
    ServiceWorkerRegistration.prototype.getNotifications = function () { return Promise.resolve([]); };
  }
  // Mode tangkap "Buka di tab baru" (lihat captureOpen): perpindahan halaman berikutnya dibuka di tab
  // baru, lalu tab ini kembali ke halaman semula.
  const origPush = History.prototype.pushState;
  History.prototype.pushState = function (state, title, url) {
    const flag = document.documentElement.dataset.mrbobCapture;
    if (flag && url != null) {
      delete document.documentElement.dataset.mrbobCapture;
      const [until, act] = flag.split(":");
      let target = "";
      try { target = new URL(String(url), location.href).href; } catch { target = ""; }
      if (Date.now() < Number(until) && target && target !== location.href) {
        const r = origPush.apply(this, arguments);
        bridge.openTab(target, act === "1");
        setTimeout(() => history.back(), 0);
        return r;
      }
    }
    return origPush.apply(this, arguments);
  };

  if (window.PushManager) {
    PushManager.prototype.getSubscription = function () { return Promise.resolve(null); };
    PushManager.prototype.subscribe = function () { return Promise.reject(new DOMException("Aplikasi desktop memakai realtime", "NotSupportedError")); };
  }
}

/* ---- Tab baru (v1.3.0, diperluas v1.3.1) ----
 * 1. Link <a>: ditangani Chromium (klik tengah / Cmd/Ctrl+klik → tab baru di proses utama).
 * 2. Elemen dengan data-open-href (menu sidebar, pencarian, kartu naskah/project/request/QC,
 *    notifikasi): alamatnya langsung dibuka di tab baru.
 * 3. Tombol lain yang membuka halaman lewat router (router.push): tombol "diklik" diam-diam dalam
 *    mode tangkap. Begitu dashboard berpindah alamat (history.pushState), alamat itu dibuka di tab baru
 *    dan tab ini kembali ke halaman semula. Tombol yang tidak berpindah halaman tidak membuka tab.
 *    Tombol berisiko (hapus, simpan, kirim, ACC, keluar…) tidak pernah diklik diam-diam.
 * Ditangkap di fase capture jendela supaya handler React biasa tidak ikut jalan. */
// Tombol yang jelas bukan pindah halaman (tema, filter, buka/tutup panel): tidak dicoba.
const NOT_NAV = /\btema\b|mode (gelap|terang)|filter|urut|sidebar|perkecil|perluas|tutup|close|ciutkan|tampilan|zoom/i;
const RISKY = /hapus|delete|arsip|batal|keluar|logout|simpan|kirim|submit|tolak|setuju|\bacc\b|unggah|upload|reset|tandai|selesai|ajukan|tambah|buat|duplikat|salin|copy/i;
function openHrefOf(target) {
  const el = target instanceof Element ? target : null;
  if (!el || el.closest("a[href]")) return null; // link biasa: biarkan Chromium
  const card = el.closest("[data-open-href]");
  const href = card && card.getAttribute("data-open-href");
  return href ? href : null;
}
/** Elemen yang bisa diklik (tombol, opsi menu, baris/kartu dengan kursor tangan) yang aman dicoba. */
function clickableOf(target) {
  const el = target instanceof Element ? target : null;
  if (!el || el.closest("a[href], input, textarea, select, label, [contenteditable='true'], [data-no-new-tab]")) return null;
  for (let n = el; n && n !== document.body && n !== document.documentElement; n = n.parentElement) {
    const role = n.getAttribute("role");
    const isBtn = n.tagName === "BUTTON" || role === "button" || role === "menuitem" || role === "option" || role === "link" || role === "tab";
    if (!isBtn && getComputedStyle(n).cursor !== "pointer") continue;
    if (n.matches(":disabled, [aria-disabled='true'], [type='submit'], [aria-haspopup], [aria-expanded]")) return null;
    // Teks dicek hanya untuk tombol berlabel pendek; kartu besar (judul, status) tidak dinilai dari isinya.
    const text = (n.textContent || "").trim();
    const label = `${n.getAttribute("aria-label") || ""} ${n.getAttribute("title") || ""} ${text.length <= 40 ? text : ""}`;
    return RISKY.test(label) || NOT_NAV.test(label) ? null : n;
  }
  return null;
}
const CAPTURE_MS = 8000;
function clearCapture() { delete document.documentElement.dataset.mrbobCapture; }
function captureOpen(el, activate) {
  if (!el || !el.isConnected) return;
  document.documentElement.dataset.mrbobCapture = `${Date.now() + CAPTURE_MS}:${activate ? 1 : 0}`;
  el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, composed: true, button: 0 }));
  setTimeout(() => { const v = document.documentElement.dataset.mrbobCapture; if (v && Number(v.split(":")[0]) <= Date.now()) clearCapture(); }, CAPTURE_MS + 50);
}
/** Satu titik masuk untuk klik tengah, Cmd/Ctrl+klik, dan menu klik kanan. */
function openInNewTab(target, activate) {
  const href = openHrefOf(target);
  if (href) { ipcRenderer.send("tab:open", href, activate); return true; }
  const el = clickableOf(target);
  if (el) { captureOpen(el, activate); return true; }
  return false;
}
const isOpenGesture = (e) => e.button === 1 || (e.button === 0 && (process.platform === "darwin" ? e.metaKey : e.ctrlKey));
window.addEventListener("mousedown", (e) => {
  if (!e.isTrusted) return;
  if (e.button === 0 && !isOpenGesture(e)) clearCapture(); // klik biasa membatalkan mode tangkap
  if (e.button === 1 && (openHrefOf(e.target) || clickableOf(e.target))) e.preventDefault(); // cegah autoscroll
}, true);
window.addEventListener("keydown", (e) => { if (e.isTrusted) clearCapture(); }, true);
window.addEventListener("auxclick", (e) => {
  if (!e.isTrusted || e.button !== 1) return;
  if (openInNewTab(e.target, e.shiftKey)) { e.preventDefault(); e.stopPropagation(); }
}, true);
window.addEventListener("click", (e) => {
  if (!e.isTrusted || !isOpenGesture(e)) return;
  if (openHrefOf(e.target) || clickableOf(e.target)) {
    e.preventDefault(); e.stopPropagation();
    openInNewTab(e.target, e.shiftKey);
  }
}, true);
let contextTarget = null;
window.addEventListener("contextmenu", (e) => {
  contextTarget = e.target;
  const a = e.target instanceof Element ? e.target.closest("a[href]") : null;
  ipcRenderer.send("tab:hint", a ? a.href : openHrefOf(e.target) || "", !a && !openHrefOf(e.target) && !!clickableOf(e.target));
}, true);
ipcRenderer.on("tab:capture", (_e, activate) => { if (contextTarget) openInNewTab(contextTarget, !!activate); });

try {
  // Jalan sebelum skrip halaman (Electron ≥ 35).
  contextBridge.executeInMainWorld({ func: patchMainWorld });
} catch {
  require("electron").webFrame.executeJavaScript(`(${patchMainWorld.toString()})()`);
}
