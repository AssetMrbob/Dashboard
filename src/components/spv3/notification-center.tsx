"use client";
import { sessionUser } from "@/lib/supabase/session-user";
import { SelectField, MultiPick } from "@/components/spv3/select-field";
import { useCallback,useEffect,useRef,useState } from "react";
import { useDashboardSync } from "@/lib/use-dashboard-sync";
import { askConfirm } from "@/components/spv3/confirm-dialog";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell,CheckCheck,ChevronRight,RefreshCw,Trash2,Archive,ArchiveRestore,Mail,ClipboardCheck,CalendarDays,ListTodo,FileText,ChartNoAxesColumn,Inbox,Video } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { notificationCategory,notificationV3Href,isQcDetailHref,type NotificationCategory } from "@/lib/notifications-v3";
import { formatTime,formatLongDate } from "@/lib/date";
import type { Notification,Role } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import { loadSenders, senderMessage, extraBody, type Sender } from "@/lib/notification-sender";
import { NotificationWatcher, NotificationPrompt, KpiUrgentPrompt, NotificationSoundSettings, NotificationCategorySettings, useSoundPrefs } from "./notification-sound";
import { shouldShow } from "@/lib/notification-sound";
import { Settings2 } from "lucide-react";
import { Popover,PopoverTrigger,PopoverContent } from "@/components/ui/popover";
const CATEGORIES:NotificationCategory[]=["QC","To-do","Laporan","Request","Konten","Booking","KPI","Lainnya"];
const columns="id,kind,title,body,link,read_at,created_at";
type InboxItem=Notification & {archived_at?:string|null};
type InboxTab="inbox"|"unread"|"archived";
const categoryIcon={QC:ClipboardCheck,"To-do":ListTodo,Laporan:FileText,Request:Inbox,Konten:Video,Booking:CalendarDays,KPI:ChartNoAxesColumn,Lainnya:Bell};
const actionLabel:Record<NotificationCategory,string>={QC:"Lihat QC","To-do":"Lihat tugas",Laporan:"Lihat laporan",Request:"Lihat request",Konten:"Lihat konten",Booking:"Lihat jadwal",KPI:"Lihat KPI",Lainnya:"Buka detail"};
const CHANGED="mrbob:notifications-changed";
function useNotifications(limit:number,tab:InboxTab="inbox"){
  const [items,setItems]=useState<InboxItem[]>([]);
  const [meta,setMeta]=useState<Record<string,{sender:Sender|null;type:string|null}>>({});
  const [archiveAvailable,setArchiveAvailable]=useState(false);
  const [unread,setUnread]=useState<number|null>(null);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [saving,setSaving]=useState(false);
  const busy=useRef(false), active=useRef(false), seq=useRef(0);
  // Kategori yang dimatikan di pengaturan tidak ditampilkan dan tidak dihitung di badge.
  const [prefs]=useSoundPrefs();const hiddenKey=prefs.hidden.join(",");
  const refresh=useCallback(async()=>{
    const hidden=hiddenKey?hiddenKey.split(","):[];const visible=(x:{kind:string;link:string|null})=>shouldShow({hidden:hidden as NotificationCategory[]},x);
    const fetchLimit=hidden.length?Math.min(Math.max(limit*4,100),300):limit;
    if(busy.current||!active.current)return;
    const request=++seq.current;
    try{
      const db=createClient();
      const auth=await sessionUser(db);
      if(auth.error||!auth.data.user)throw new Error("session");
      const uid=auth.data.user.id;
      let query=db.from("notifications").select(columns+",archived_at").eq("user_id",uid);
      query=tab==="archived"?query.not("archived_at","is",null):query.is("archived_at",null);
      if(tab==="unread")query=query.is("read_at",null);
      const [list,count]=await Promise.all([
        query.order("created_at",{ascending:false}).limit(fetchLimit).returns<InboxItem[]>(),
        hidden.length
          ?db.from("notifications").select("id,kind,link",{count:"exact"}).eq("user_id",uid).is("read_at",null).is("archived_at",null).limit(1000)
          :db.from("notifications").select("id",{count:"exact",head:true}).eq("user_id",uid).is("read_at",null).is("archived_at",null)
      ]);
      let rows=list.data??[],total=hidden.length?((count.data??[]) as unknown as {kind:string;link:string|null}[]).filter(visible).length:count.count??0,archive=true;
      if(list.error?.code==="42703"||count.error?.code==="42703"){
        archive=false;
        let fallback=db.from("notifications").select(columns).eq("user_id",uid);
        if(tab==="unread")fallback=fallback.is("read_at",null);
        const [legacy,legacyCount]=await Promise.all([
          fallback.order("created_at",{ascending:false}).limit(limit).returns<InboxItem[]>(),
          db.from("notifications").select("id",{count:"exact",head:true}).eq("user_id",uid).is("read_at",null)
        ]);
        if(legacy.error||legacyCount.error)throw new Error("query");
        rows=tab==="archived"?[]:legacy.data??[];total=legacyCount.count??0;
      }else if(list.error||count.error)throw new Error("query");
      if(hidden.length)rows=rows.filter(visible).slice(0,limit);
      const senders=await loadSenders(db,rows);
      if(active.current&&request===seq.current){setMeta(senders);setItems(rows);setUnread(total);setArchiveAvailable(archive);setError("");}
    }catch{if(active.current&&request===seq.current){setError("Notifikasi belum dapat dimuat. Coba muat ulang.");setUnread(null);setItems([]);}}
    finally{if(active.current&&request===seq.current)setLoading(false);}
  },[limit,tab,hiddenKey]);
  useEffect(()=>{
    active.current=true;setLoading(true);setItems([]);void refresh();
    const tick=()=>{if(document.visibilityState==="visible")void refresh();};
    // Notifikasi baru juga datang lewat sinyal langsung; pengecekan rutin cukup tiap 60 detik (hemat database).
    const interval=window.setInterval(tick,60000);
    window.addEventListener("focus",tick);
    window.addEventListener(CHANGED,tick);
    document.addEventListener("visibilitychange",tick);
    return()=>{active.current=false;seq.current++;window.clearInterval(interval);window.removeEventListener("focus",tick);window.removeEventListener(CHANGED,tick);document.removeEventListener("visibilitychange",tick);};
  },[refresh]);
  useDashboardSync(["notifications"],()=>{void refresh();});
  async function mark(id?:string){
    if(busy.current)return false;
    busy.current=true;seq.current++;setSaving(true);setError("");
    let ok=false;
    try{
      const db=createClient();const auth=await sessionUser(db);
      if(auth.error||!auth.data.user)throw new Error("session");
      let q=db.from("notifications").update({read_at:new Date().toISOString()}).eq("user_id",auth.data.user.id).is("read_at",null);
      if(id)q=q.eq("id",id);else if(archiveAvailable)q=q.is("archived_at",null);
      const result=await q;
      if(result.error)throw result.error;
      ok=true;
    }catch{if(active.current)setError("Gagal menandai notifikasi. Coba lagi.");}
    finally{busy.current=false;if(active.current){setSaving(false);if(ok){await refresh();window.dispatchEvent(new Event(CHANGED));}}}
    return ok;
  }
  async function remove(id?:string){
    if(busy.current)return;
    const cutoff=new Date().toISOString();
    if(!await askConfirm(id?"Hapus notifikasi ini?":"Hapus semua notifikasi milik akun ini, termasuk yang belum dibaca?"))return;
    busy.current=true;seq.current++;setSaving(true);setError("");let ok=false;
    try{
      const db=createClient();const auth=await sessionUser(db);
      if(auth.error||!auth.data.user)throw new Error("session");
      let q=db.from("notifications").delete().eq("user_id",auth.data.user.id);
      q=id?q.eq("id",id):q.lte("created_at",cutoff);
      const result=await q;if(result.error)throw result.error;ok=true;
    }catch{if(active.current)setError("Gagal menghapus notifikasi. Coba lagi.");}
    finally{busy.current=false;if(active.current){setSaving(false);if(ok){await refresh();window.dispatchEvent(new Event(CHANGED));}}}
  }
  async function archive(id:string,restore=false){
    if(busy.current||!archiveAvailable)return;
    busy.current=true;seq.current++;setSaving(true);setError("");let ok=false;
    try{
      const db=createClient();const auth=await sessionUser(db);
      if(auth.error||!auth.data.user)throw new Error("session");
      const result=await db.from("notifications").update({archived_at:restore?null:new Date().toISOString()}).eq("user_id",auth.data.user.id).eq("id",id);
      if(result.error)throw result.error;ok=true;
    }catch{if(active.current)setError("Gagal memperbarui arsip. Coba lagi.");}
    finally{busy.current=false;if(active.current){setSaving(false);if(ok){await refresh();window.dispatchEvent(new Event(CHANGED));}}}
  }
  return {items,meta,unread,loading,error,saving,refresh,mark,remove,archive,archiveAvailable};
}
function NotificationList({items,meta={},role,theme,mark,remove,archive,archiveAvailable,onNavigate,saving,phoneLimit}:{phoneLimit?:number;items:InboxItem[];meta?:Record<string,{sender:Sender|null;type:string|null}>;role:Role;theme:"light"|"dark";mark:(id:string)=>Promise<boolean>;remove:(id:string)=>Promise<void>;archive:(id:string,restore?:boolean)=>Promise<void>;archiveAvailable:boolean;onNavigate?:()=>void;saving:boolean}){
  const router=useRouter();
  return <ul className="space-y-2 p-3">{items.map((n,index)=>{
    const href=notificationV3Href(n.link,role,theme);
    const category=notificationCategory(n),Icon=categoryIcon[category];
    const unread=!n.read_at&&!n.archived_at;
    const info=meta[n.id];const sender=info?.sender??null;
    const message=sender?senderMessage(n,info?.type??null):null;
    const extra=extraBody(n.body??"",sender);
    return <li key={n.id} className={`rounded-xl border p-3 ${phoneLimit!==undefined&&index>=phoneLimit?"max-md:hidden":""} ${unread?"border-[var(--s3-brand-border)] bg-[var(--s3-soft)]":"border-[var(--s3-border)] bg-[var(--s3-card)]"}`}>
      <div className="flex items-start gap-3">
        {sender?<Avatar name={sender.name} src={sender.avatar} size={40}/>:<span className="grid size-10 shrink-0 place-items-center rounded-full bg-[var(--s3-nested)] text-[var(--s3-action-text)]"><Icon className="size-4" aria-hidden/></span>}
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2">
            <strong className="min-w-0 truncate text-[14px] leading-5">{sender?.name??"Creative Dashboard"}</strong>
            {unread&&<span className="size-2 shrink-0 self-center rounded-full bg-[var(--s3-brand)]" aria-label="Belum dibaca"/>}
            <time dateTime={n.created_at} title={formatLongDate(n.created_at)} className={`ml-auto shrink-0 text-[11px] ${unread?"font-semibold text-[var(--s3-action-text)]":"text-[var(--s3-muted)]"}`}>{formatTime(n.created_at)}</time>
          </div>
          <p className="mt-0.5 break-words text-[13px] leading-5">{message?message.charAt(0).toUpperCase()+message.slice(1):n.title}</p>
          {extra&&<p className="mt-1 line-clamp-3 whitespace-pre-wrap break-words text-[12px] leading-5 text-[var(--s3-muted)]">{extra}</p>}
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {href&&<Button type="button" size="sm" variant="secondary" data-open-href={href} disabled={saving} className="h-8 gap-1 px-2 text-xs" onClick={async()=>{const freshQc=isQcDetailHref(href);if(!n.read_at&&!(await mark(n.id))&&!freshQc)return;onNavigate?.();if(freshQc){window.location.assign(href);return;}router.push(href);}}>{actionLabel[category]}<ChevronRight className="size-3.5" aria-hidden/></Button>}
            <div className="ml-auto flex items-center gap-1">
              {!n.read_at&&<button type="button" disabled={saving} title="Tandai dibaca" aria-label={"Tandai dibaca: "+n.title} onClick={()=>void mark(n.id)} className="s3-focus grid size-8 place-items-center rounded-md text-[var(--s3-muted)] hover:bg-[var(--s3-nested)]"><Mail className="size-4"/></button>}
              {archiveAvailable&&<button type="button" disabled={saving} title={n.archived_at?"Kembalikan ke inbox":"Arsipkan"} aria-label={(n.archived_at?"Kembalikan: ":"Arsipkan: ")+n.title} onClick={()=>void archive(n.id,!!n.archived_at)} className="s3-focus grid size-8 place-items-center rounded-md text-[var(--s3-muted)] hover:bg-[var(--s3-nested)]">{n.archived_at?<ArchiveRestore className="size-4"/>:<Archive className="size-4"/>}</button>}
              <button type="button" disabled={saving} onClick={()=>void remove(n.id)} aria-label={"Hapus notifikasi: "+n.title} title="Hapus notifikasi" className="s3-focus grid size-8 place-items-center rounded-md text-[var(--s3-muted)] hover:bg-[var(--s3-bad-soft)] hover:text-[var(--s3-bad)]"><Trash2 className="size-4"/></button>
            </div>
          </div>
        </div>
      </div>
    </li>;
  })}</ul>;
}
function Empty({loading,error}:{loading:boolean;error:string}){
  return <p className="p-5 text-center text-xs text-[var(--s3-muted)]">{loading?"Memuat notifikasi…":error?"": "Tidak ada notifikasi pada pilihan ini."}</p>;
}
export function V3NotificationBell({role,theme}:{role:Role;theme:"light"|"dark"}){
  const n=useNotifications(20);const [open,setOpen]=useState(false);const [showSettings,setShowSettings]=useState(false);
  return <><NotificationWatcher role={role} theme={theme}/><NotificationPrompt/><KpiUrgentPrompt role={role} theme={theme}/><Popover open={open} onOpenChange={v=>{setOpen(v);if(v)void n.refresh();}}>
    <PopoverTrigger asChild><button className="s3-focus relative grid size-10 place-items-center rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] hover:bg-[var(--s3-nested)]" aria-label={n.unread===null?"Notifikasi":`Notifikasi, ${n.unread} belum dibaca`}><Bell className="size-5"/>{!!n.unread&&<span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-[var(--s3-bad)] px-1 text-center text-[10px] font-bold text-white">{n.unread>99?"99+":n.unread}</span>}</button></PopoverTrigger>
    <PopoverContent align="end" className="w-[min(390px,92vw)] rounded-2xl border-[var(--s3-border)] bg-[var(--s3-card)] p-0 text-[var(--s3-text)] shadow-xl">
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-b border-[var(--s3-border)] p-3">
        <div className="shrink-0"><h2 className="text-sm font-bold">Notifikasi</h2><p className="text-xs text-[var(--s3-muted)]">{n.unread===null?"—":n.unread} belum dibaca</p></div>
        <div className="ml-auto flex shrink-0 items-center gap-1">
          <Button size="sm" variant="ghost" className="px-2" aria-label="Pengaturan notifikasi" title="Pengaturan notifikasi" aria-expanded={showSettings} onClick={()=>setShowSettings(v=>!v)}><Settings2 className="size-4"/></Button>
          <Button size="sm" variant="ghost" className="gap-1 px-2 text-xs" disabled={n.saving||!n.unread} onClick={()=>void n.mark()}><CheckCheck className="size-3.5"/>Tandai semua</Button>
          <Button size="sm" variant="ghost" className="gap-1 px-2 text-xs text-[var(--s3-muted)] hover:text-[var(--s3-bad)]" disabled={n.saving||!n.items.length} onClick={()=>void n.remove()}><Trash2 className="size-3.5"/>Hapus semua</Button>
        </div>
      </div>
      {showSettings&&<div className="max-h-[60dvh] space-y-3 overflow-y-auto border-b border-[var(--s3-border)] bg-[var(--s3-nested)] p-3"><NotificationCategorySettings/><div className="border-t border-[var(--s3-border)] pt-3"><NotificationSoundSettings/></div></div>}
      {n.error&&<p role="alert" className="p-3 text-xs text-[var(--s3-bad)]">{n.error}</p>}
      <div className="max-h-[55dvh] overflow-y-auto">{n.items.length?<NotificationList items={n.items} meta={n.meta} role={role} theme={theme} mark={n.mark} remove={n.remove} archive={n.archive} archiveAvailable={n.archiveAvailable} saving={n.saving} onNavigate={()=>setOpen(false)}/>:<Empty loading={n.loading} error={n.error}/>}</div>
      <Link href={"/preview-dashboard/notifications-v3"+(theme==="dark"?"?tema=gelap":"")} onClick={()=>setOpen(false)} className="block border-t border-[var(--s3-border)] p-3 text-center text-xs font-semibold text-[var(--s3-action-text)]">Lihat semua notifikasi</Link>
    </PopoverContent>
  </Popover></>;
}
export function V3NotificationCenter({role,theme}:{role:Role;theme:"light"|"dark"}){
  const [tab,setTab]=useState<InboxTab>("inbox");
  const n=useNotifications(100,tab);
  const [category,setCategory]=useState("all");
  // HP: tampil 20 dulu supaya halaman tidak terlalu panjang.
  const [phoneLimit,setPhoneLimit]=useState(20);
  const [prefs]=useSoundPrefs();
  const shown=CATEGORIES.filter(c=>!prefs.hidden.includes(c));
  // Kategori yang baru dimatikan otomatis kembali ke "Semua".
  const activeCategory=category!=="all"&&prefs.hidden.includes(category as NotificationCategory)?"all":category;
  const filtered=n.items.filter(x=>activeCategory==="all"||notificationCategory(x)===activeCategory);
  return <section className="s3-surface min-w-0 overflow-hidden">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--s3-border)] px-4 py-3">
      <div className="flex flex-wrap items-center gap-1" aria-label="Tampilan notifikasi">{(["inbox","unread","archived"] as const).map(v=><button type="button" key={v} disabled={v==="archived"&&!n.archiveAvailable} aria-pressed={tab===v} onClick={()=>setTab(v)} className={`s3-focus rounded-lg px-3 py-2 text-xs font-semibold disabled:opacity-40 ${tab===v?"bg-[var(--s3-soft)] text-[var(--s3-action-text)]":"text-[var(--s3-muted)] hover:bg-[var(--s3-nested)]"}`}>{v==="inbox"?"Masuk":v==="unread"?"Belum dibaca":"Arsip"}</button>)}</div>
      <span className="text-xs text-[var(--s3-muted)]">{n.unread??"—"} belum dibaca</span>
    </div>
    <div className="flex flex-wrap items-center gap-3 border-b border-[var(--s3-border)] p-4">
      <label className="text-xs font-medium">Kategori <span className="ml-2 inline-block w-40 align-middle"><SelectField value={activeCategory} onChange={setCategory} options={[{value:"all",label:"Semua"},...shown.map(x=>({value:x,label:x}))]}/></span></label>
      <div className="ml-auto flex flex-wrap items-center gap-2"><Button variant="secondary" size="sm" disabled={n.saving} onClick={()=>void n.refresh()}><RefreshCw className="size-4"/>Muat ulang</Button><Button variant="secondary" size="sm" disabled={n.saving||!n.unread} onClick={()=>void n.mark()}><CheckCheck className="size-4"/>Tandai semua</Button><Button size="sm" variant="ghost" className="text-[var(--s3-muted)] hover:text-[var(--s3-bad)]" disabled={n.saving||!n.items.length} onClick={()=>void n.remove()}><Trash2 className="size-4"/>Hapus semua</Button></div>
    </div>
    <details className="group border-b border-[var(--s3-border)]"><summary className="s3-focus flex min-h-11 cursor-pointer list-none items-center gap-2 px-4 text-xs font-semibold [&::-webkit-details-marker]:hidden"><Settings2 className="size-4"/>Pengaturan notifikasi</summary><div className="max-w-md space-y-3 px-4 pb-4"><NotificationCategorySettings/><div className="border-t border-[var(--s3-border)] pt-3"><NotificationSoundSettings/></div></div></details>
    {!n.archiveAvailable&&!n.loading&&<p className="px-4 pt-3 text-xs text-[var(--s3-muted)]">Arsip belum aktif pada database ini.</p>}
    {n.error&&<p role="alert" className="p-3 text-xs text-[var(--s3-bad)]">{n.error}</p>}
    {filtered.length?<><NotificationList phoneLimit={phoneLimit} items={filtered} meta={n.meta} role={role} theme={theme} mark={n.mark} remove={n.remove} archive={n.archive} archiveAvailable={n.archiveAvailable} saving={n.saving}/>{filtered.length>phoneLimit&&<div className="px-3 pb-3 md:hidden"><Button variant="secondary" className="w-full" onClick={()=>setPhoneLimit(x=>x+20)}>Tampilkan lagi · {filtered.length-phoneLimit}</Button></div>}</>:<Empty loading={n.loading} error={n.error}/>}
  </section>;
}
