"use strict";
/**
 * Creative Dashboard — aplikasi desktop (Windows & Mac)
 *
 * - Membuka https://creative.lkbimrbob.com di jendela sendiri; login tersimpan.
 * - Tetap berjalan di tray / menu bar saat jendela ditutup, jadi Supabase Realtime terus mendengar.
 * - Notifikasi dari dashboard dibelokkan ke pop-up melayang (selalu di atas, termasuk di atas
 *   aplikasi layar penuh). Semua notifikasi hilang sendiri setelah 10 detik (v1.2.3).
 * - Autostart: menyala sendiri (tersembunyi di tray) saat komputer dinyalakan.
 * - v1.3.1: "Buka di tab baru" untuk semua tombol yang membuka halaman (menu, pencarian, notifikasi, kartu).
 * - v1.3.0: tab seperti Notion (klik tengah / klik kanan "Buka di tab baru") dan update langsung dari aplikasi.
 * - v1.2.0: semua pengaturan dikunci aktif (keputusan Owner 8 Des 2026: tidak bisa dimatikan anggota tim).
 */
const {
  app, BrowserWindow, WebContentsView, Tray, Menu, ipcMain, shell, nativeImage, screen, Notification, session, powerMonitor, powerSaveBlocker, clipboard, net,
} = require("electron");
const path = require("path");
const { acceptNotify } = require("./notify-guard");
const fs = require("fs");
const crypto = require("crypto");
const { spawn } = require("child_process");

const START_URL = process.env.MRBOB_URL || "https://creative.lkbimrbob.com/";
const ORIGIN = new URL(START_URL).origin;
const APP_NAME = "Creative Dashboard";
const IS_MAC = process.platform === "darwin";
const ASSETS = path.join(__dirname, "..", "assets");

app.setName(APP_NAME);
if (process.platform === "win32") app.setAppUserModelId("com.mrbob.creativedashboard");

/* ---------------- Pengaturan lokal ---------------- */
const SETTINGS_FILE = () => path.join(app.getPath("userData"), "pengaturan.json");
const DEFAULTS = {
  popup: true, autostart: true, startHidden: true, stickyImportant: true, keepAwake: true, systemNotif: false,
  setupDone: false, closeInfoShown: false, tabs: [], activeTab: 0,
};
// Dikunci aktif sejak v1.2.0: nilai di file pengaturan lama (bila pernah dimatikan) diabaikan.
const LOCKED = { popup: true, autostart: true, startHidden: true, stickyImportant: true, keepAwake: true, systemNotif: true };
let settings = { ...DEFAULTS, ...LOCKED };
function loadSettings() {
  try { settings = { ...DEFAULTS, ...JSON.parse(fs.readFileSync(SETTINGS_FILE(), "utf8")), ...LOCKED }; } catch { settings = { ...DEFAULTS, ...LOCKED }; }
}
function saveSettings() {
  try { fs.writeFileSync(SETTINGS_FILE(), JSON.stringify(settings, null, 2)); } catch { /* abaikan */ }
}

/* ---------------- Autostart ---------------- */
function applyAutostart() {
  if (!app.isPackaged) return; // saat pengembangan jangan daftarkan electron mentah
  app.setLoginItemSettings({
    openAtLogin: settings.autostart,
    openAsHidden: settings.startHidden, // macOS lama
    args: settings.startHidden ? ["--hidden"] : [], // Windows
    name: APP_NAME,
  });
}
function startedHidden() {
  if (process.argv.includes("--hidden")) return true;
  try { return IS_MAC && settings.startHidden && app.getLoginItemSettings().wasOpenedAtLogin; } catch { return false; }
}

/* ---------------- Jendela utama dengan tab (v1.3.0) ---------------- */
// Satu jendela, bar tab di atas (tabbar.html, mengisi webContents jendela), tiap tab satu WebContentsView
// di bawah bar. Seperti Notion: Cmd/Ctrl+T tab baru, Cmd/Ctrl+W tutup tab, klik tengah / Cmd+klik /
// klik kanan "Buka di tab baru". Daftar tab disimpan dan dipulihkan saat aplikasi dibuka lagi.
let mainWin = null;
let tray = null;
let quitting = false;
let unseen = 0;
const BAR_H = 40;
const MAX_TABS = 20;
/** @type {{id:number, view:Electron.WebContentsView, title:string, url:string, loading:boolean, favicon:string}[]} */
let tabs = [];
let activeId = null;
let nextTabId = 1;
const closedTabs = []; // url tab yang baru ditutup, untuk Cmd/Ctrl+Shift+T

function isOwnUrl(u) {
  try { return new URL(u).origin === ORIGIN; } catch { return false; }
}
function isMeetingAiUrl(u) {
  try {
    const url = new URL(u);
    return url.origin === ORIGIN && url.pathname === "/preview-dashboard/meeting-ai";
  } catch { return false; }
}
function openExternal(u) {
  try {
    const p = new URL(u).protocol;
    if (["http:", "https:", "mailto:", "whatsapp:", "tel:"].includes(p)) void shell.openExternal(u);
  } catch { /* abaikan */ }
}

const OFFLINE_HTML = (url) => `data:text/html;charset=utf-8,${encodeURIComponent(`<!doctype html><html lang="id"><meta charset="utf-8"><title>Tidak tersambung</title>
<style>body{font-family:system-ui,-apple-system,Segoe UI,sans-serif;display:grid;place-items:center;height:100vh;margin:0;background:#f4f6f8;color:#1b2430}
main{text-align:center;max-width:360px}button{margin-top:16px;height:40px;padding:0 18px;border:0;border-radius:10px;background:#0c819d;color:#fff;font-weight:600;cursor:pointer}
p{color:#5b6675;font-size:14px;line-height:1.5}</style>
<main><h2>Tidak bisa tersambung</h2><p>Cek internet. Aplikasi mencoba lagi otomatis tiap 15 detik.</p>
<button onclick="location.href='${url}'">Coba sekarang</button></main>
<script>setTimeout(()=>location.href='${url}',15000)</script></html>`)}`;

const tabOf = (wc) => tabs.find((t) => !t.view.webContents.isDestroyed() && t.view.webContents === wc);
const activeTab = () => tabs.find((t) => t.id === activeId) || tabs[0] || null;
function activeWC() { const t = activeTab(); return t && !t.view.webContents.isDestroyed() ? t.view.webContents : null; }
/** Tab pertama = tab "utama": hanya tab ini yang mengirim notifikasi & membunyikan suara, supaya
 *  notifikasi tidak dobel walau dashboard terbuka di banyak tab. */
function syncPrimary() {
  tabs.forEach((t, i) => { if (!t.view.webContents.isDestroyed()) t.view.webContents.setAudioMuted(i !== 0); });
}

function layoutTabs() {
  if (!mainWin || mainWin.isDestroyed()) return;
  const [w, h] = mainWin.getContentSize();
  for (const t of tabs) {
    t.view.setBounds({ x: 0, y: BAR_H, width: w, height: Math.max(0, h - BAR_H) });
    t.view.setVisible(t.id === activeId);
  }
  raiseGate();
}

let saveTimer = null;
function sendTabs() {
  if (mainWin && !mainWin.isDestroyed() && !mainWin.webContents.isDestroyed()) {
    mainWin.webContents.send("tabs:state", {
      active: activeId,
      tabs: tabs.map((t) => ({ id: t.id, title: t.title || "Memuat…", loading: t.loading, favicon: t.favicon })),
      mac: IS_MAC, fullscreen: mainWin.isFullScreen(),
    });
    const t = activeTab();
    mainWin.setTitle(t?.title ? `${t.title} — ${APP_NAME}` : APP_NAME);
  }
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    settings.tabs = tabs.map((t) => t.url).filter(isOwnUrl).slice(0, MAX_TABS);
    settings.activeTab = Math.max(0, tabs.findIndex((t) => t.id === activeId));
    saveSettings();
  }, 800);
}

function createTab(url = START_URL, { activate = true, index } = {}) {
  if (tabs.length >= MAX_TABS) { const t = tabs[tabs.length - 1]; void t.view.webContents.loadURL(url); activateTab(t.id); return t; }
  const view = new WebContentsView({
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true, sandbox: true, nodeIntegration: false,
      backgroundThrottling: false, // realtime & nada tetap jalan walau jendela disembunyikan
      autoplayPolicy: "no-user-gesture-required", // suara notifikasi tanpa harus klik dulu
      spellcheck: false,
    },
  });
  view.setBackgroundColor("#F4F6F8");
  const tab = { id: nextTabId++, view, title: "", url, loading: true, favicon: "" };
  const wc = view.webContents;
  wc.setUserAgent(`${wc.getUserAgent()} CreativeDesktop/${app.getVersion()}`);

  // Link target=_blank, klik tengah, Cmd/Ctrl+klik: halaman dashboard jadi tab baru, link luar ke browser.
  wc.setWindowOpenHandler(({ url: u, disposition }) => {
    if (isOwnUrl(u)) createTab(u, { activate: disposition !== "background-tab", index: tabs.indexOf(tab) + 1 });
    else openExternal(u);
    return { action: "deny" };
  });
  wc.on("will-navigate", (e, u) => {
    if (u.startsWith("data:")) return;
    if (!isOwnUrl(u)) { e.preventDefault(); openExternal(u); }
  });
  wc.on("did-start-loading", () => { tab.loading = true; sendTabs(); });
  wc.on("did-stop-loading", () => { tab.loading = false; sendTabs(); });
  wc.on("page-title-updated", (_e, title) => { tab.title = String(title || "").replace(/\s*[|—-]\s*Creative Dashboard.*$/i, "") || title; sendTabs(); });
  wc.on("page-favicon-updated", (_e, icons) => { tab.favicon = (icons || []).find((i) => /^https:\/\//.test(i)) || ""; sendTabs(); });
  // Dashboard baru menyalakan suara setelah ada klik (aturan browser). Di aplikasi ini suara
  // boleh tanpa klik, jadi kirim satu "klik" tiruan setelah halaman siap → nada QC berbunyi
  // walau aplikasi menyala tersembunyi sejak komputer hidup.
  wc.on("did-finish-load", () => {
    if (!isOwnUrl(wc.getURL())) return;
    // Versi aplikasi: sembunyikan tombol "Install aplikasi" (PWA) di menu profil & pengaturan.
    void wc.insertCSS(`div.py-1:has(> button[aria-label="Install aplikasi"]), div.py-1:has(> button[aria-label="Pengaturan aplikasi"]),
      div.py-1:has(> * > button[aria-label="Install aplikasi"]), div.py-1:has(> * > button[aria-label="Pengaturan aplikasi"]),
      button[aria-label="Install aplikasi"], button[aria-label="Pengaturan aplikasi"] { display: none !important; }`).catch(() => {});
    for (const ms of [1500, 4000, 9000]) {
      setTimeout(() => { if (!wc.isDestroyed()) void wc.executeJavaScript('window.dispatchEvent(new Event("pointerdown"))', true).catch(() => {}); }, ms);
    }
  });
  wc.on("did-fail-load", (_e, code, _desc, u, isMain) => {
    if (!isMain || code === -3) return; // -3 = dibatalkan (navigasi biasa)
    void wc.loadURL(OFFLINE_HTML(isOwnUrl(u) ? u : START_URL));
  });
  const onNav = (_e, u) => {
    if (isOwnUrl(u)) tab.url = u;
    // Sesi habis saat aplikasi menyala tersembunyi → tampilkan supaya bisa login lagi.
    try { if (isOwnUrl(u) && new URL(u).pathname.startsWith("/login") && mainWin && !mainWin.isVisible()) showMain(); } catch { /* abaikan */ }
    sendTabs(); updateTray();
  };
  wc.on("did-navigate", onNav);
  wc.on("did-navigate-in-page", (e, u, isMain) => { if (isMain) onNav(e, u); });
  wc.on("context-menu", (_e, params) => showContextMenu(tab, params));
  wc.on("before-input-event", (e, input) => { if (handleShortcut(input)) e.preventDefault(); });
  wc.on("focus", () => { unseen = 0; updateBadge(); });

  const at = Number.isInteger(index) ? Math.min(Math.max(index, 0), tabs.length) : tabs.length;
  tabs.splice(at, 0, tab);
  mainWin.contentView.addChildView(view);
  syncPrimary();
  void wc.loadURL(url);
  if (activate || activeId === null) activateTab(tab.id); else { layoutTabs(); sendTabs(); }
  return tab;
}

function activateTab(id) {
  if (!tabs.some((t) => t.id === id)) return;
  activeId = id;
  layoutTabs();
  const wc = activeWC();
  if (wc && mainWin?.isVisible()) focusMain();
  sendTabs();
}

function closeTab(id) {
  const i = tabs.findIndex((t) => t.id === id);
  if (i < 0) return;
  if (tabs.length === 1) { mainWin?.close(); return; } // tab terakhir: sembunyikan jendela (tetap di tray)
  const [t] = tabs.splice(i, 1);
  if (isOwnUrl(t.url)) { closedTabs.push(t.url); if (closedTabs.length > 10) closedTabs.shift(); }
  mainWin.contentView.removeChildView(t.view);
  if (!t.view.webContents.isDestroyed()) t.view.webContents.close();
  if (activeId === id) activeId = (tabs[i] || tabs[i - 1]).id;
  syncPrimary();
  activateTab(activeId);
}

function moveTab(id, to) {
  const from = tabs.findIndex((t) => t.id === id);
  if (from < 0 || !Number.isInteger(to)) return;
  const [t] = tabs.splice(from, 1);
  tabs.splice(Math.min(Math.max(to, 0), tabs.length), 0, t);
  syncPrimary();
  sendTabs();
}

function cycleTab(step) {
  if (tabs.length < 2) return;
  const i = tabs.findIndex((t) => t.id === activeId);
  activateTab(tabs[(i + step + tabs.length) % tabs.length].id);
}

/** Pintasan keyboard tab, dari halaman mana pun (juga saat fokus di bar tab). */
function handleShortcut(input) {
  if (input.type !== "keyDown") return false;
  const mod = IS_MAC ? input.meta : input.control;
  const key = String(input.key || "").toLowerCase();
  if (mod && !input.alt && /^[1-9]$/.test(key)) {
    const n = Number(key);
    const t = n === 9 ? tabs[tabs.length - 1] : tabs[n - 1];
    if (t) activateTab(t.id);
    return true;
  }
  if (input.control && key === "tab") { cycleTab(input.shift ? -1 : 1); return true; }
  if (IS_MAC && input.meta && input.shift && (key === "]" || key === "[" || key === "}" || key === "{")) { cycleTab(key === "]" || key === "}" ? 1 : -1); return true; }
  return false;
}

/** Menu klik kanan: buka di tab baru, salin link, edit teks, navigasi. */
function showContextMenu(tab, params) {
  const wc = tab.view.webContents;
  const hint = linkHints.get(wc.id);
  const fresh = hint && Date.now() - hint.at < 1500;
  const href = params.linkURL || (fresh ? hint.href : "");
  const items = [];
  if (href && isOwnUrl(href)) {
    items.push(
      { label: "Buka di tab baru", click: () => createTab(href, { activate: false, index: tabs.indexOf(tab) + 1 }) },
      { label: "Buka di tab baru lalu pindah", click: () => createTab(href, { activate: true, index: tabs.indexOf(tab) + 1 }) },
      { label: "Salin link", click: () => clipboard.writeText(href) },
      { type: "separator" },
    );
  } else if (href) {
    items.push({ label: "Buka di browser", click: () => openExternal(href) }, { label: "Salin link", click: () => clipboard.writeText(href) }, { type: "separator" });
  } else if (fresh && hint.capture) {
    // Tombol tanpa alamat tetap: diklik diam-diam di halaman, alamat tujuannya dibuka di tab baru.
    items.push(
      { label: "Buka di tab baru", click: () => wc.send("tab:capture", false) },
      { label: "Buka di tab baru lalu pindah", click: () => wc.send("tab:capture", true) },
      { type: "separator" },
    );
  }
  if (params.isEditable) {
    items.push({ role: "undo", label: "Urungkan" }, { role: "redo", label: "Ulangi" }, { type: "separator" },
      { role: "cut", label: "Potong" }, { role: "copy", label: "Salin" }, { role: "paste", label: "Tempel" }, { role: "selectAll", label: "Pilih semua" }, { type: "separator" });
  } else if (params.selectionText) {
    items.push({ role: "copy", label: "Salin" }, { type: "separator" });
  }
  if (params.mediaType === "image" && params.srcURL) items.push({ label: "Salin gambar", click: () => wc.copyImageAt(params.x, params.y) }, { type: "separator" });
  items.push(
    { label: "Kembali", enabled: wc.navigationHistory.canGoBack(), click: () => wc.navigationHistory.goBack() },
    { label: "Maju", enabled: wc.navigationHistory.canGoForward(), click: () => wc.navigationHistory.goForward() },
    { label: "Muat ulang", click: () => wc.reload() },
    { label: "Duplikat tab", click: () => createTab(tab.url, { activate: true, index: tabs.indexOf(tab) + 1 }) },
  );
  Menu.buildFromTemplate(items).popup({ window: mainWin });
}
// Petunjuk dari preload: alamat link/kartu (data-open-href), atau tombol yang bisa dicoba dibuka di tab baru.
const linkHints = new Map(); // webContents.id → { href, capture, at }
ipcMain.on("tab:hint", (e, href, capture) => {
  if (!tabOf(e.sender)) return;
  let u = "";
  try { u = href ? new URL(String(href), e.sender.getURL()).href : ""; } catch { u = ""; }
  linkHints.set(e.sender.id, { href: u, capture: !!capture, at: Date.now() });
});
ipcMain.on("tab:open", (e, href, activate) => {
  const t = tabOf(e.sender);
  if (!t) return;
  try {
    const u = new URL(String(href), e.sender.getURL()).href;
    if (isOwnUrl(u)) createTab(u, { activate: !!activate, index: tabs.indexOf(t) + 1 });
  } catch { /* abaikan */ }
});

// Dari bar tab.
ipcMain.on("tabs:ready", (e) => { if (mainWin && e.sender === mainWin.webContents) { sendTabs(); sendUpdate(); } });
ipcMain.on("tabs:activate", (e, id) => { if (mainWin && e.sender === mainWin.webContents) activateTab(Number(id)); });
ipcMain.on("tabs:close", (e, id) => { if (mainWin && e.sender === mainWin.webContents) closeTab(Number(id)); });
ipcMain.on("tabs:new", (e) => { if (mainWin && e.sender === mainWin.webContents) createTab(START_URL); });
ipcMain.on("tabs:move", (e, id, to) => { if (mainWin && e.sender === mainWin.webContents) moveTab(Number(id), Number(to)); });
ipcMain.on("tabs:menu", (e, id) => {
  if (!mainWin || e.sender !== mainWin.webContents) return;
  const t = tabs.find((x) => x.id === Number(id));
  if (!t) return;
  Menu.buildFromTemplate([
    { label: "Muat ulang", click: () => t.view.webContents.reload() },
    { label: "Duplikat tab", click: () => createTab(t.url, { index: tabs.indexOf(t) + 1 }) },
    { label: "Salin link", click: () => clipboard.writeText(t.url) },
    { type: "separator" },
    { label: "Tutup tab", click: () => closeTab(t.id) },
    { label: "Tutup tab lain", enabled: tabs.length > 1, click: () => { for (const x of [...tabs]) if (x.id !== t.id) closeTab(x.id); } },
    { label: "Tutup tab di kanan", enabled: tabs.indexOf(t) < tabs.length - 1, click: () => { for (const x of tabs.slice(tabs.indexOf(t) + 1)) closeTab(x.id); } },
  ]).popup({ window: mainWin });
});

function createMainWindow(showNow) {
  mainWin = new BrowserWindow({
    width: 1320, height: 860, minWidth: 380, minHeight: 560,
    show: false, title: APP_NAME, backgroundColor: "#F4F6F8", autoHideMenuBar: true,
    icon: path.join(ASSETS, "icon.png"),
    ...(IS_MAC ? { titleBarStyle: "hidden", trafficLightPosition: { x: 14, y: 13 } } : {}),
    webPreferences: { preload: path.join(__dirname, "tabbar-preload.js"), contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  void mainWin.loadFile(path.join(__dirname, "tabbar.html"));
  mainWin.webContents.on("before-input-event", (e, input) => { if (handleShortcut(input)) e.preventDefault(); });
  mainWin.on("resize", layoutTabs);
  for (const ev of ["enter-full-screen", "leave-full-screen", "maximize", "unmaximize"]) mainWin.on(ev, () => { layoutTabs(); sendTabs(); });

  mainWin.on("close", (e) => {
    if (quitting) return;
    e.preventDefault();
    mainWin.hide();
    if (IS_MAC) app.dock?.hide();
    if (!settings.closeInfoShown) {
      settings.closeInfoShown = true; saveSettings();
      pushPopup({
        id: "info-tray", title: APP_NAME,
        body: IS_MAC ? "Aplikasi tetap berjalan supaya notifikasi QC tetap masuk. Buka lagi lewat ikon Mr.BOB di bagian atas layar." : "Aplikasi tetap berjalan supaya notifikasi QC tetap masuk. Buka lagi lewat ikon Mr.BOB di pojok kanan bawah layar (klik ^ bila tidak terlihat).",
        urgent: false, local: true,
      });
    }
  });
  mainWin.on("focus", () => { unseen = 0; updateBadge(); mainWin.flashFrame(false); focusMain(); });

  // Pulihkan tab terakhir (hanya halaman dashboard sendiri).
  const saved = Array.isArray(settings.tabs) ? settings.tabs.filter((u) => typeof u === "string" && isOwnUrl(u)).slice(0, MAX_TABS) : [];
  const urls = saved.length ? saved : [START_URL];
  urls.forEach((u, i) => createTab(u, { activate: i === Math.min(Number(settings.activeTab) || 0, urls.length - 1) }));
  if (showNow) mainWin.once("ready-to-show", () => showMain());
}

/** Jendela utama memenuhi layar kerja tempat pengguna sedang bekerja (layar yang ada kursornya), supaya
 *  wallpaper tidak terlihat. Hanya ukuran yang diatur, bukan mode maximize/zoom, jadi tombol kecilkan,
 *  tutup, dan geser tetap normal. Layar penuh asli dibiarkan. */
function fillScreen() {
  if (!mainWin || mainWin.isDestroyed() || mainWin.isFullScreen()) return;
  const area = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
  if (IS_MAC) mainWin.setBounds(area);
  else { mainWin.setBounds(area); if (!mainWin.isMaximized()) mainWin.maximize(); }
}

let showing = false;
async function showMain(url) {
  if (!mainWin || mainWin.isDestroyed()) return;
  if (url && isOwnUrl(url)) { const wc = activeWC(); if (wc && wc.getURL() !== url) void wc.loadURL(url); }
  if (showing) return;
  showing = true;
  try {
    // Ikon Dock (aplikasi "regular") harus aktif sebelum jendela dipakai; tanpa itu macOS menganggap
    // aplikasi tanpa Dock, jadi jendela tidak bisa dikecilkan, layar penuh, atau ditutup.
    if (IS_MAC) {
      app.setActivationPolicy?.("regular");
      if (app.dock) await app.dock.show();
    }
    // Jendela masih terbuka (tidak disembunyikan/dikecilkan): cukup pindah ke jendela itu.
    // Ukuran, posisi, Space, dan layar penuhnya dibiarkan apa adanya.
    const wasHidden = !mainWin.isVisible();
    if (mainWin.isMinimized()) mainWin.restore();
    if (wasHidden) { fillScreen(); mainWin.show(); }
    if (IS_MAC) app.focus({ steal: true });
    mainWin.focus();
    focusMain();
  } finally { showing = false; }
}

/* ---------------- Notifikasi di atas layar (kartu kaca) ---------------- */
// Satu jendela kecil per notifikasi supaya efek kaca bawaan sistem memburamkan isi layar di belakangnya:
// macOS = vibrancy, Windows 11 = acrylic. Windows 10 (tanpa acrylic) memakai kartu gelap/terang biasa.
let popups = []; // {id,title,body,icon,url,urgent,sticky,at,local}
const cards = new Map(); // id → { win, height }
const recent = new Map(); // id → waktu, cegah dobel
const CARD_W = 360;
const GAP = 10;
const WIN_ACRYLIC = process.platform === "win32" && Number(process.getSystemVersion().split(".")[2] || 0) >= 22621;
const NATIVE_GLASS = IS_MAC || WIN_ACRYLIC;

function layoutCards() {
  const area = screen.getPrimaryDisplay().workArea;
  let offset = 12;
  for (const item of popups) {
    const c = cards.get(item.id);
    if (!c || c.win.isDestroyed()) continue;
    const h = Math.min(Math.max(c.height, 60), 260);
    const x = area.x + area.width - CARD_W - 12;
    const y = IS_MAC ? area.y + offset : area.y + area.height - offset - h; // Mac: kanan atas, Windows: kanan bawah
    c.win.setBounds({ x, y, width: CARD_W, height: h });
    offset += h + GAP;
    if (c.ready && !c.win.isVisible()) { c.win.showInactive(); c.win.setAlwaysOnTop(true, "screen-saver"); }
  }
}

function createCard(item) {
  const win = new BrowserWindow({
    width: CARD_W, height: 96, show: false, frame: false, resizable: false, movable: false,
    minimizable: false, maximizable: false, fullscreenable: false, skipTaskbar: true, hasShadow: true,
    alwaysOnTop: true, focusable: false, roundedCorners: true, type: IS_MAC ? "panel" : "toolbar",
    ...(IS_MAC ? { vibrancy: "popover", visualEffectState: "active", backgroundColor: "#00000000" }
      : WIN_ACRYLIC ? { backgroundMaterial: "acrylic", backgroundColor: "#00000000" } : { backgroundColor: "#1c2128" }),
    webPreferences: { preload: path.join(__dirname, "popup-preload.js"), contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  win.setAlwaysOnTop(true, "screen-saver"); // di atas aplikasi layar penuh / presentasi
  // skipTransformProcessType: tanpa ini Electron mengubah aplikasi jadi "tanpa Dock" setiap kartu muncul,
  // dan jendela utama jadi tidak bisa dikecilkan/ditutup.
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
  const entry = { win, height: 96, ready: false };
  cards.set(item.id, entry);
  win.webContents.once("did-finish-load", () => win.webContents.send("card", { ...item, glass: NATIVE_GLASS, mac: IS_MAC }));
  win.on("closed", () => { if (cards.get(item.id) === entry) cards.delete(item.id); });
  void win.loadFile(path.join(__dirname, "popup.html"));
}

function renderPopups() {
  const live = new Set(popups.map((p) => p.id));
  for (const [id, c] of cards) if (!live.has(id)) { cards.delete(id); if (!c.win.isDestroyed()) c.win.destroy(); }
  for (const item of popups) if (!cards.has(item.id)) createCard(item);
  layoutCards();
}

const URGENT = /\bqc\b|revisi|kpi|urgent|\bacc\b/i;
function pushPopup(n) {
  const id = String(n.id || `${n.title}|${n.body}`).slice(0, 200);
  const now = Date.now();
  for (const [k, t] of recent) if (now - t > 120000) recent.delete(k);
  if (recent.has(id)) return;
  recent.set(id, now);
  const item = {
    id, title: String(n.title || APP_NAME).slice(0, 80), body: String(n.body || "").slice(0, 300),
    icon: typeof n.icon === "string" && /^https:\/\//.test(n.icon) ? n.icon : "",
    url: typeof n.url === "string" && isOwnUrl(n.url) ? n.url : "",
    urgent: n.urgent ?? URGENT.test(`${n.url || ""} ${n.title || ""} ${n.body || ""}`),
    at: now, local: !!n.local,
  };
  item.sticky = false; // v1.2.3: semua notifikasi hilang sendiri setelah 10 detik
  if (!settings.popup && !item.local) {
    // Pop-up dimatikan: cukup lewat pusat notifikasi sistem.
    unseenAndSystem(item);
    return;
  }
  popups = [item, ...popups.filter((p) => p.id !== id)].slice(0, 4);
  renderPopups();

  if (!item.local) unseenAndSystem(item);
}
function unseenAndSystem(item) {
  if (!(mainWin && mainWin.isFocused())) { unseen += 1; updateBadge(); if (!IS_MAC) mainWin?.flashFrame(true); }
  if ((settings.systemNotif || !settings.popup) && Notification.isSupported()) {
    const sys = new Notification({ title: item.title, body: item.body, silent: true });
    sys.on("click", () => { showMain(item.url); dismiss(item.id); });
    sys.show();
  }
}

/* ---------------- Jaga aplikasi tetap bangun (macOS App Nap / sleep otomatis) ---------------- */
let awakeId = null;
function applyKeepAwake() {
  if (settings.keepAwake && awakeId === null) awakeId = powerSaveBlocker.start("prevent-app-suspension");
  if (!settings.keepAwake && awakeId !== null) { powerSaveBlocker.stop(awakeId); awakeId = null; }
}

/* ---------------- Jendela pengaturan (muncul otomatis saat pertama dibuka) ---------------- */
let setupWin = null;
function openSetup() {
  if (setupWin && !setupWin.isDestroyed()) { setupWin.show(); setupWin.focus(); return; }
  if (IS_MAC) void app.dock?.show();
  setupWin = new BrowserWindow({
    width: 480, height: 780, minWidth: 420, minHeight: 560, resizable: true, maximizable: false, fullscreenable: false,
    title: `Pengaturan ${APP_NAME}`, backgroundColor: "#11151b", autoHideMenuBar: true, show: false,
    icon: path.join(ASSETS, "icon.png"),
    webPreferences: { preload: path.join(__dirname, "setup-preload.js"), contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  void setupWin.loadFile(path.join(__dirname, "setup.html"));
  setupWin.once("ready-to-show", () => { setupWin.show(); setupWin.focus(); });
  setupWin.on("closed", () => {
    setupWin = null;
    if (!settings.setupDone) { settings.setupDone = true; saveSettings(); }
  });
}
const SETTING_KEYS = ["popup", "autostart", "startHidden", "stickyImportant", "keepAwake", "systemNotif"];
ipcMain.handle("setup:get", () => ({ ...settings, mac: IS_MAC, version: app.getVersion() }));
// v1.2.0: pengaturan tidak bisa diubah dari layar mana pun; permintaan ubah diabaikan.
ipcMain.handle("setup:set", () => ({ ...settings }));
void SETTING_KEYS;
ipcMain.on("setup:test", () => pushPopup({
  id: `tes-${Date.now()}`, title: "Tes notifikasi", body: "Contoh notifikasi QC. Hilang sendiri setelah 10 detik.",
  urgent: true, local: !settings.popup ? false : true,
}));
ipcMain.on("setup:done", () => {
  settings.setupDone = true; saveSettings();
  // macOS/Windows menanyakan izin notifikasi sistem pada notifikasi pertama; dipicu sekali di sini.
  if (Notification.isSupported()) new Notification({ title: APP_NAME, body: "Notifikasi aktif. Aplikasi berjalan di latar.", silent: true }).show();
  setupWin?.close();
  showMain();
});
function dismiss(id) {
  popups = popups.filter((p) => p.id !== id);
  renderPopups();
}

ipcMain.on("popup:resize", (e, height) => {
  for (const c of cards.values()) {
    if (c.win.isDestroyed() || c.win.webContents !== e.sender || !Number.isFinite(height)) continue;
    c.height = Math.ceil(height); c.ready = true;
  }
  layoutCards();
});
ipcMain.on("popup:open", (_e, id) => {
  const item = popups.find((p) => p.id === id);
  dismiss(id);
  if (item) showMain(item.url);
});
ipcMain.on("popup:close", (_e, id) => dismiss(id));

// Notifikasi dari halaman dashboard (lewat preload.js). Hanya dari jendela utama.
ipcMain.on("desktop:notify", (e, n) => {
  if (!acceptNotify(tabs, e.sender, n)) return; // tab mana pun milik app ini (lihat notify-guard.js)
  pushPopup(n);
});

/* ---------------- Tray / menu bar ---------------- */
function trayImage() {
  const img = nativeImage.createFromPath(path.join(ASSETS, IS_MAC ? "tray-mac.png" : "tray.png"));
  if (IS_MAC) img.setTemplateImage(false);
  return img;
}
function updateBadge() {
  if (IS_MAC) app.setBadgeCount(unseen);
  updateTray();
}
function updateTray() {
  if (!tray) return;
  tray.setToolTip(unseen ? `${APP_NAME} — ${unseen} notifikasi baru` : `${APP_NAME} — aktif, mendengarkan notifikasi`);
  const menu = Menu.buildFromTemplate([
    { label: unseen ? `Buka ${APP_NAME} (${unseen} baru)` : `Buka ${APP_NAME}`, click: () => showMain() },
    { label: "Muat ulang halaman", click: () => { activeWC()?.reload(); } },
    ...(update.status === "available" || update.status === "error" ? [{ label: `Update ke versi ${update.version}`, click: () => { showMain(); void installUpdate(); } }]
      : update.status === "downloading" ? [{ label: `Mengunduh update… ${update.progress}%`, enabled: false }]
      : [{ label: "Periksa update", click: () => void checkUpdate(true) }]),
    { type: "separator" },
    { label: "Status aplikasi…", click: () => openSetup() },
    {
      label: "Coba notifikasi", click: () => pushPopup({
        id: `tes-${Date.now()}`, title: "Tes notifikasi", body: "Notifikasi seperti ini muncul di atas semua jendela. Hilang sendiri setelah 10 detik.",
        urgent: true, local: true,
      }),
    },
    { type: "separator" },
    { label: `Versi ${app.getVersion()}`, enabled: false },
    { label: `Keluar dari ${APP_NAME}`, click: () => { quitting = true; app.quit(); } },
  ]);
  tray.setContextMenu(menu);
}
function createTray() {
  tray = new Tray(trayImage());
  tray.on("click", () => { if (!IS_MAC) showMain(); });
  tray.on("double-click", () => showMain());
  updateTray();
}

/* ---------------- Menu aplikasi (salin/tempel di Mac butuh menu Edit; pintasan tab) ---------------- */
function setAppMenu() {
  const zoom = (d) => { const wc = activeWC(); if (wc) wc.setZoomLevel(d === 0 ? 0 : wc.getZoomLevel() + d); };
  const template = [
    ...(IS_MAC ? [{ role: "appMenu" }] : []),
    {
      label: "File", submenu: [
        { label: "Tab baru", accelerator: "CmdOrCtrl+T", click: () => { showMain(); createTab(START_URL); } },
        { label: "Buka lagi tab yang ditutup", accelerator: "CmdOrCtrl+Shift+T", click: () => { const u = closedTabs.pop(); if (u) createTab(u); } },
        { label: "Tutup tab", accelerator: "CmdOrCtrl+W", click: () => { if (activeTab()) closeTab(activeTab().id); } },
        { type: "separator" },
        { label: "Periksa update…", click: () => void checkUpdate(true) },
      ],
    },
    { role: "editMenu", label: "Edit" },
    {
      label: "Tampilan", submenu: [
        { label: "Muat ulang", accelerator: "CmdOrCtrl+R", click: () => activeWC()?.reload() },
        { label: "Muat ulang paksa", accelerator: "CmdOrCtrl+Shift+R", click: () => activeWC()?.reloadIgnoringCache() },
        { label: "Kembali", accelerator: IS_MAC ? "Cmd+[" : "Alt+Left", click: () => activeWC()?.navigationHistory.goBack() },
        { label: "Maju", accelerator: IS_MAC ? "Cmd+]" : "Alt+Right", click: () => activeWC()?.navigationHistory.goForward() },
        { type: "separator" },
        { label: "Ukuran asli", accelerator: "CmdOrCtrl+0", click: () => zoom(0) },
        { label: "Perbesar", accelerator: "CmdOrCtrl+=", click: () => zoom(0.5) },
        { label: "Perkecil", accelerator: "CmdOrCtrl+-", click: () => zoom(-0.5) },
        { type: "separator" }, { role: "togglefullscreen", label: "Layar penuh" },
      ],
    },
    {
      label: "Tab", submenu: [
        { label: "Tab berikutnya", accelerator: "Ctrl+Tab", click: () => cycleTab(1) },
        { label: "Tab sebelumnya", accelerator: "Ctrl+Shift+Tab", click: () => cycleTab(-1) },
        { type: "separator" },
        { role: "minimize", label: "Kecilkan" },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

/* ---------------- Update dari dalam aplikasi (v1.3.0) ---------------- */
// Aplikasi membaca desktop/latest.json di website (diperbarui tiap rilis lewat scripts/release-manifest.js).
// Ada versi baru → tombol "Update" di bar tab. Diklik: unduh, cek SHA-256, pasang, lalu buka ulang sendiri.
// Mac: zip diekstrak lalu Creative Dashboard.app diganti. Windows: installer dijalankan diam-diam (/S).
const MANIFEST_URL = process.env.MRBOB_UPDATE_URL || `${ORIGIN}/desktop/latest.json`;
const PLATFORM_KEY = process.env.MRBOB_UPDATE_PLATFORM || (IS_MAC ? `mac-${process.arch}` : process.platform === "win32" ? "win-x64" : "");
let update = { status: "idle", version: "", progress: 0, error: "" }; // idle | available | downloading | installing | error
let updateInfo = null;

function newer(a, b) {
  const pa = String(a).split(".").map((n) => parseInt(n, 10) || 0), pb = String(b).split(".").map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) { if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0); }
  return false;
}
function sendUpdate() {
  if (mainWin && !mainWin.isDestroyed() && !mainWin.webContents.isDestroyed()) mainWin.webContents.send("update:state", update);
  syncGate();
  if (gate && !gate.webContents.isDestroyed()) gate.webContents.send("update:state", update);
  updateTray();
}

/* Layar update: selama ada versi baru, jendela utama ditutup layar di tengah (WebContentsView paling atas)
   yang hanya bisa dilanjutkan dengan menekan Update sekarang. Bila update gagal, ada Coba lagi dan Keluar. */
let gate = null;
function focusMain() {
  const wc = gate && !gate.webContents.isDestroyed() ? gate.webContents : activeWC();
  wc?.focus();
}
function raiseGate() {
  if (!gate || !mainWin || mainWin.isDestroyed()) return;
  const [w, h] = mainWin.getContentSize();
  mainWin.contentView.addChildView(gate); // menambahkan lagi view yang sama memindahkannya ke paling atas
  gate.setBounds({ x: 0, y: 0, width: w, height: h });
}
function syncGate() {
  if (!mainWin || mainWin.isDestroyed()) return;
  if (update.status === "idle") {
    if (gate) {
      mainWin.contentView.removeChildView(gate);
      if (!gate.webContents.isDestroyed()) gate.webContents.close();
      gate = null;
    }
    return;
  }
  if (!gate) {
    gate = new WebContentsView({ webPreferences: { preload: path.join(__dirname, "update-gate-preload.js"), contextIsolation: true, sandbox: true, nodeIntegration: false } });
    gate.setBackgroundColor("#00000000");
    void gate.webContents.loadFile(path.join(__dirname, "update-gate.html"));
    raiseGate();
    if (mainWin.isVisible()) gate.webContents.focus();
  } else raiseGate();
}
function setUpdate(patch) { update = { ...update, ...patch }; sendUpdate(); }

/** Link Google Drive "lihat file" → link unduh langsung (tanpa halaman peringatan virus untuk file besar). */
function directUrl(u) {
  const m = /drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:.*&)?id=)([\w-]{20,})/.exec(u);
  return m ? `https://drive.usercontent.google.com/download?id=${m[1]}&export=download&confirm=t` : u;
}

async function checkUpdate(manual = false) {
  if (!app.isPackaged && !process.env.MRBOB_UPDATE_URL) return;
  if (["downloading", "installing"].includes(update.status)) return;
  try {
    const res = await net.fetch(`${MANIFEST_URL}?t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const m = await res.json();
    const file = m && m[PLATFORM_KEY];
    if (m && newer(m.version, app.getVersion()) && file && /^https:\/\//.test(file.url) && /^[a-f0-9]{64}$/i.test(file.sha256 || "")) {
      updateInfo = { version: String(m.version), notes: String(m.notes || ""), url: directUrl(file.url), sha256: file.sha256.toLowerCase(), size: Number(file.size) || 0 };
      const first = update.version !== updateInfo.version;
      setUpdate({ status: "available", version: updateInfo.version, notes: updateInfo.notes, error: "", progress: 0 });
      if (first) {
        void showMain(); // layar update di tengah muncul langsung, juga bila aplikasi sedang disembunyikan di tray
      }
    } else if (manual) {
      pushPopup({ id: `update-none-${Date.now()}`, title: APP_NAME, body: `Sudah versi terbaru (${app.getVersion()}).`, urgent: false, local: true });
    }
  } catch (err) {
    if (manual) pushPopup({ id: `update-err-${Date.now()}`, title: "Gagal memeriksa update", body: String(err?.message || err), urgent: false, local: true });
  }
}

function download(url, dest, size) {
  return new Promise((resolve, reject) => {
    const req = net.request({ url, redirect: "follow" });
    req.on("response", (res) => {
      if (res.statusCode !== 200) { reject(new Error(`Unduhan gagal (HTTP ${res.statusCode})`)); return; }
      if (/text\/html/i.test(String(res.headers["content-type"] || ""))) { reject(new Error("Link unduhan tidak mengarah ke file (cek izin berbagi di Drive).")); return; }
      const total = Number(res.headers["content-length"]) || size || 0;
      const out = fs.createWriteStream(dest);
      const hash = crypto.createHash("sha256");
      let got = 0, last = 0;
      res.on("data", (chunk) => {
        out.write(chunk); hash.update(chunk); got += chunk.length;
        const p = total ? Math.min(99, Math.floor((got / total) * 100)) : 0;
        if (p !== last) { last = p; setUpdate({ progress: p }); }
      });
      res.on("end", () => out.end(() => resolve(hash.digest("hex"))));
      res.on("error", reject);
    });
    req.on("error", reject);
    req.end();
  });
}

function sh(q) { return `'${String(q).replace(/'/g, `'\\''`)}'`; }

async function installUpdate() {
  if (!updateInfo || ["downloading", "installing"].includes(update.status)) return;
  const dir = path.join(app.getPath("temp"), `creative-dashboard-update-${updateInfo.version}`);
  try {
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
    setUpdate({ status: "downloading", progress: 0, error: "" });
    const file = path.join(dir, IS_MAC ? "update.zip" : "update.exe");
    const digest = await download(updateInfo.url, file, updateInfo.size);
    if (digest !== updateInfo.sha256) throw new Error("File update tidak cocok (SHA-256 beda). Coba lagi nanti.");
    setUpdate({ status: "installing", progress: 100 });

    if (IS_MAC) {
      const unzip = path.join(dir, "new");
      await run("/usr/bin/ditto", ["-x", "-k", file, unzip]);
      const appName = fs.readdirSync(unzip).find((n) => n.endsWith(".app"));
      if (!appName) throw new Error("Isi update tidak berisi aplikasi.");
      const target = path.resolve(process.execPath, "..", "..", ".."); // …/Creative Dashboard.app
      if (!target.endsWith(".app")) throw new Error("Lokasi aplikasi tidak dikenali.");
      const fresh = path.join(unzip, appName);
      const script = path.join(dir, "pasang.sh");
      fs.writeFileSync(script, `#!/bin/bash
while kill -0 ${process.pid} 2>/dev/null; do sleep 0.3; done
T=${sh(target)}; N=${sh(fresh)}
xattr -cr "$N"; codesign --force --deep -s - "$N" >/dev/null 2>&1
if rm -rf "$T.lama" && mv "$T" "$T.lama" && mv "$N" "$T"; then rm -rf "$T.lama"; open "$T"
else [ -d "$T.lama" ] && [ ! -d "$T" ] && mv "$T.lama" "$T"; open "$T"; open -R "$N"; fi
`, { mode: 0o755 });
      await launchDetached("/bin/bash", [script]);
    } else {
      // Installer menutup aplikasi lama, memasang, lalu membuka aplikasi baru (mode diam /S).
      await launchDetached(file, ["/S"]);
    }
    quitting = true;
    setTimeout(() => app.quit(), 400);
  } catch (err) {
    setUpdate({ status: "error", error: String(err?.message || err) });
  }
}
function launchDetached(cmd, args) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { detached: true, stdio: "ignore" });
    p.once("error", (err) => reject(new Error(`Pemasang tidak bisa dijalankan: ${err.message}`)));
    p.once("spawn", () => { p.unref(); resolve(); });
  });
}
function run(cmd, args) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: "ignore" });
    p.on("error", reject);
    p.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`${path.basename(cmd)} gagal (${code})`))));
  });
}
ipcMain.on("update:install", (e) => {
  const fromGate = gate && !gate.webContents.isDestroyed() && e.sender === gate.webContents;
  if (fromGate || (mainWin && e.sender === mainWin.webContents)) void installUpdate();
});
ipcMain.on("gate:ready", (e) => { if (gate && e.sender === gate.webContents) e.sender.send("update:state", update); });
ipcMain.on("gate:quit", (e) => { if (gate && e.sender === gate.webContents) { quitting = true; app.quit(); } });
ipcMain.handle("meeting:microphone-settings", async (e) => {
  if (!isMeetingAiUrl(e.sender.getURL()) || !isMeetingAiUrl(e.senderFrame?.url)) return false;
  const target = IS_MAC
    ? "x-apple.systempreferences:com.apple.preference.security?Privacy_Microphone"
    : process.platform === "win32" ? "ms-settings:privacy-microphone" : null;
  if (!target) return false;
  await shell.openExternal(target);
  return true;
});

/* ---------------- Izin browser ---------------- */
function setupPermissions() {
  const allowed = new Set(["notifications", "clipboard-sanitized-write", "clipboard-read", "fullscreen"]);
  const fromOwn = (u) => !u || isOwnUrl(u);
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb, details) => {
    if (perm === "media") {
      return cb(isMeetingAiUrl(details?.requestingUrl || wc.getURL()) &&
        details?.mediaTypes?.length === 1 && details.mediaTypes[0] === "audio");
    }
    cb(allowed.has(perm) && fromOwn(details?.requestingUrl || wc.getURL()));
  });
  session.defaultSession.setPermissionCheckHandler((wc, perm, origin, details) => {
    if (perm === "media") return details?.mediaType !== "video" &&
      details?.isMainFrame !== false && isOwnUrl(origin) &&
      isMeetingAiUrl(details?.requestingUrl || wc?.getURL());
    return allowed.has(perm) && fromOwn(origin);
  });
}

/* ---------------- Mulai ---------------- */
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => showMain());
  app.whenReady().then(() => {
    loadSettings();
    applyAutostart();
    setupPermissions();
    setAppMenu();
    createTray();
    const hidden = startedHidden();
    if (IS_MAC && hidden) app.dock?.hide();
    applyKeepAwake();
    createMainWindow(!hidden || !settings.setupDone);
    if (!settings.setupDone) setTimeout(openSetup, 1200);
    setTimeout(() => void checkUpdate(), 20000);
    setInterval(() => void checkUpdate(), 3 * 60 * 60 * 1000);

    // Bangun dari sleep → sambung ulang realtime (hanya bila jendela tidak sedang dipakai).
    powerMonitor.on("resume", () => setTimeout(() => {
      if (mainWin && !mainWin.isVisible()) for (const t of tabs) if (!t.view.webContents.isDestroyed()) t.view.webContents.reload();
    }, 4000));
  });
  app.on("activate", () => showMain());
  app.on("before-quit", () => { quitting = true; });
  app.on("window-all-closed", () => { /* tetap berjalan di tray */ });
}
