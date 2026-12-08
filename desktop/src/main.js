"use strict";
/**
 * Creative Dashboard — aplikasi desktop (Windows & Mac)
 *
 * - Membuka https://creative.lkbimrbob.com di jendela sendiri; login tersimpan.
 * - Tetap berjalan di tray / menu bar saat jendela ditutup, jadi Supabase Realtime terus mendengar.
 * - Notifikasi dari dashboard dibelokkan ke pop-up melayang (selalu di atas, termasuk di atas
 *   aplikasi layar penuh). Semua notifikasi hilang sendiri setelah 10 detik (v1.2.3).
 * - Autostart: menyala sendiri (tersembunyi di tray) saat komputer dinyalakan.
 * - v1.2.0: semua pengaturan dikunci aktif (keputusan Owner 8 Des 2026: tidak bisa dimatikan anggota tim).
 */
const {
  app, BrowserWindow, Tray, Menu, ipcMain, shell, nativeImage, screen, Notification, session, powerMonitor, powerSaveBlocker,
} = require("electron");
const path = require("path");
const fs = require("fs");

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
  setupDone: false, closeInfoShown: false,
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

/* ---------------- Jendela utama ---------------- */
let mainWin = null;
let tray = null;
let quitting = false;
let unseen = 0;

function isOwnUrl(u) {
  try { return new URL(u).origin === ORIGIN; } catch { return false; }
}
function openExternal(u) {
  try {
    const p = new URL(u).protocol;
    if (["http:", "https:", "mailto:", "whatsapp:", "tel:"].includes(p)) void shell.openExternal(u);
  } catch { /* abaikan */ }
}

const OFFLINE_HTML = (url) => `data:text/html;charset=utf-8,${encodeURIComponent(`<!doctype html><html lang="id"><meta charset="utf-8"><title>${APP_NAME}</title>
<style>body{font-family:system-ui,-apple-system,Segoe UI,sans-serif;display:grid;place-items:center;height:100vh;margin:0;background:#f4f6f8;color:#1b2430}
main{text-align:center;max-width:360px}button{margin-top:16px;height:40px;padding:0 18px;border:0;border-radius:10px;background:#0c819d;color:#fff;font-weight:600;cursor:pointer}
p{color:#5b6675;font-size:14px;line-height:1.5}</style>
<main><h2>Tidak bisa tersambung</h2><p>Cek internet. Aplikasi mencoba lagi otomatis tiap 15 detik.</p>
<button onclick="location.href='${url}'">Coba sekarang</button></main>
<script>setTimeout(()=>location.href='${url}',15000)</script></html>`)}`;

function createMainWindow(showNow) {
  mainWin = new BrowserWindow({
    width: 1320, height: 860, minWidth: 380, minHeight: 560,
    show: false, title: APP_NAME, backgroundColor: "#F4F6F8", autoHideMenuBar: true,
    icon: path.join(ASSETS, "icon.png"),
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true, sandbox: true, nodeIntegration: false,
      backgroundThrottling: false, // realtime & nada tetap jalan walau jendela disembunyikan
      autoplayPolicy: "no-user-gesture-required", // suara notifikasi tanpa harus klik dulu
      spellcheck: false,
    },
  });
  const wc = mainWin.webContents;
  wc.setUserAgent(`${wc.getUserAgent()} CreativeDesktop/${app.getVersion()}`);

  // Link luar (WhatsApp, Drive, Instagram, dll.) dibuka di browser biasa.
  wc.setWindowOpenHandler(({ url }) => {
    if (isOwnUrl(url)) { void mainWin.loadURL(url); } else { openExternal(url); }
    return { action: "deny" };
  });
  wc.on("will-navigate", (e, url) => {
    if (url.startsWith("data:")) return;
    if (!isOwnUrl(url)) { e.preventDefault(); openExternal(url); }
  });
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
  wc.on("did-fail-load", (_e, code, _desc, url, isMain) => {
    if (!isMain || code === -3) return; // -3 = dibatalkan (navigasi biasa)
    void mainWin.loadURL(OFFLINE_HTML(isOwnUrl(url) ? url : START_URL));
  });
  // Sesi habis saat aplikasi menyala tersembunyi → tampilkan supaya bisa login lagi.
  wc.on("did-navigate", (_e, url) => {
    try { if (isOwnUrl(url) && new URL(url).pathname.startsWith("/login") && !mainWin.isVisible()) showMain(); } catch { /* abaikan */ }
    updateTray();
  });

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
  mainWin.on("focus", () => { unseen = 0; updateBadge(); mainWin.flashFrame(false); });

  void mainWin.loadURL(START_URL);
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
  if (url && isOwnUrl(url) && mainWin.webContents.getURL() !== url) void mainWin.loadURL(url);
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
  if (!mainWin || e.sender !== mainWin.webContents || !n || typeof n !== "object") return;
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
    { label: "Muat ulang halaman", click: () => { mainWin?.webContents.reload(); } },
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

/* ---------------- Menu aplikasi (salin/tempel di Mac butuh menu Edit) ---------------- */
function setAppMenu() {
  const template = [
    ...(IS_MAC ? [{ role: "appMenu" }] : []),
    { role: "editMenu", label: "Edit" },
    {
      label: "Tampilan", submenu: [
        { role: "reload", label: "Muat ulang" }, { role: "forceReload", label: "Muat ulang paksa" },
        { type: "separator" }, { role: "resetZoom", label: "Ukuran asli" }, { role: "zoomIn", label: "Perbesar" }, { role: "zoomOut", label: "Perkecil" },
        { type: "separator" }, { role: "togglefullscreen", label: "Layar penuh" },
      ],
    },
    { role: "windowMenu", label: "Jendela" },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

/* ---------------- Izin browser ---------------- */
function setupPermissions() {
  const allowed = new Set(["notifications", "clipboard-sanitized-write", "clipboard-read", "fullscreen"]);
  const fromOwn = (u) => !u || isOwnUrl(u);
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb, details) => cb(allowed.has(perm) && fromOwn(details?.requestingUrl || wc.getURL())));
  session.defaultSession.setPermissionCheckHandler((_wc, perm, origin) => allowed.has(perm) && fromOwn(origin));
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

    // Bangun dari sleep → sambung ulang realtime (hanya bila jendela tidak sedang dipakai).
    powerMonitor.on("resume", () => setTimeout(() => {
      if (mainWin && !mainWin.isVisible()) mainWin.webContents.reload();
    }, 4000));
  });
  app.on("activate", () => showMain());
  app.on("before-quit", () => { quitting = true; });
  app.on("window-all-closed", () => { /* tetap berjalan di tray */ });
}
