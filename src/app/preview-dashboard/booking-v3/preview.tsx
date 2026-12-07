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
import {saveBooking} from "./actions";
import {DEMO_KEY,decodeDemoBookings,applyDemoBooking,type BookingDraft} from "@/lib/booking-demo-v3";
import {BookingWeekCalendar} from "@/components/spv3/booking-week-calendar";
type Props={me:{id:string;role:Role;team_id:string|null};teamSlug?:string;month:string;today:string;nowMs:number;theme:"light"|"dark";initialBookingId:string|null;initialWeek?:string;items:TakeBooking[];people:BookingPerson[];available:boolean;operational:boolean;demo?:boolean};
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
  <PageHeader title="Jadwal Take & Booking" date="Jadwal bersama tim Sosmed dan Marketing · WIB" action={demo?<Button size="sm" variant="ghost" onClick={resetDemo} title="Reset data demo lokal, bukan data tim">Reset demo</Button>:undefined}/>
  {!available?<div role="alert" className="s3-surface p-5 text-sm">{demo?(demoError||"Memuat jadwal demo…"):"Database booking belum tersedia. Pembuatan jadwal terkunci."}</div>:<> 
  <section className="s3-surface min-w-0 p-3">
   <BookingWeekCalendar key={week} today={today} items={items} people={people} initialWeek={week} nowMs={props.nowMs} canCreate={operational&&available} canEdit={editable}
    submit={d=>onSave({id:d.id,expected:d.expected,location:d.location,purpose:d.purpose,start:d.start,end:d.end,units:d.units,people:d.people,status:d.status})}
    onSubmitted={saved}/>
  </section></>}
 </AppShell>;
}
