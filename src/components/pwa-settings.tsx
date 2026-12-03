"use client";

import { useEffect, useState } from "react";
import { Download, Bell, Settings, Power, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

type InstallEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};
type PermissionState = NotificationPermission | "unsupported";

export function PwaSettings() {
  const [installEvent, setInstallEvent] = useState<InstallEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [permission, setPermission] = useState<PermissionState>("unsupported");
  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [platform,setPlatform]=useState<"mac"|"windows"|"mobile"|"other">("other");
  const [browser,setBrowser]=useState<"edge"|"chrome"|"other">("other");

  useEffect(() => {
    const media = window.matchMedia("(display-mode: standalone)");
    const refresh = () => {
      setInstalled(media.matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);
      setPermission("Notification" in window ? Notification.permission : "unsupported");
    };
    const install = (event: Event) => { event.preventDefault(); setInstallEvent(event as InstallEvent); };
    const onInstalled = () => { setInstalled(true); setInstallEvent(null); };
    let active = true;
    refresh();
    const ua=navigator.userAgent;
    setPlatform(/iPhone|iPad|Android/i.test(ua)?"mobile":/Macintosh/i.test(ua)?"mac":/Windows/i.test(ua)?"windows":"other");
    setBrowser(/Edg\//.test(ua)?"edge":/Chrome\//.test(ua)?"chrome":"other");
    window.addEventListener("beforeinstallprompt", install);
    window.addEventListener("appinstalled", onInstalled);
    window.addEventListener("focus", refresh);
    media.addEventListener("change", refresh);
    if ("serviceWorker" in navigator && window.isSecureContext && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/creative-sw.js", { scope: "/", updateViaCache: "none" })
        .then(() => navigator.serviceWorker.ready)
        .then(() => { if (active) setReady(true); })
        .catch(() => { if (active) setMessage("Service worker belum tersedia. Coba muat ulang."); });
    }
    return () => {
      active = false;
      window.removeEventListener("beforeinstallprompt", install);
      window.removeEventListener("appinstalled", onInstalled);
      window.removeEventListener("focus", refresh);
      media.removeEventListener("change", refresh);
    };
  }, []);

  async function installApp() {
    if (!installEvent) {
      setMessage("Chrome/Edge: buka menu browser dan pilih Install aplikasi. iPhone/iPad: Safari → Bagikan → Tambah ke Layar Utama. Safari Mac: File → Add to Dock.");
      return;
    }
    try {
      await installEvent.prompt();
      const choice = await installEvent.userChoice;
      setMessage(choice.outcome === "accepted" ? "Instalasi diterima oleh browser." : "Instalasi dibatalkan.");
    } catch { setMessage("Gunakan menu instalasi di browser."); }
    finally { setInstallEvent(null); }
  }
  async function enableNotifications() {
    if (!("Notification" in window)) return;
    setBusy(true);
    try {
      const next = await Notification.requestPermission();
      setPermission(next);
      setMessage(next === "granted" ? "Izin perangkat aktif. Pengiriman Web Push dari server belum terhubung." : "Izin belum aktif. Kamu dapat mengubahnya di pengaturan browser.");
    } catch { setMessage("Browser tidak dapat meminta izin notifikasi."); }
    finally { setBusy(false); }
  }
  async function testNotification() {
    if (!ready || permission !== "granted") return;
    setBusy(true);
    try {
      const registration = await navigator.serviceWorker.ready;
      await registration.showNotification("Notifikasi Uji", {
        body: "Notifikasi uji perangkat berhasil. Klik untuk membuka dashboard.",
        icon: "/pwa-icon.png", tag: "creative-device-test", data: { url: "/" }
      });
      setMessage("Banner uji dikirim. Jika tidak muncul, periksa izin notifikasi sistem.");
    } catch { setMessage("Notifikasi uji gagal. Periksa pengaturan notifikasi sistem."); }
    finally { setBusy(false); }
  }
  return <Popover>
    <PopoverTrigger asChild>
      <button type="button" title={installed ? "Pengaturan aplikasi" : "Install aplikasi"} aria-label={installed ? "Pengaturan aplikasi" : "Install aplikasi"} className="s3-focus flex h-10 shrink-0 items-center gap-2 rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] px-3 text-xs font-medium hover:bg-[var(--s3-nested)]">
        {installed ? <Settings className="size-4" aria-hidden/> : <Download className="size-4" aria-hidden/>}
        <span className="hidden sm:inline">{installed ? "Aplikasi" : "Install aplikasi"}</span>
      </button>
    </PopoverTrigger>
    <PopoverContent align="end" className="w-[min(340px,calc(100vw-24px))] space-y-4 rounded-xl p-4 text-[var(--s3-text)]">
      <h2 className="text-sm font-semibold">Pengaturan aplikasi</h2>
      <div className="flex items-center gap-3">
        <Download className="size-4 shrink-0 text-[var(--s3-muted)]" aria-hidden/>
        <div className="min-w-0 flex-1"><p className="text-sm font-medium">Install aplikasi</p><p className="text-xs text-[var(--s3-muted)]">{installed ? "Mode aplikasi aktif" : "Buka dashboard seperti aplikasi."}</p></div>
        {!installed && <Button type="button" size="sm" onClick={()=>void installApp()}>Install</Button>}
      </div>
      <div className="border-t border-[var(--s3-border)] pt-3">
        <div className="flex items-center gap-3">
          <Bell className="size-4 shrink-0 text-[var(--s3-muted)]" aria-hidden/>
          <div className="min-w-0 flex-1"><p className="text-sm font-medium">Notifikasi perangkat</p><p className="text-xs text-[var(--s3-muted)]">{permission === "granted" ? "Izin aktif" : permission === "denied" ? "Diblokir browser" : permission === "unsupported" ? "Tidak didukung" : "Belum diizinkan"}</p></div>
          {permission === "default" && <Button type="button" size="sm" disabled={busy||!ready} onClick={()=>void enableNotifications()}>Izinkan</Button>}
        </div>
        {permission === "granted" && <Button type="button" size="sm" variant="secondary" className="mt-2 ml-7" disabled={busy||!ready} onClick={()=>void testNotification()}>Tes banner perangkat</Button>}
        <p className="mt-2 ml-7 text-xs text-[var(--s3-muted)]">Web Push server belum aktif.</p>
      </div>
      {platform!=="mobile"&&<div className="border-t border-[var(--s3-border)] pt-3">
        <div className="flex items-center gap-3"><Power className="size-4 shrink-0 text-[var(--s3-muted)]" aria-hidden/><div className="min-w-0 flex-1"><p className="text-sm font-medium">Buka saat startup</p><p className="text-xs text-[var(--s3-muted)]">Aktifkan sekali di perangkat ini.</p></div></div>
        {browser!=="other"?<div className="ml-7 mt-2 space-y-2"><Button type="button" size="sm" variant="secondary" onClick={async()=>{const address=browser==="edge"?"edge://apps":"chrome://apps";try{await navigator.clipboard.writeText(address);setMessage("Alamat disalin. Tempel di address bar, buka Creative Dashboard, lalu pilih Launch at startup.");}catch{setMessage("Buka "+address+" lalu pilih Launch at startup.");}}}><Copy className="size-3.5"/>Salin alamat pengaturan</Button><p className="text-xs text-[var(--s3-muted)]">{browser==="edge"?"edge://apps":"chrome://apps"} → Creative Dashboard → Launch at startup.</p></div>:null}
        {platform==="mac"&&<a href="x-apple.systempreferences:com.apple.LoginItems-Settings.extension" className="ml-7 mt-2 inline-flex rounded-lg border border-[var(--s3-border)] px-3 py-2 text-xs font-medium">Buka Login Items Mac</a>}
        {platform==="windows"&&<a href="ms-settings:startupapps" className="ml-7 mt-2 inline-flex rounded-lg border border-[var(--s3-border)] px-3 py-2 text-xs font-medium">Buka Startup Apps Windows</a>}
      </div>}
      {message && <p role="status" className="rounded-lg bg-[var(--s3-nested)] p-3 text-xs leading-relaxed">{message}</p>}
    </PopoverContent>
  </Popover>;
}
