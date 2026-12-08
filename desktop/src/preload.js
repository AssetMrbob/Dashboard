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
  if (window.PushManager) {
    PushManager.prototype.getSubscription = function () { return Promise.resolve(null); };
    PushManager.prototype.subscribe = function () { return Promise.reject(new DOMException("Aplikasi desktop memakai realtime", "NotSupportedError")); };
  }
}

try {
  // Jalan sebelum skrip halaman (Electron ≥ 35).
  contextBridge.executeInMainWorld({ func: patchMainWorld });
} catch {
  require("electron").webFrame.executeJavaScript(`(${patchMainWorld.toString()})()`);
}
