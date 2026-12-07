"use client";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import { Bell, Play, Volume2, VolumeX, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Avatar } from "@/components/ui/avatar";
import { notificationV3Href } from "@/lib/notifications-v3";
import { loadSenders, senderMessage, extraBody, type Sender } from "@/lib/notification-sender";
import {
  DEFAULT_PREFS, TONES, audioReady, claimOnce, findNew, hasPushSubscription, installAudioUnlock, loadLocalPrefs, normalizePrefs,
  onAudioReady, osPermission, playTone, saveLocalPrefs, shouldPlay, showOsNotification, unlockAudioNow,
  type ClaimStore, type OsPermission, type SoundPrefs, type ToneId,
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
  void createClient().from("notification_preferences").upsert({
    user_id: uid, sound_enabled: next.enabled, volume: next.volume, tone: next.tone, important_only: next.importantOnly,
  }).then(() => undefined, () => undefined);
}
async function initPrefs(id: string) {
  if (uid === id) return;
  uid = id;
  const fromLocal = loadLocalPrefs(local, id);
  if (fromLocal) setPrefs(fromLocal, false);
  const res = await createClient().from("notification_preferences").select("sound_enabled,volume,tone,important_only").eq("user_id", id).maybeSingle();
  if (!res.error && res.data) {
    const d = res.data as { sound_enabled: boolean; volume: number; tone: string; important_only: boolean };
    const fromDb = normalizePrefs({ enabled: d.sound_enabled, volume: Number(d.volume), tone: d.tone, importantOnly: d.important_only });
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
    const fresh = findNew(rows, known.current, since.current) as Row[];
    rows.forEach((r) => known.current.add(r.id));
    if (!fresh.length) return;
    window.dispatchEvent(new Event(CHANGED)); // badge & daftar memuat ulang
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
    if (audible && (await claim(audible.id))) playTone(p.tone, p.volume);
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
    since.current = Date.now();
    let alive = true;
    const db = createClient();
    let channel: ReturnType<typeof db.channel> | null = null;
    let me: string | null = null;
    const poll = async () => {
      if (!me) return;
      const res = await db.from("notifications").select("id,kind,title,body,link,created_at").eq("user_id", me).order("created_at", { ascending: false }).limit(15);
      if (alive && !res.error) await handle((res.data ?? []) as Row[]);
    };
    (async () => {
      const auth = await db.auth.getUser();
      if (!alive || auth.error || !auth.data.user) return;
      me = auth.data.user.id;
      await initPrefs(me);
      await poll();
      channel = db.channel(`notif-${me}`)
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${me}` }, () => { void poll(); })
        .subscribe((status) => { if (status === "SUBSCRIBED") void poll(); });
    })();
    const id = window.setInterval(() => void poll(), 30000);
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
      if (channel) void db.removeChannel(channel);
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
            <button type="button" disabled={!href} onClick={() => { if (href) { setToasts((x) => x.filter((y) => y.id !== t.id)); router.push(href); } }} className="s3-focus min-w-0 flex-1 rounded-md text-left">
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
export function NotificationSoundSettings() {
  const [p, update] = useSoundPrefs();
  const [hint, setHint] = useState("");
  useEffect(() => { installAudioUnlock(); }, []);
  const preview = (tone: ToneId = p.tone) => {
    // Klik tombol ini sendiri sudah membuka kunci audio; tunggu sesaat bila baru dibuka.
    if (playTone(tone, p.volume || 0.6)) { setHint(""); return; }
    window.setTimeout(() => setHint(playTone(tone, p.volume || 0.6) ? "" : "Browser belum mengizinkan suara. Klik sekali lagi."), 120);
  };
  return (
    <div className="space-y-3 text-[13px]">
      <label className="flex min-h-10 items-center justify-between gap-3">
        <span className="flex items-center gap-2 font-semibold">{p.enabled ? <Volume2 className="size-4" aria-hidden /> : <VolumeX className="size-4" aria-hidden />}Suara notifikasi</span>
        <input type="checkbox" role="switch" checked={p.enabled} onChange={(e) => update({ enabled: e.target.checked })} className="s3-focus size-5 accent-[var(--s3-brand)]" />
      </label>
      <div className={p.enabled ? "space-y-3" : "pointer-events-none space-y-3 opacity-50"} aria-disabled={!p.enabled}>
        <label className="block">
          <span className="mb-1 flex justify-between text-[12px] text-[var(--s3-muted)]"><span>Volume</span><span className="s3-tnum">{Math.round(p.volume * 100)}%</span></span>
          <input type="range" min={0} max={100} step={5} value={Math.round(p.volume * 100)} disabled={!p.enabled} onChange={(e) => update({ volume: Number(e.target.value) / 100 })} className="w-full accent-[var(--s3-brand)]" aria-label="Volume notifikasi" />
        </label>
        <div>
          <span className="mb-1 block text-[12px] text-[var(--s3-muted)]">Nada</span>
          <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Nada notifikasi">
            {TONES.map((t) => (
              <button key={t.id} type="button" role="radio" aria-checked={p.tone === t.id} disabled={!p.enabled} onClick={() => { update({ tone: t.id }); preview(t.id); }}
                className={`s3-focus h-9 rounded-lg border text-[12px] font-semibold ${p.tone === t.id ? "border-[var(--s3-brand-border)] bg-[var(--s3-soft)] text-[var(--s3-action-text)]" : "border-[var(--s3-border)] text-[var(--s3-muted)] hover:bg-[var(--s3-nested)]"}`}>{t.label}</button>
            ))}
          </div>
        </div>
        <label className="flex min-h-10 items-center justify-between gap-3">
          <span>Hanya notifikasi penting<span className="block text-[11px] text-[var(--s3-muted)]">QC, ACC to-do, laporan, request</span></span>
          <input type="checkbox" role="switch" checked={p.importantOnly} disabled={!p.enabled} onChange={(e) => update({ importantOnly: e.target.checked })} className="s3-focus size-5 accent-[var(--s3-brand)]" />
        </label>
        <button type="button" onClick={() => preview()} disabled={!p.enabled} className="s3-focus inline-flex h-9 items-center gap-2 rounded-lg border border-[var(--s3-border)] px-3 font-semibold hover:bg-[var(--s3-nested)]"><Play className="size-3.5" aria-hidden />Coba suara</button>
        {hint ? <p role="status" className="text-[12px] text-[var(--s3-warn)]">{hint}</p> : !audioReady() ? <p className="text-[12px] text-[var(--s3-muted)]">Suara aktif setelah kamu klik di halaman.</p> : null}
      </div>
    </div>
  );
}

/**
 * Ajakan saat website dibuka: minta izin pemberitahuan sistem dan buka kunci suara
 * (browser hanya mengizinkan suara setelah ada klik). Muncul lagi tiap sesi sampai diizinkan.
 */
export function NotificationPrompt() {
  const [perm, setPerm] = useState<OsPermission>("unsupported");
  const [audioOk, setAudioOk] = useState(true);
  const [hidden, setHidden] = useState(true);
  useEffect(() => {
    installAudioUnlock();
    setPerm(osPermission());
    setAudioOk(audioReady());
    try { setHidden(sessionStorage.getItem("mrbob:notif-prompt") === "nanti"); } catch { setHidden(false); }
    return onAudioReady(() => setAudioOk(true));
  }, []);
  const needPerm = perm === "default";
  const needAudio = !audioOk && prefs.enabled;
  if (hidden || (!needPerm && !needAudio) || typeof document === "undefined") return null;
  const enable = async () => {
    unlockAudioNow();
    if (needPerm) { try { setPerm(await Notification.requestPermission()); } catch { /* abaikan */ } }
    window.setTimeout(() => { if (playTone(prefs.tone, prefs.volume || 0.8)) setAudioOk(true); }, 150);
  };
  return createPortal(
    <div role="dialog" aria-label="Nyalakan notifikasi" className="fixed bottom-4 right-4 z-[65] flex w-[min(360px,calc(100vw-2rem))] items-start gap-3 rounded-2xl border border-[var(--s3-border)] bg-[var(--s3-card)] p-4 text-[var(--s3-text)] shadow-xl max-md:bottom-24">
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[var(--s3-soft)] text-[var(--s3-action-text)]"><Bell className="size-5" aria-hidden /></span>
      <div className="min-w-0 flex-1">
        <strong className="block text-[14px]">{needPerm ? "Nyalakan notifikasi" : "Aktifkan suara notifikasi"}</strong>
        <p className="mt-0.5 text-[12px] leading-5 text-[var(--s3-muted)]">{needPerm ? "Dapat suara dan pemberitahuan di samping layar saat ada QC, revisi, atau pengingat." : "Browser butuh satu klik sebelum bisa memutar suara."}</p>
        <div className="mt-3 flex gap-2">
          <button type="button" onClick={() => void enable()} className="s3-focus inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--s3-action)] px-3 text-[13px] font-semibold text-[var(--s3-on-action)]"><Volume2 className="size-4" aria-hidden />{needPerm ? "Nyalakan" : "Aktifkan suara"}</button>
          <button type="button" onClick={() => { setHidden(true); try { sessionStorage.setItem("mrbob:notif-prompt", "nanti"); } catch { /* abaikan */ } }} className="s3-focus h-9 rounded-lg px-3 text-[13px] text-[var(--s3-muted)] hover:bg-[var(--s3-nested)]">Nanti</button>
        </div>
      </div>
    </div>,
    portalTarget(),
  );
}
