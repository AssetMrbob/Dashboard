"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, Bell, Settings, Power, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { APP_DRIVE_FOLDER, ANDROID_APK_NAME } from "@/lib/app-links";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

type InstallEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};
type PermissionState = NotificationPermission | "unsupported";
const CATEGORIES=["QC","Booking","To-do","Laporan","Request","KPI","Konten","Lainnya"];
type PushStatus={enabled:boolean;registered:boolean;publicKey?:string;categories?:string[];showDetails?:boolean};
async function pushApi(payload:Record<string,unknown>){
 const res=await fetch("/api/device-push",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload),cache:"no-store"});
 const data=await res.json();
 if(!res.ok)throw new Error(typeof data.error==="string"?data.error:"Web Push belum tersedia.");
 return data;
}
function vapidBytes(key:string){
 const s=key.replace(/-/g,"+").replace(/_/g,"/");
 return Uint8Array.from(atob(s.padEnd(Math.ceil(s.length/4)*4,"=")),x=>x.charCodeAt(0));
}

export function PwaSettings() {
  const [installEvent, setInstallEvent] = useState<InstallEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [permission, setPermission] = useState<PermissionState>("unsupported");
  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [push,setPush]=useState<PushStatus>({enabled:false,registered:false});
  const [categories,setCategories]=useState(CATEGORIES);
  const [showDetails,setShowDetails]=useState(true);
  const refreshPush=useCallback(async()=>{
   try{
    const registration=await navigator.serviceWorker.ready;
    if(!registration.pushManager)return;
    const sub=await registration.pushManager.getSubscription();
    const status:PushStatus=await pushApi({action:"status",endpoint:sub?.endpoint});
    setPush(status);
    setCategories(status.categories??CATEGORIES);setShowDetails(status.showDetails??true);
   }catch{setPush({enabled:false,registered:false});}
  },[]);
  useEffect(()=>{if(!ready)return;void refreshPush();},[ready,refreshPush]);
  const [platform,setPlatform]=useState<"mac"|"windows"|"mobile"|"other">("other");
  const [browser,setBrowser]=useState<"edge"|"chrome"|"other">("other");
  const [os,setOs]=useState<"ios"|"android"|"other">("other");
  const [inTwa,setInTwa]=useState(false);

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
    setOs(/iPhone|iPad|iPod/i.test(ua)||(/Macintosh/i.test(ua)&&navigator.maxTouchPoints>1)?"ios":/Android/i.test(ua)?"android":"other");
    // Dibuka dari aplikasi Android (APK): Chrome menandai rujukan dengan android-app://.
    setInTwa(document.referrer.startsWith("android-app://")||sessionStorage.getItem("mrbob:twa")==="1");
    if(document.referrer.startsWith("android-app://"))try{sessionStorage.setItem("mrbob:twa","1");}catch{/* abaikan */}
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
      setMessage(next === "granted" ? "Izin perangkat aktif." : "Izin belum aktif. Kamu dapat mengubahnya di pengaturan browser.");
      if(next==="granted"&&ready)await refreshPush();
    } catch { setMessage("Browser tidak dapat meminta izin notifikasi."); }
    finally { setBusy(false); }
  }
  async function savePush() {
    if(!ready||!push.enabled||!push.publicKey)return;
    setBusy(true);
    try{
      if(Notification.permission!=="granted"){const granted=await Notification.requestPermission();setPermission(granted);if(granted!=="granted")return;}
      const registration=await navigator.serviceWorker.ready;
      let sub=await registration.pushManager.getSubscription();
      if(!sub)sub=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:vapidBytes(push.publicKey)});
      await pushApi({action:"register",subscription:sub.toJSON(),categories,showDetails});
      await refreshPush();setMessage("Notifikasi server aktif pada perangkat ini.");
    }catch(e){setMessage(e instanceof Error?e.message:"Pendaftaran perangkat gagal.");}
    finally{setBusy(false);}
  }
  async function disablePush(){
    setBusy(true);
    try{const reg=await navigator.serviceWorker.ready;const sub=await reg.pushManager.getSubscription();
      if(sub){await pushApi({action:"revoke",endpoint:sub.endpoint});await sub.unsubscribe();}
      await refreshPush();setMessage("Web Push pada perangkat ini dinonaktifkan.");
    }catch{setMessage("Belum dapat menonaktifkan perangkat. Coba lagi.");}finally{setBusy(false);}
  }
  async function testServer(){
    setBusy(true);
    try{const reg=await navigator.serviceWorker.ready;const sub=await reg.pushManager.getSubscription();if(!sub)throw Error("Aktifkan Web Push terlebih dahulu.");
      await pushApi({action:"test",endpoint:sub.endpoint});setMessage("Tes server masuk antrean. Tutup jendela aplikasi untuk menguji notifikasi latar belakang.");
    }catch(e){setMessage(e instanceof Error?e.message:"Tes server gagal.");}finally{setBusy(false);}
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
      {os==="ios"&&!installed&&<div className="space-y-1.5 rounded-lg bg-[var(--s3-nested)] p-3 text-xs leading-5">
        <p className="font-semibold">Pasang di iPhone/iPad</p>
        <ol className="list-decimal space-y-0.5 pl-4 text-[var(--s3-muted)]">
          <li>Buka dashboard ini di <b className="text-[var(--s3-text)]">Safari</b>.</li>
          <li>Ketuk tombol <b className="text-[var(--s3-text)]">Bagikan</b> (kotak dengan panah ke atas).</li>
          <li>Pilih <b className="text-[var(--s3-text)]">Tambah ke Layar Utama</b>, lalu <b className="text-[var(--s3-text)]">Tambah</b>.</li>
          <li>Buka dari ikon <b className="text-[var(--s3-text)]">Creative</b> di layar utama, lalu aktifkan notifikasi di menu ini.</li>
        </ol>
        <p className="text-[var(--s3-muted)]">Notifikasi di iPhone hanya bisa setelah dipasang ke Layar Utama (iOS 16.4 ke atas).</p>
      </div>}
      {os==="android"&&!inTwa&&<div className="space-y-2 rounded-lg bg-[var(--s3-nested)] p-3 text-xs leading-5">
        <p className="font-semibold">Aplikasi Android</p>
        <Button asChild size="sm" className="w-full"><a href={APP_DRIVE_FOLDER} target="_blank" rel="noopener noreferrer"><Download className="size-3.5" aria-hidden/>Download aplikasi Android</a></Button>
        <ol className="list-decimal space-y-0.5 pl-4 text-[var(--s3-muted)]">
          <li>Di folder Drive, unduh <b className="text-[var(--s3-text)]">{ANDROID_APK_NAME}</b> lalu buka.</li>
          <li>Bila diminta, izinkan <b className="text-[var(--s3-text)]">Instal aplikasi tidak dikenal</b> untuk Drive/Chrome.</li>
          <li>Buka aplikasi <b className="text-[var(--s3-text)]">Creative</b>, login sekali, lalu aktifkan notifikasi di menu ini.</li>
        </ol>
      </div>}
      <div className="border-t border-[var(--s3-border)] pt-3">
        <div className="flex items-center gap-3">
          <Bell className="size-4 shrink-0 text-[var(--s3-muted)]" aria-hidden/>
          <div className="min-w-0 flex-1"><p className="text-sm font-medium">Notifikasi perangkat</p><p className="text-xs text-[var(--s3-muted)]">{permission === "granted" ? "Izin aktif" : permission === "denied" ? "Diblokir browser" : permission === "unsupported" ? "Tidak didukung" : "Belum diizinkan"}</p></div>
          {permission === "default" && <Button type="button" size="sm" disabled={busy||!ready} onClick={()=>void enableNotifications()}>Izinkan</Button>}
        </div>
        {permission === "granted" && <Button type="button" size="sm" variant="secondary" className="mt-2 ml-7" disabled={busy||!ready} onClick={()=>void testNotification()}>Tes banner perangkat</Button>}
        <div className="ml-7 mt-3 space-y-2">
          {!push.enabled?<p className="text-xs text-[var(--s3-muted)]">Web Push server belum aktif.</p>:<>
            <p className="text-xs font-medium">{push.registered?"Web Push aktif di perangkat ini":"Terima notifikasi meski aplikasi ditutup"}</p>
            <div className="grid grid-cols-2 gap-2">{CATEGORIES.map(c=><label key={c} className="flex items-center gap-1.5 text-xs"><input type="checkbox" checked={categories.includes(c)} disabled={busy} onChange={e=>setCategories(prev=>e.target.checked?[...prev,c]:prev.filter(x=>x!==c))}/>{c}</label>)}</div>
            <label className="flex items-start gap-2 text-xs"><input type="checkbox" checked={showDetails} disabled={busy} onChange={e=>setShowDetails(e.target.checked)}/>Tampilkan judul konten dan nama pengirim pada banner perangkat</label>
            <div className="flex flex-wrap gap-2"><Button type="button" size="sm" disabled={busy||!ready||permission==="denied"} onClick={()=>void savePush()}>{push.registered?"Simpan preferensi":"Aktifkan Web Push"}</Button>
            {push.registered&&<><Button type="button" size="sm" variant="secondary" disabled={busy} onClick={()=>void testServer()}>Tes Web Push</Button><Button type="button" size="sm" variant="ghost" disabled={busy} onClick={()=>void disablePush()}>Nonaktifkan</Button></>}</div>
          </>}
        </div>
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
