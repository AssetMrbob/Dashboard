"use client";
import { useCallback,useEffect,useRef,useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell,CheckCheck,ChevronRight,RefreshCw,Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { notificationCategory,notificationV3Href,type NotificationCategory } from "@/lib/notifications-v3";
import { formatTime,formatLongDate } from "@/lib/date";
import type { Notification,Role } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Popover,PopoverTrigger,PopoverContent } from "@/components/ui/popover";
const CATEGORIES:NotificationCategory[]=["QC","To-do","Laporan","Request","Konten","Booking","KPI","Lainnya"];
const columns="id,kind,title,body,link,read_at,created_at";
const CHANGED="mrbob:notifications-changed";
function useNotifications(limit:number){
  const [items,setItems]=useState<Notification[]>([]);
  const [unread,setUnread]=useState<number|null>(null);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [saving,setSaving]=useState(false);
  const busy=useRef(false), active=useRef(false), seq=useRef(0);
  const refresh=useCallback(async()=>{
    if(busy.current||!active.current)return;
    const request=++seq.current;
    try{
      const db=createClient();
      const auth=await db.auth.getUser();
      if(auth.error||!auth.data.user)throw new Error("session");
      const uid=auth.data.user.id;
      const [list,count]=await Promise.all([
        db.from("notifications").select(columns).eq("user_id",uid).order("created_at",{ascending:false}).limit(limit).returns<Notification[]>(),
        db.from("notifications").select("id",{count:"exact",head:true}).eq("user_id",uid).is("read_at",null),
      ]);
      if(list.error||count.error)throw new Error("query");
      if(active.current&&request===seq.current){setItems(list.data??[]);setUnread(count.count??0);setError("");}
    }catch{if(active.current&&request===seq.current){setError("Notifikasi belum dapat dimuat. Coba muat ulang.");setUnread(null);setItems([]);}}
    finally{if(active.current&&request===seq.current)setLoading(false);}
  },[limit]);
  useEffect(()=>{
    active.current=true;void refresh();
    const tick=()=>{if(document.visibilityState==="visible")void refresh();};
    const interval=window.setInterval(tick,30000);
    window.addEventListener("focus",tick);
    window.addEventListener(CHANGED,tick);
    document.addEventListener("visibilitychange",tick);
    return()=>{active.current=false;seq.current++;window.clearInterval(interval);window.removeEventListener("focus",tick);window.removeEventListener(CHANGED,tick);document.removeEventListener("visibilitychange",tick);};
  },[refresh]);
  async function mark(id?:string){
    if(busy.current)return false;
    busy.current=true;seq.current++;setSaving(true);setError("");
    let ok=false;
    try{
      const db=createClient();const auth=await db.auth.getUser();
      if(auth.error||!auth.data.user)throw new Error("session");
      let q=db.from("notifications").update({read_at:new Date().toISOString()}).eq("user_id",auth.data.user.id).is("read_at",null);
      if(id)q=q.eq("id",id);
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
    if(!window.confirm(id?"Hapus notifikasi ini?":"Hapus semua notifikasi milik akun ini, termasuk yang belum dibaca?"))return;
    busy.current=true;seq.current++;setSaving(true);setError("");let ok=false;
    try{
      const db=createClient();const auth=await db.auth.getUser();
      if(auth.error||!auth.data.user)throw new Error("session");
      let q=db.from("notifications").delete().eq("user_id",auth.data.user.id);
      q=id?q.eq("id",id):q.lte("created_at",cutoff);
      const result=await q;if(result.error)throw result.error;ok=true;
    }catch{if(active.current)setError("Gagal menghapus notifikasi. Coba lagi.");}
    finally{busy.current=false;if(active.current){setSaving(false);if(ok){await refresh();window.dispatchEvent(new Event(CHANGED));}}}
  }
  return {items,unread,loading,error,saving,refresh,mark,remove};
}
function NotificationList({items,role,theme,mark,remove,onNavigate,saving}:{items:Notification[];role:Role;theme:"light"|"dark";mark:(id:string)=>Promise<boolean>;remove:(id:string)=>Promise<void>;onNavigate?:()=>void;saving:boolean}){
  const router=useRouter();
  return <ul className="divide-y divide-[var(--s3-border)]">{items.map(n=>{
    const href=notificationV3Href(n.link,role,theme);
    const category=notificationCategory(n);
    return <li key={n.id} className={`flex gap-3 px-3 py-3 ${!n.read_at?"bg-[var(--s3-soft)]":""}`}>
      <span className={`mt-2 size-2 shrink-0 rounded-full ${!n.read_at?"bg-[var(--s3-brand)]":"bg-[var(--s3-border)]"}`} aria-label={n.read_at?"Dibaca":"Belum dibaca"}/>
      <button type="button" disabled={saving} className="s3-focus min-w-0 flex-1 text-left" onClick={async()=>{if(!n.read_at&&!(await mark(n.id)))return;if(href){onNavigate?.();router.push(href);}}}>
        <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-[11px] font-semibold text-[var(--s3-action-text)]">{category}</span><span className="text-[11px] text-[var(--s3-muted)]">{formatLongDate(n.created_at)} · {formatTime(n.created_at)}</span></div>
        <p className="mt-1 break-words text-[13px] font-semibold">{n.title}</p>
        {n.body&&<p className="mt-1 whitespace-pre-wrap break-words text-[12px] text-[var(--s3-muted)]">{n.body}</p>}
        {href&&<span className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-[var(--s3-action-text)]">Buka modul <ChevronRight className="size-3"/></span>}
      </button>
      <button type="button" disabled={saving} onClick={()=>void remove(n.id)} aria-label={"Hapus notifikasi: "+n.title} title="Hapus notifikasi" className="s3-focus grid size-7 shrink-0 place-items-center rounded-lg text-[var(--s3-muted)] hover:bg-[var(--s3-bad-soft)] hover:text-[var(--s3-bad)]"><Trash2 className="size-3.5"/></button>
    </li>;
  })}</ul>;
}
function Empty({loading,error}:{loading:boolean;error:string}){
  return <p className="p-5 text-center text-xs text-[var(--s3-muted)]">{loading?"Memuat notifikasi…":error?"": "Tidak ada notifikasi pada pilihan ini."}</p>;
}
export function V3NotificationBell({role,theme}:{role:Role;theme:"light"|"dark"}){
  const n=useNotifications(20);const [open,setOpen]=useState(false);
  return <Popover open={open} onOpenChange={v=>{setOpen(v);if(v)void n.refresh();}}>
    <PopoverTrigger asChild><button className="s3-focus relative grid size-10 place-items-center rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] hover:bg-[var(--s3-nested)]" aria-label={n.unread===null?"Notifikasi":`Notifikasi, ${n.unread} belum dibaca`}><Bell className="size-5"/>{!!n.unread&&<span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-[var(--s3-bad)] px-1 text-center text-[10px] font-bold text-white">{n.unread>99?"99+":n.unread}</span>}</button></PopoverTrigger>
    <PopoverContent align="end" className="w-[min(390px,92vw)] rounded-2xl border-[var(--s3-border)] bg-[var(--s3-card)] p-0 text-[var(--s3-text)] shadow-xl">
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-b border-[var(--s3-border)] p-3">
        <div className="shrink-0"><h2 className="text-sm font-bold">Notifikasi</h2><p className="text-xs text-[var(--s3-muted)]">{n.unread===null?"—":n.unread} belum dibaca</p></div>
        <div className="ml-auto flex shrink-0 items-center gap-1">
          <Button size="sm" variant="ghost" className="gap-1 px-2 text-xs" disabled={n.saving||!n.unread} onClick={()=>void n.mark()}><CheckCheck className="size-3.5"/>Tandai semua</Button>
          <Button size="sm" variant="ghost" className="gap-1 px-2 text-xs text-[var(--s3-muted)] hover:text-[var(--s3-bad)]" disabled={n.saving||!n.items.length} onClick={()=>void n.remove()}><Trash2 className="size-3.5"/>Hapus semua</Button>
        </div>
      </div>
      {n.error&&<p role="alert" className="p-3 text-xs text-[var(--s3-bad)]">{n.error}</p>}
      <div className="max-h-[55dvh] overflow-y-auto">{n.items.length?<NotificationList items={n.items} role={role} theme={theme} mark={n.mark} remove={n.remove} saving={n.saving} onNavigate={()=>setOpen(false)}/>:<Empty loading={n.loading} error={n.error}/>}</div>
      <Link href={"/preview-dashboard/notifications-v3"+(theme==="dark"?"?tema=gelap":"")} onClick={()=>setOpen(false)} className="block border-t border-[var(--s3-border)] p-3 text-center text-xs font-semibold text-[var(--s3-action-text)]">Lihat semua notifikasi</Link>
    </PopoverContent>
  </Popover>;
}
export function V3NotificationCenter({role,theme}:{role:Role;theme:"light"|"dark"}){
  const n=useNotifications(100);
  const [category,setCategory]=useState("all"),[unreadOnly,setUnreadOnly]=useState(false);
  const filtered=n.items.filter(x=>(category==="all"||notificationCategory(x)===category)&&(!unreadOnly||!x.read_at));
  return <section className="s3-surface min-w-0 overflow-hidden">
    <div className="flex flex-wrap items-center gap-3 border-b border-[var(--s3-border)] p-4">
      <label className="text-xs font-medium">Kategori <select className="s3-focus ml-2 rounded-lg border border-[var(--s3-border)] bg-[var(--s3-card)] p-2" value={category} onChange={e=>setCategory(e.target.value)}><option value="all">Semua</option>{CATEGORIES.map(x=><option key={x}>{x}</option>)}</select></label>
      <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={unreadOnly} onChange={e=>setUnreadOnly(e.target.checked)}/>Belum dibaca saja</label>
      <div className="ml-auto flex flex-wrap items-center gap-2"><Button variant="secondary" size="sm" disabled={n.saving} onClick={()=>void n.refresh()}><RefreshCw className="size-4"/>Muat ulang</Button><Button variant="secondary" size="sm" disabled={n.saving||!n.unread} onClick={()=>void n.mark()}><CheckCheck className="size-4"/>Tandai semua</Button><Button size="sm" variant="ghost" className="text-[var(--s3-muted)] hover:text-[var(--s3-bad)]" disabled={n.saving||!n.items.length} onClick={()=>void n.remove()}><Trash2 className="size-4"/>Hapus semua</Button></div>
    </div>
    <p className="px-4 pt-3 text-xs text-[var(--s3-muted)]">{n.unread??"—"} belum dibaca · menampilkan maksimal 100 notifikasi terbaru.</p>
    {n.error&&<p role="alert" className="p-3 text-xs text-[var(--s3-bad)]">{n.error}</p>}
    {filtered.length?<NotificationList items={filtered} role={role} theme={theme} mark={n.mark} remove={n.remove} saving={n.saving}/>:<Empty loading={n.loading} error={n.error}/>}
  </section>;
}
