"use client";
import { sessionUser } from "@/lib/supabase/session-user";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import { Bell, Play, Volume2, VolumeX, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Avatar } from "@/components/ui/avatar";
import { notificationV3Href } from "@/lib/notifications-v3";
import { ensurePushRegistered } from "@/lib/push-auto";
import { loadSenders, senderMessage, extraBody, type Sender } from "@/lib/notification-sender";
import {
  DEFAULT_PREFS, audioReady, claimOnce, findNew, hasPushSubscription, installAudioUnlock, loadLocalPrefs, normalizePrefs,
  NOTIF_CATEGORY_OPTIONS, normalizeHidden, onAudioReady, osPermission, playFor, playIfClaimed, playSound, SOUND_FILES, saveLocalPrefs, shouldPlay, shouldShow, showOsNotification, unlockAudioNow,
  type ClaimStore, type OsPermission, type SoundKey, type SoundPrefs,
} from "@/lib/notification-sound";
import type { Role } from "@/lib/types";

const CHANGED = "mrbob:notifications-changed";
/** Pembungkus AppShell (membawa variabel tema) tanpa backdrop-filter; cadangan: body. */
const portalTarget = () => (document.querySelector("[data-spv3]") as HTMLElement | null) ?? document.body;
const local: ClaimStore = {
  get: (k) => { try { return window.localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { window.localStorage.setItem(k, v); } catch { /* abaikan */ } },
};

/* ---------- Preferensi bersama (satu sumber untuk pemantau dan panel pengaturan) ---------- */
let prefs: SoundPrefs = DEFAULT_PREFS;
let uid: string | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
function setPrefs(next: SoundPrefs, persist = true) {
  prefs = next;
  emit();
  if (!persist || !uid) return;
  saveLocalPrefs(local, uid, next);
  // Simpan per akun di database (tabel notification_preferences, RLS: baris milik sendiri).
  // Bila kolom hidden_categories belum ada di database, simpan tanpa kolom itu (pilihan tetap tersimpan di perangkat).
  const base = { user_id: uid, sound_enabled: next.enabled, volume: next.volume, tone: next.tone, important_only: next.importantOnly };
  const db = createClient();
  void db.from("notification_preferences").upsert({ ...base, hidden_categories: next.hidden }).then(
    (r) => (r.error ? db.from("notification_preferences").upsert(base).then(() => undefined) : undefined),
    () => undefined,
  );
}
async function initPrefs(id: string) {
  if (uid === id) return;
  uid = id;
  const fromLocal = loadLocalPrefs(local, id);
  if (fromLocal) setPrefs(fromLocal, false);
  const db = createClient();
  let res = await db.from("notification_preferences").select("sound_enabled,volume,tone,important_only,hidden_categories").eq("user_id", id).maybeSingle();
  let hasHidden = true;
  if (res.error) { hasHidden = false; res = await db.from("notification_preferences").select("sound_enabled,volume,tone,important_only").eq("user_id", id).maybeSingle(); }
  if (!res.error && res.data) {
    const d = res.data as { sound_enabled: boolean; volume: number; tone: string; important_only: boolean; hidden_categories?: string[] };
    const hidden = hasHidden ? normalizeHidden(d.hidden_categories) : (fromLocal?.hidden ?? []);
    const fromDb = normalizePrefs({ enabled: d.sound_enabled, volume: Number(d.volume), tone: d.tone, importantOnly: d.important_only, hidden });
    saveLocalPrefs(local, id, fromDb);
    setPrefs(fromDb, false);
  }
}
export function useSoundPrefs() {
  const value = useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => prefs, () => DEFAULT_PREFS);
  return [value, (patch: Partial<SoundPrefs>) => setPrefs(normalizePrefs({ ...prefs, ...patch }))] as const;
}

type Row = { id: string; kind: string; title: string; body: string; link: string | null; created_at: string };
type Toast = Row & { sender: Sender | null; message: string | null };

/** Satu kunci lintas tab supaya pengecekan + pencatatan klaim tidak balapan. */
async function claim(id: string): Promise<boolean> {
  const locks = typeof navigator !== "undefined" ? (navigator as Navigator & { locks?: LockManager }).locks : undefined;
  if (!locks) return claimOnce(local, id);
  return locks.request("mrbob-notif-sound", () => claimOnce(local, id));
}

/**
 * Pemantau notifikasi: Supabase Realtime (INSERT milik pengguna sendiri, dijaga RLS) +
 * polling 30 dtk sebagai cadangan. Notifikasi baru → badge diperbarui, toast, dan suara
 * (sekali saja walau banyak tab terbuka).
 */
export function NotificationWatcher({ role, theme }: { role: Role; theme: "light" | "dark" }) {
  const router = useRouter();
  const known = useRef(new Set<string>());
  const seeded = useRef(false);
  const since = useRef(0);
  const [toasts, setToasts] = useState<Toast[]>([]);

  const handle = useCallback(async (rows: Row[]) => {
    if (!seeded.current) { rows.forEach((r) => known.current.add(r.id)); seeded.current = true; return; }
    const found = findNew(rows, known.current, since.current) as Row[];
    rows.forEach((r) => known.current.add(r.id));
    if (!found.length) return;
    window.dispatchEvent(new Event(CHANGED)); // badge & daftar memuat ulang
    // Kategori yang dimatikan: tanpa toast, suara, dan pemberitahuan samping layar.
    const fresh = found.filter((r) => shouldShow(prefs, r));
    if (!fresh.length) return;
    const db = createClient();
    const meta = await loadSenders(db, fresh);
    const items = fresh.map((r) => {
      const sender = meta[r.id]?.sender ?? null;
      return { ...r, sender, message: sender ? senderMessage(r, meta[r.id]?.type ?? null) : null };
    });
    setToasts((t) => [...items, ...t].slice(0, 3));
    for (const r of items) window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== r.id)), 7000);
    const p = prefs;
    const audible = fresh.find((r) => shouldPlay(p, r));
    if (audible) await playIfClaimed(audible.id, audioReady(), claim, () => playFor(p.tone, p.volume, audible));
    // Pemberitahuan di samping layar (sistem operasi), sekali saja di seluruh tab.
    if (osPermission() === "granted" && !(await hasPushSubscription())) {
      for (const r of items) {
        if (!(await claim("os:" + r.id))) continue;
        const text = r.message ? r.message.charAt(0).toUpperCase() + r.message.slice(1) : r.title;
        const extra = extraBody(r.body ?? "", r.sender);
        await showOsNotification({ id: r.id, title: r.sender?.name ?? "Creative Dashboard", body: extra ? `${text}\n${extra}` : text, icon: r.sender?.avatar, url: notificationV3Href(r.link, role, theme) });
      }
    }
  }, [role, theme]);

  useEffect(() => {
    installAudioUnlock();
    // Aplikasi desktop mengizinkan audio tanpa klik: aktifkan langsung supaya nada berbunyi walau app terbuka diam-diam.
    if ((window as unknown as { mrbobDesktop?: unknown }).mrbobDesktop) unlockAudioNow();
    void ensurePushRegistered(); // izin sudah ada → daftarkan perangkat ke Web Push sekali
    since.current = Date.now();
    let alive = true;
    const db = createClient();
    let me: string | null = null;
    const poll = async () => {
      if (!me) return;
      const res = await db.from("notifications").select("id,kind,title,body,link,created_at").eq("user_id", me).order("created_at", { ascending: false }).limit(15);
      if (alive && !res.error) await handle((res.data ?? []) as Row[]);
    };
    (async () => {
      const auth = await sessionUser(db);
      if (!alive || auth.error || !auth.data.user) return;
      me = auth.data.user.id;
      await initPrefs(me);
      await poll();
    })();
    // Realtime dimatikan sementara (16 Des 2026). Pengecekan rutin: tiap 60 detik saat tab dilihat,
    // tiap 3 menit saat tab tersembunyi (aplikasi desktop tetap bisa membunyikan nada), supaya database tidak terbebani.
    let hiddenTicks = 0;
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") { hiddenTicks = 0; void poll(); return; }
      if (++hiddenTicks >= 3) { hiddenTicks = 0; void poll(); }
    }, 60000);
    const onVisible = () => { if (document.visibilityState === "visible") void poll(); };
    document.addEventListener("visibilitychange", onVisible);
    // Preferensi diubah di tab lain → ikut berubah di tab ini.
    const onStorage = (e: StorageEvent) => { if (uid && e.key === `mrbob:notif-sound:${uid}` && e.newValue) { try { setPrefs(normalizePrefs(JSON.parse(e.newValue)), false); } catch { /* abaikan */ } } };
    window.addEventListener("storage", onStorage);
    return () => {
      alive = false;
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("storage", onStorage);
    };
  }, [handle]);

  if (!toasts.length || typeof document === "undefined") return null;
  // Portal ke body: header memakai backdrop-filter, yang mengunci posisi "fixed" di dalamnya.
  return createPortal(
    <div className="pointer-events-none fixed inset-x-3 top-3 z-[70] flex flex-col items-end gap-2 sm:inset-x-auto sm:right-5 sm:w-[360px]" aria-live="polite">
      {toasts.map((t) => {
        const href = notificationV3Href(t.link, role, theme);
        const extra = extraBody(t.body ?? "", t.sender);
        return (
          <div key={t.id} role="status" className="pointer-events-auto flex w-full items-start gap-3 rounded-2xl border border-[var(--s3-border)] bg-[var(--s3-card)] p-3 text-[var(--s3-text)] shadow-lg">
            {t.sender ? <Avatar name={t.sender.name} src={t.sender.avatar} size={36} /> : <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--s3-nested)] text-[var(--s3-action-text)]"><Bell className="size-4" aria-hidden /></span>}
            <button type="button" disabled={!href} data-open-href={href || undefined} onClick={() => { if (href) { setToasts((x) => x.filter((y) => y.id !== t.id)); router.push(href); } }} className="s3-focus min-w-0 flex-1 rounded-md text-left">
              <strong className="block truncate text-[13px]">{t.sender?.name ?? "Creative Dashboard"}</strong>
              <span className="block text-[13px] leading-5">{t.message ? t.message.charAt(0).toUpperCase() + t.message.slice(1) : t.title}</span>
              {extra ? <span className="mt-0.5 block truncate text-[12px] text-[var(--s3-muted)]">{extra}</span> : null}
            </button>
            <button type="button" aria-label="Tutup notifikasi" onClick={() => setToasts((x) => x.filter((y) => y.id !== t.id))} className="s3-focus grid size-8 shrink-0 place-items-center rounded-md text-[var(--s3-muted)] hover:bg-[var(--s3-nested)]"><X className="size-4" /></button>
          </div>
        );
      })}
    </div>,
    portalTarget(),
  );
}

/** Pengaturan suara di panel notifikasi. */
/** Sakelar geser on/off (pola sama dengan sakelar Memori Creative AI). */
function Toggle({ checked, disabled, onChange, label }: { checked: boolean; disabled?: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <span className="relative inline-flex shrink-0">
      <input type="checkbox" role="switch" aria-label={label} checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span aria-hidden className="relative h-6 w-11 rounded-full bg-[var(--s3-line)] transition-colors after:absolute after:left-0.5 after:top-0.5 after:size-5 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:bg-[var(--s3-brand)] peer-checked:after:translate-x-5 peer-disabled:opacity-50 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--s3-brand)]" />
    </span>
  );
}

/** Pilih kategori notifikasi yang ditampilkan. Yang dimatikan tidak muncul, tidak berbunyi, dan tidak dikirim ke HP. */
export function NotificationCategorySettings() {
  const [p, update] = useSoundPrefs();
  const toggle = (id: (typeof NOTIF_CATEGORY_OPTIONS)[number]["id"], on: boolean) =>
    update({ hidden: on ? p.hidden.filter((x) => x !== id) : [...p.hidden, id] });
  return (
    <div className="text-[13px]">
      <p className="font-semibold">Tampilkan notifikasi</p>
      <p className="mb-1.5 text-[11px] text-[var(--s3-muted)]">Yang dimatikan tidak muncul dan tidak berbunyi.</p>
      <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
        {NOTIF_CATEGORY_OPTIONS.map((c) => (
          <label key={c.id} className="flex min-h-10 cursor-pointer items-center justify-between gap-3">
            <span>{c.label}</span>
            <Toggle label={`Tampilkan notifikasi ${c.label}`} checked={!p.hidden.includes(c.id)} onChange={(v) => toggle(c.id, v)} />
          </label>
        ))}
      </div>
    </div>
  );
}

export function NotificationSoundSettings() {
  const [p, update] = useSoundPrefs();
  const [hint, setHint] = useState("");
  useEffect(() => { installAudioUnlock(); }, []);
  const vol = p.volume || 0.6;
  const tryPlay = (play: () => boolean) => {
    // Klik tombol ini sendiri sudah membuka kunci audio; tunggu sesaat bila baru dibuka.
    if (play()) { setHint(""); return; }
    window.setTimeout(() => setHint(play() ? "" : "Browser belum mengizinkan suara. Klik sekali lagi."), 120);
  };
  const preview = () => tryPlay(() => playFor("tim", vol, { kind: "umum" }));
  const previewSound = (key: SoundKey) => tryPlay(() => playSound(key, vol));
  return (
    <div className="space-y-3 text-[13px]">
      <label className="flex min-h-10 items-center justify-between gap-3">
        <span className="flex items-center gap-2 font-semibold">{p.enabled ? <Volume2 className="size-4" aria-hidden /> : <VolumeX className="size-4" aria-hidden />}Suara notifikasi</span>
        <Toggle label="Suara notifikasi" checked={p.enabled} onChange={(v) => update({ enabled: v })} />
      </label>
      <div className={p.enabled ? "space-y-3" : "pointer-events-none space-y-3 opacity-50"} aria-disabled={!p.enabled}>
        <label className="block">
          <span className="mb-1 flex justify-between text-[12px] text-[var(--s3-muted)]"><span>Volume</span><span className="s3-tnum">{Math.round(p.volume * 100)}%</span></span>
          <input type="range" min={0} max={100} step={5} value={Math.round(p.volume * 100)} disabled={!p.enabled} onChange={(e) => update({ volume: Number(e.target.value) / 100 })} className="w-full accent-[var(--s3-brand)]" aria-label="Volume notifikasi" />
        </label>
        <div>
          <span className="mb-1 block text-[12px] text-[var(--s3-muted)]">Coba suara per jenis notifikasi</span>
          <div className="grid grid-cols-2 gap-1.5">
            {(Object.keys(SOUND_FILES) as SoundKey[]).map((k) => (
              <button key={k} type="button" disabled={!p.enabled} onClick={() => previewSound(k)} className="s3-focus inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[var(--s3-border)] px-2 text-left text-[12px] font-semibold hover:bg-[var(--s3-nested)]"><Play className="size-3 shrink-0" aria-hidden />{SOUND_FILES[k].label}</button>
            ))}
          </div>
        </div>
        <label className="flex min-h-10 items-center justify-between gap-3">
          <span>Hanya bunyikan yang penting<span className="block text-[11px] text-[var(--s3-muted)]">QC, ACC to-do, laporan, request. Yang lain tetap tampil tanpa suara.</span></span>
          <Toggle label="Hanya bunyikan yang penting" checked={p.importantOnly} disabled={!p.enabled} onChange={(v) => update({ importantOnly: v })} />
        </label>
        <button type="button" onClick={() => preview()} disabled={!p.enabled} className="s3-focus inline-flex h-9 items-center gap-2 rounded-lg border border-[var(--s3-border)] px-3 font-semibold hover:bg-[var(--s3-nested)]"><Play className="size-3.5" aria-hidden />Coba suara</button>
        {hint ? <p role="status" className="text-[12px] text-[var(--s3-warn)]">{hint}</p> : !audioReady() ? <p className="text-[12px] text-[var(--s3-muted)]">Suara aktif setelah kamu klik di halaman.</p> : null}
      </div>
    </div>
  );
}

/**
 * Ajakan saat website dibuka: minta izin pemberitahuan sistem dan buka kunci suara
 * (browser hanya mengizinkan suara setelah ada klik). Pop-up di tengah, wajib diklik (tanpa "Nanti").
 * Bila izin ditolak di browser, pop-up tetap hilang setelah klik karena suara sudah aktif.
 */
const DAY_KEY = "mrbob:notif-prompt-day";
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());

export function NotificationPrompt() {
  const [perm, setPerm] = useState<OsPermission>("unsupported");
  const [audioOk, setAudioOk] = useState(true);
  const [clicked, setClicked] = useState(false);
  const [shownToday, setShownToday] = useState(true);
  useEffect(() => {
    installAudioUnlock();
    setPerm(osPermission());
    setAudioOk(audioReady());
    try { setShownToday(localStorage.getItem(DAY_KEY) === today()); } catch { setShownToday(false); }
    // Klik di mana saja juga membuka suara: catat hari ini supaya pop-up tidak muncul lagi sampai besok.
    return onAudioReady(() => { setAudioOk(true); try { localStorage.setItem(DAY_KEY, today()); } catch { /* abaikan */ } });
  }, []);
  // Satu klik selalu menutup pop-up (walau izin ditutup/ditolak browser), supaya aplikasi tidak terkunci.
  const needPerm = perm === "default" && !clicked;
  // Suara: cukup sekali sehari. Hari yang sama, klik apa saja di halaman sudah membuka suara.
  const needAudio = !audioOk && prefs.enabled && !clicked && !shownToday;
  if ((!needPerm && !needAudio) || typeof document === "undefined") return null;
  const enable = async () => {
    setClicked(true);
    try { localStorage.setItem(DAY_KEY, today()); } catch { /* abaikan */ }
    unlockAudioNow();
    if (needPerm) { try { setPerm(await Notification.requestPermission()); } catch { /* abaikan */ } }
    void ensurePushRegistered(); // notifikasi tetap muncul walau tab ditutup
    window.setTimeout(() => { if (playFor(prefs.tone, prefs.volume || 0.8, { kind: "umum" })) setAudioOk(true); }, 150);
  };
  // pointer-events auto: pop-up lain (dialog Radix) bisa mengunci klik di <body>; pop-up ini harus tetap bisa ditekan (kasus iPhone).
  return createPortal(
    <div style={{ pointerEvents: "auto" }} className="fixed inset-0 z-[90] grid place-items-center bg-black/60 p-4 [touch-action:manipulation]">
      <div role="alertdialog" data-state="open" aria-modal="true" aria-labelledby="notif-prompt-title" aria-describedby="notif-prompt-desc" className="w-full max-w-[380px] rounded-2xl border border-[var(--s3-border)] bg-[var(--s3-card)] p-6 text-center text-[var(--s3-text)] shadow-2xl">
        <span className="mx-auto grid size-14 place-items-center rounded-full bg-[var(--s3-soft)] text-[var(--s3-action-text)]"><Bell className="size-7" aria-hidden /></span>
        <h2 id="notif-prompt-title" className="mt-4 text-[18px] font-bold">{needPerm ? "Nyalakan notifikasi" : "Aktifkan suara notifikasi"}</h2>
        <p id="notif-prompt-desc" className="mt-1.5 text-[13px] leading-5 text-[var(--s3-muted)]">{needPerm ? "Supaya kamu tidak ketinggalan QC, revisi, dan pengingat laporan." : "Klik sekali supaya notifikasi bisa berbunyi."}</p>
        <button type="button" autoFocus onClick={() => void enable()} className="s3-focus mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[var(--s3-action)] text-[14px] font-semibold text-[var(--s3-on-action)]"><Volume2 className="size-4" aria-hidden />{needPerm ? "Nyalakan notifikasi" : "Aktifkan suara"}</button>
      </div>
    </div>,
    portalTarget(),
  );
}

/**
 * Pengingat KPI urgent (tiap 4 Senin): pop-up di tengah, wajib diklik, hanya pada hari notifikasi dibuat.
 * Klik menandai notifikasi terbaca lalu membuka halaman KPI.
 */
export function KpiUrgentPrompt({ role, theme }: { role: Role; theme: "light" | "dark" }) {
  const router = useRouter();
  const [item, setItem] = useState<{ id: string; title: string; body: string; link: string | null } | null>(null);
  useEffect(() => {
    let alive = true;
    const db = createClient();
    const load = async () => {
      const auth = await sessionUser(db);
      if (!alive || !auth.data.user) return;
      const start = new Date(`${today()}T00:00:00+07:00`).toISOString();
      const res = await db.from("notifications").select("id,title,body,link").eq("user_id", auth.data.user.id)
        .eq("kind", "kpi_urgent").is("read_at", null).gte("created_at", start).order("created_at", { ascending: false }).limit(1);
      if (alive && !res.error) setItem(res.data?.[0] ?? null);
    };
    void load();
    window.addEventListener(CHANGED, load);
    return () => { alive = false; window.removeEventListener(CHANGED, load); };
  }, []);
  if (!item || typeof document === "undefined") return null;
  const go = async () => {
    const it = item;
    setItem(null);
    await createClient().from("notifications").update({ read_at: new Date().toISOString() }).eq("id", it.id);
    window.dispatchEvent(new Event(CHANGED));
    const href = notificationV3Href(it.link, role, theme);
    if (href) router.push(href);
  };
  return createPortal(
    <div style={{ pointerEvents: "auto" }} className="fixed inset-0 z-[95] grid place-items-center bg-black/60 p-4 [touch-action:manipulation]">
      <div role="alertdialog" aria-modal="true" aria-labelledby="kpi-urgent-title" aria-describedby="kpi-urgent-desc" className="w-full max-w-[380px] rounded-2xl border border-[var(--s3-bad)] bg-[var(--s3-card)] p-6 text-center text-[var(--s3-text)] shadow-2xl">
        <span className="mx-auto grid size-14 place-items-center rounded-full bg-[color-mix(in_srgb,var(--s3-bad)_14%,transparent)] text-[var(--s3-bad)]"><Bell className="size-7" aria-hidden /></span>
        <p className="mt-3 text-[12px] font-bold uppercase tracking-wide text-[var(--s3-bad)]">Urgent · hari ini</p>
        <h2 id="kpi-urgent-title" className="mt-1 text-[18px] font-bold">{item.title}</h2>
        <p id="kpi-urgent-desc" className="mt-1.5 text-[13px] leading-5 text-[var(--s3-muted)]">{item.body}</p>
        <button type="button" autoFocus onClick={() => void go()} className="s3-focus mt-5 h-11 w-full rounded-xl bg-[var(--s3-action)] text-[14px] font-semibold text-[var(--s3-on-action)]">Isi KPI sekarang</button>
      </div>
    </div>,
    portalTarget(),
  );
}
