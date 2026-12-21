import { notificationCategory, type NotificationCategory } from "@/lib/notifications-v3";

/** Preferensi suara notifikasi per pengguna. */
/** Nada sintetis bawaan (satu nada untuk semua jenis notifikasi). */
export type SynthToneId = "lembut" | "tetes" | "denting";
/** "tim" = rekaman suara tim, berbeda per jenis notifikasi (lihat SOUND_FILES). */
export type ToneId = SynthToneId | "tim";
/** hidden = kategori notifikasi yang dimatikan (tidak tampil, tidak berbunyi, tidak dikirim ke HP). */
export type SoundPrefs = { enabled: boolean; volume: number; tone: ToneId; importantOnly: boolean; hidden: NotificationCategory[] };
export const DEFAULT_PREFS: SoundPrefs = { enabled: true, volume: 0.8, tone: "tim", importantOnly: false, hidden: [] };
/** Urutan & nama kategori di pengaturan "Tampilkan notifikasi". */
export const NOTIF_CATEGORY_OPTIONS: { id: NotificationCategory; label: string }[] = [
  { id: "QC", label: "QC" },
  { id: "To-do", label: "To-do & ACC" },
  { id: "Laporan", label: "Laporan harian" },
  { id: "Request", label: "Request" },
  { id: "Konten", label: "Konten & naskah" },
  { id: "Booking", label: "Jadwal take" },
  { id: "KPI", label: "KPI" },
  { id: "Lainnya", label: "Lainnya" },
];
const CATEGORY_IDS = new Set<string>(NOTIF_CATEGORY_OPTIONS.map((c) => c.id));
export function normalizeHidden(raw: unknown): NotificationCategory[] {
  if (!Array.isArray(raw)) return [];
  return NOTIF_CATEGORY_OPTIONS.map((c) => c.id).filter((id) => raw.includes(id) && CATEGORY_IDS.has(id));
}
/** Notifikasi ditampilkan bila kategorinya tidak dimatikan. */
export function shouldShow(prefs: Pick<SoundPrefs, "hidden">, n: { kind: string; link: string | null }): boolean {
  return !prefs.hidden.length || !prefs.hidden.includes(notificationCategory(n));
}
export const TONES: { id: ToneId; label: string }[] = [
  { id: "tim", label: "Suara tim" },
  { id: "lembut", label: "Lembut" },
  { id: "tetes", label: "Tetes" },
  { id: "denting", label: "Denting" },
];

type Note = { freq: number; at: number; dur: number; type: OscillatorType; gain: number };
/** Nada pendek (0,5–0,9 dtk), volume rendah, attack/decay halus supaya tidak mengagetkan. */
export const TONE_NOTES: Record<SynthToneId, Note[]> = {
  lembut: [
    { freq: 659.25, at: 0, dur: 0.32, type: "triangle", gain: 0.9 },
    { freq: 987.77, at: 0.14, dur: 0.46, type: "triangle", gain: 0.8 },
  ],
  tetes: [{ freq: 880, at: 0, dur: 0.5, type: "triangle", gain: 0.95 }],
  denting: [
    { freq: 1318.5, at: 0, dur: 0.75, type: "triangle", gain: 0.85 },
    { freq: 1975.5, at: 0.02, dur: 0.6, type: "sine", gain: 0.35 },
  ],
};
export function toneDuration(tone: SynthToneId): number {
  return Math.max(...TONE_NOTES[tone].map((n) => n.at + n.dur));
}

export function clampVolume(v: unknown): number {
  const n = typeof v === "number" && Number.isFinite(v) ? v : DEFAULT_PREFS.volume;
  return Math.min(1, Math.max(0, Math.round(n * 100) / 100));
}

/** Rapikan data dari penyimpanan (database/perangkat); nilai rusak kembali ke default. */
export function normalizePrefs(raw: unknown): SoundPrefs {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  // Nada tunggal: semua akun memakai Suara tim, nilai lama di penyimpanan diabaikan.
  const tone: ToneId = "tim";
  return {
    enabled: typeof r.enabled === "boolean" ? r.enabled : DEFAULT_PREFS.enabled,
    volume: clampVolume(r.volume),
    tone,
    importantOnly: typeof r.importantOnly === "boolean" ? r.importantOnly : DEFAULT_PREFS.importantOnly,
    hidden: normalizeHidden(r.hidden),
  };
}

/** Notifikasi penting: QC, ACC to-do, pengingat laporan, request. Booking/konten/KPI/lainnya tidak. */
export function isImportant(n: { kind: string; link: string | null }): boolean {
  if (n.kind.startsWith("kpi_")) return true; // pengingat KPI terjadwal selalu penting
  const c = notificationCategory(n);
  return c === "QC" || c === "To-do" || c === "Laporan" || c === "Request";
}

export function shouldPlay(prefs: SoundPrefs, n: { kind: string; link: string | null }): boolean {
  if (!prefs.enabled || prefs.volume <= 0 || !shouldShow(prefs, n)) return false;
  return prefs.importantOnly ? isImportant(n) : true;
}

type Row = { id: string; created_at: string };
/**
 * Notifikasi yang benar-benar baru: belum pernah terlihat di sesi ini DAN dibuat setelah
 * halaman mulai memantau (minus toleransi jam). Notifikasi lama, hasil refresh, atau
 * reconnect tidak dianggap baru.
 */
export function findNew(rows: Row[], known: Set<string>, since: number, skewMs = 120_000): Row[] {
  return rows.filter((r) => !known.has(r.id) && Date.parse(r.created_at) >= since - skewMs);
}

/** Penyimpanan klaim lintas tab (localStorage). Disuntikkan agar bisa diuji. */
export type ClaimStore = { get(key: string): string | null; set(key: string, value: string): void };
const CLAIM_KEY = "mrbob:notif-sounded";
const CLAIM_MAX = 200;

/**
 * Satu notifikasi hanya berbunyi sekali di seluruh tab: tab pertama yang mencatat id-nya
 * menang. Panggil di dalam kunci (navigator.locks) supaya baca-tulis tidak balapan.
 */
export function claimOnce(store: ClaimStore, id: string): boolean {
  let list: string[] = [];
  try { const v = JSON.parse(store.get(CLAIM_KEY) ?? "[]"); if (Array.isArray(v)) list = v.filter((x) => typeof x === "string"); } catch { list = []; }
  if (list.includes(id)) return false;
  list.push(id);
  store.set(CLAIM_KEY, JSON.stringify(list.slice(-CLAIM_MAX)));
  return true;
}

/**
 * Bunyikan nada hanya bila tab ini siap (audio sudah aktif) dan berhasil mengklaim notifikasinya.
 * Tab yang audionya belum siap tidak boleh mengklaim, kalau tidak klaimnya terbuang dan tidak ada tab yang berbunyi.
 */
export async function playIfClaimed(id: string, ready: boolean, claim: (id: string) => Promise<boolean>, play: () => boolean): Promise<boolean> {
  if (!ready) return false;
  if (!(await claim(id))) return false;
  return play();
}

const PREFS_KEY = (uid: string) => `mrbob:notif-sound:${uid}`;
export function loadLocalPrefs(store: ClaimStore, uid: string): SoundPrefs | null {
  try { const v = store.get(PREFS_KEY(uid)); return v ? normalizePrefs(JSON.parse(v)) : null; } catch { return null; }
}
export function saveLocalPrefs(store: ClaimStore, uid: string, prefs: SoundPrefs) {
  try { store.set(PREFS_KEY(uid), JSON.stringify(prefs)); } catch { /* penyimpanan penuh/terblokir */ }
}

/* ---------------- Audio (browser) ---------------- */
let ctx: AudioContext | null = null;
let unlockInstalled = false;

/** Browser memblokir audio sebelum ada interaksi: buka kunci AudioContext pada klik/tombol pertama. */
export function installAudioUnlock() {
  if (unlockInstalled || typeof window === "undefined") return;
  unlockInstalled = true;
  const unlock = () => unlockAudioNow();
  for (const ev of ["pointerdown", "keydown", "touchstart"]) window.addEventListener(ev, unlock, { passive: true });
}

export function audioReady(): boolean {
  return !!ctx && ctx.state === "running";
}

/** Putar nada. false = belum diizinkan browser (butuh klik di halaman dulu). */
export function playTone(tone: SynthToneId, volume: number): boolean {
  if (!ctx || ctx.state !== "running" || volume <= 0) return false;
  const t0 = ctx.currentTime + 0.01;
  // Cukup keras tapi tidak pecah: gain penuh + kompresor sebagai pembatas.
  const master = ctx.createGain();
  master.gain.value = clampVolume(volume) * 1.6;
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -6; limiter.knee.value = 6; limiter.ratio.value = 12; limiter.attack.value = 0.002; limiter.release.value = 0.15;
  master.connect(limiter).connect(ctx.destination);
  for (const n of TONE_NOTES[tone]) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = n.type;
    osc.frequency.value = n.freq;
    g.gain.setValueAtTime(0.0001, t0 + n.at);
    g.gain.exponentialRampToValueAtTime(n.gain, t0 + n.at + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + n.at + n.dur);
    osc.connect(g).connect(master);
    osc.start(t0 + n.at);
    osc.stop(t0 + n.at + n.dur + 0.05);
  }
  return true;
}

/* ---------------- Suara tim (rekaman, berbeda per jenis notifikasi) ---------------- */
export type SoundKey = "ajukan" | "revisi" | "acc" | "umum";
export const SOUND_FILES: Record<SoundKey, { src: string; label: string }> = {
  ajukan: { src: "/sounds/ajukan-qc.mp3", label: "Ada yang mengajukan QC" },
  revisi: { src: "/sounds/konten-revisi.mp3", label: "Konten perlu revisi" },
  acc: { src: "/sounds/konten-acc.mp3", label: "Konten di-ACC" },
  umum: { src: "/sounds/umum.mp3", label: "Umum" },
};

/** Pilih suara untuk satu notifikasi. Yang tidak dikenali memakai suara umum. */
export function soundKeyFor(n: { kind: string; title?: string | null }): SoundKey {
  const k = n.kind.toLowerCase();
  const t = (n.title ?? "").toLowerCase();
  if (k === "qc_submission" || k === "qc_resubmit" || k === "qc_forward") return "ajukan";
  if (k === "qc_revisi") return "revisi";
  if (k === "qc_acc") return "acc";
  if (k === "konten") {
    if (/\bacc\b/.test(t)) return "acc";
    if (/siap diperiksa/.test(t)) return "ajukan";
    if (/komentar|revisi/.test(t)) return "revisi";
  }
  return "umum";
}

const buffers = new Map<SoundKey, AudioBuffer>();
const loading = new Set<SoundKey>();
/** Muat dan dekode semua suara tim sekali saja. Dipanggil saat audio dibuka. */
export function preloadSounds() {
  const c = ctx;
  if (!c || typeof fetch === "undefined") return;
  for (const key of Object.keys(SOUND_FILES) as SoundKey[]) {
    if (buffers.has(key) || loading.has(key)) continue;
    loading.add(key);
    void fetch(SOUND_FILES[key].src)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error("gagal memuat suara"))))
      .then((b) => c.decodeAudioData(b))
      .then((buf) => { buffers.set(key, buf); })
      .catch(() => undefined)
      .finally(() => { loading.delete(key); });
  }
}

/** Putar satu suara tim. Bila berkasnya belum selesai dimuat, pakai nada Lembut agar tetap ada bunyi. */
export function playSound(key: SoundKey, volume: number): boolean {
  if (!ctx || ctx.state !== "running" || volume <= 0) return false;
  const buf = buffers.get(key);
  if (!buf) { preloadSounds(); return playTone("lembut", volume); }
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const g = ctx.createGain();
  g.gain.value = clampVolume(volume);
  src.connect(g).connect(ctx.destination);
  src.start();
  return true;
}

/** Bunyikan suara sesuai preferensi pengguna dan jenis notifikasi. */
export function playFor(tone: ToneId, volume: number, n: { kind: string; title?: string | null }): boolean {
  return tone === "tim" ? playSound(soundKeyFor(n), volume) : playTone(tone, volume);
}

/* ---------------- Notifikasi sistem (samping layar) ---------------- */
export type OsPermission = "granted" | "denied" | "default" | "unsupported";
export function osPermission(): OsPermission {
  if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
  return Notification.permission;
}

/** Tampilkan pemberitahuan sistem (macOS/Windows/Android). Lewat service worker bila ada. */
export async function showOsNotification(o: { id: string; title: string; body: string; icon?: string | null; url?: string | null }) {
  if (osPermission() !== "granted") return false;
  const options: NotificationOptions = { body: o.body, icon: o.icon || "/icon.png", badge: "/icon.png", tag: o.id, data: { url: o.url ?? "/" } };
  try {
    const reg = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration() : undefined;
    if (reg) { await reg.showNotification(o.title, options); return true; }
  } catch { /* lanjut ke Notification biasa */ }
  try {
    const n = new Notification(o.title, options);
    n.onclick = () => { window.focus(); if (o.url) window.location.href = o.url; n.close(); };
    return true;
  } catch { return false; }
}

/** Perangkat sudah berlangganan web push dari server: jangan tampilkan dobel dari tab. */
export async function hasPushSubscription(): Promise<boolean> {
  try {
    const reg = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration() : undefined;
    return !!(reg && (await reg.pushManager.getSubscription()));
  } catch { return false; }
}

const audioListeners = new Set<() => void>();
export function onAudioReady(cb: () => void) { audioListeners.add(cb); return () => { audioListeners.delete(cb); }; }
export function unlockAudioNow() {
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx ??= new AC();
    preloadSounds();
    const done = () => audioListeners.forEach((l) => l());
    if (ctx.state === "suspended") void ctx.resume().then(done); else done();
  } catch { /* abaikan */ }
}
