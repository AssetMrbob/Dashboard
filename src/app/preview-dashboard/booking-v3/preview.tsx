"use client";
import {useState,useEffect} from "react";
import { askConfirm } from "@/components/spv3/confirm-dialog";
import {useRouter} from "next/navigation";
import {AppShell} from "@/components/spv3/app-shell";
import {PageHeader} from "@/components/spv3/page-header";
import {Button} from "@/components/ui/button";
import {canManageBooking,localDate,type TakeBooking,type BookingPerson,bookingWeekStart} from "@/lib/booking-v3";
import "./booking-responsive.css";
import type {Role} from "@/lib/types";
import {saveBooking,restoreBooking} from "./actions";
import {DEMO_KEY,decodeDemoBookings,applyDemoBooking,type BookingDraft} from "@/lib/booking-demo-v3";
import {BookingWeekCalendar} from "@/components/spv3/booking-week-calendar";
export type DeletedBooking={id:string;booking_id:string;deleted_name:string;deleted_at:string;booking:TakeBooking};
type Props={deleted?:DeletedBooking[];me:{id:string;role:Role;team_id:string|null};teamSlug?:string;month:string;today:string;nowMs:number;theme:"light"|"dark";initialBookingId:string|null;initialWeek?:string;items:TakeBooking[];people:BookingPerson[];available:boolean;operational:boolean;demo?:boolean};
export function BookingView(props:Props){
 const {me,teamSlug,month,today,theme,people}=props;const demo=props.demo===true;
 const [demoRows,setDemoRows]=useState<TakeBooking[]>([]),[demoReady,setDemoReady]=useState(false),[demoError,setDemoError]=useState("");
 useEffect(()=>{if(!demo)return;const load=()=>{try{setDemoRows(decodeDemoBookings(window.localStorage.getItem(DEMO_KEY)));setDemoError("");setDemoReady(true);}catch{setDemoReady(false);setDemoError("Data demo tidak dapat dibaca. Reset demo untuk mulai ulang.");}};load();const sync=(event:StorageEvent)=>{if(event.key===DEMO_KEY||event.key===null)load();};window.addEventListener("storage",sync);return()=>window.removeEventListener("storage",sync);},[demo]);
 const items=demo?demoRows:props.items,available=demo?demoReady:props.available,operational=demo?demoReady:props.operational;
 const router=useRouter();
 useEffect(()=>{if(demo)return;const refresh=()=>{if(document.visibilityState==="visible")router.refresh();};const timer=window.setInterval(refresh,30000);window.addEventListener("focus",refresh);document.addEventListener("visibilitychange",refresh);return()=>{window.clearInterval(timer);window.removeEventListener("focus",refresh);document.removeEventListener("visibilitychange",refresh);};},[demo,router]);
 const base=month+"-01";
 const monday=bookingWeekStart;
 const [week,setWeek]=useState(()=>monday(props.initialWeek??(props.items.find(b=>b.id===props.initialBookingId)?localDate(props.items.find(b=>b.id===props.initialBookingId)!.starts_at):month===today.slice(0,7)?today:base)));
 const editable=(b:TakeBooking)=>operational&&b.status==="booked"&&canManageBooking(b,me);
 const pageHref=(m:string)=>"/preview-dashboard/booking-v3?m="+m+(demo?"&mode=demo":props.operational?"&mode=operasional":"")+(theme==="dark"?"&tema=gelap":"");
 async function onSave(draft:BookingDraft){
  if(!demo)return saveBooking(draft);
  try{const current=decodeDemoBookings(window.localStorage.getItem(DEMO_KEY));const result=applyDemoBooking(current,draft,crypto.randomUUID(),new Date().toISOString());if(!result.ok){setDemoRows(current);return {ok:false,message:result.message};}window.localStorage.setItem(DEMO_KEY,JSON.stringify(result.rows));setDemoRows(result.rows);return {ok:true,message:"Jadwal demo tersimpan di browser."};}catch{return {ok:false,message:"Penyimpanan demo gagal. Periksa akses penyimpanan browser."};}
 }
 function saved(day:string){const target=monday(day);setWeek(target);if(day.slice(0,7)!==month||target!==week)router.push(pageHref(day.slice(0,7))+"&w="+target);else if(!demo)router.refresh();}
 async function resetDemo(){if(!demo||!await askConfirm("Hapus seluruh jadwal DEMO pada browser ini?"))return;try{window.localStorage.removeItem(DEMO_KEY);setDemoRows([]);setDemoReady(true);setDemoError("");}catch{setDemoError("Reset demo gagal.");}}
 return <AppShell role={me.role} teamSlug={teamSlug} activeHref="/booking" initialTheme={theme} dataFixture={demo}>
  <PageHeader title="Jadwal Take & Booking" action={demo?<Button size="sm" variant="ghost" onClick={resetDemo} title="Reset data demo lokal, bukan data tim">Reset demo</Button>:undefined}/>
  {!available?<div role="alert" className="s3-surface p-5 text-sm">{demo?(demoError||"Memuat jadwal demo…"):"Database booking belum tersedia. Pembuatan jadwal terkunci."}</div>:<> 
  <section className="s3-surface min-w-0 p-3">
   <BookingWeekCalendar key={week} today={today} items={items} people={people} initialWeek={week} nowMs={props.nowMs} canCreate={operational&&available} canEdit={editable}
    submit={d=>onSave({id:d.id,expected:d.expected,location:d.location,purpose:d.purpose,start:d.start,end:d.end,units:d.units,people:d.people,status:d.status})}
    onSubmitted={saved}/>
  </section>
  {!demo&&props.deleted&&props.deleted.length>0&&<DeletedPanel rows={props.deleted} nowMs={props.nowMs} canRestore={operational} onDone={()=>router.refresh()}/>}</>}
 </AppShell>;
}

/** Booking yang dihapus dari halaman publik: riwayat + tombol pulihkan (permintaan 8 Des). */
function DeletedPanel({rows,nowMs,canRestore,onDone}:{rows:DeletedBooking[];nowMs:number;canRestore:boolean;onDone:()=>void}){
 const [busy,setBusy]=useState<string|null>(null),[msg,setMsg]=useState("");
 const fmt=(iso:string,o:Intl.DateTimeFormatOptions)=>new Date(iso).toLocaleString("id-ID",{timeZone:"Asia/Jakarta",...o});
 async function restore(d:DeletedBooking){
  if(busy||!await askConfirm({title:"Pulihkan booking?",message:`"${d.booking.purpose}" kembali ke jadwal bila alat dan jamnya masih kosong.`,confirmLabel:"Pulihkan"}))return;
  setBusy(d.booking_id);setMsg("");const r=await restoreBooking(d.booking_id);setBusy(null);setMsg(r.message);if(r.ok)onDone();
 }
 return <section aria-label="Dihapus dari halaman publik" className="s3-surface mt-3 min-w-0 p-4">
  <h2 className="text-[15px] font-bold">Dihapus dari halaman publik ({rows.length})</h2>
  <p className="mt-0.5 text-[12px] text-[var(--s3-muted)]">Riwayat booking yang dihapus lewat /booking-publik. Pulihkan bila terhapus tidak sengaja.</p>
  {msg&&<p role="status" className="mt-2 text-[12px]">{msg}</p>}
  <ul className="mt-3 flex flex-col divide-y divide-[var(--s3-border)]">{rows.map(d=><li key={d.id} className="flex flex-wrap items-center gap-3 py-2.5 text-[13px]">
   <span className="min-w-0 flex-1"><strong className="block truncate">{d.booking.purpose}</strong><span className="block text-[12px] text-[var(--s3-muted)]">{d.booking.location} · {fmt(d.booking.starts_at,{weekday:"short",day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"})} · dihapus {d.deleted_name}, {fmt(d.deleted_at,{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"})}</span></span>
   {canRestore&&Date.parse(d.booking.ends_at)>nowMs?<Button size="sm" variant="secondary" disabled={busy!==null} onClick={()=>restore(d)}>{busy===d.booking_id?"Memulihkan…":"Pulihkan"}</Button>:<span className="text-[12px] text-[var(--s3-muted)]">{canRestore?"Sudah lewat":"Hanya baca"}</span>}
  </li>)}</ul>
 </section>;
}
