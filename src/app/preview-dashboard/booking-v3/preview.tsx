"use client";
import {useState,useRef} from "react";
import {useRouter} from "next/navigation";
import Link from "next/link";
import {CalendarDays,List,Plus,ChevronLeft,ChevronRight} from "lucide-react";
import {AppShell} from "@/components/spv3/app-shell";
import {PageHeader} from "@/components/spv3/page-header";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {Dialog,DialogContent} from "@/components/ui/dialog";
import {BOOKING_UNITS,bookingInstant,canManageBooking,findBookingConflicts,localDate,localTime,unitName,type TakeBooking,type BookingPerson,type BookingStatus} from "@/lib/booking-v3";
import {addDays,formatLongDate} from "@/lib/date";
import type {Role} from "@/lib/types";
import {saveBooking} from "./actions";
type Props={me:{id:string;role:Role;team_id:string|null};teamSlug?:string;month:string;today:string;nowMs:number;theme:"light"|"dark";initialBookingId:string|null;items:TakeBooking[];people:BookingPerson[];available:boolean;operational:boolean};
const statusLabel={booked:"Terjadwal",done:"Selesai",cancelled:"Dibatalkan"};
function shiftMonth(month:string,delta:number){const d=new Date(month+"-01T00:00:00Z");d.setUTCMonth(d.getUTCMonth()+delta);return d.toISOString().slice(0,7);}
function names(ids:string[],people:BookingPerson[]){return ids.map(id=>people.find(p=>p.id===id)?.nickname??"Anggota nonaktif").join(", ");}
function BookingForm({row,items,people,me,date,nowMs,theme,operational,onClose}:{row:TakeBooking|null;items:TakeBooking[];people:BookingPerson[];me:Props["me"];date:string;nowMs:number;theme:Props["theme"];operational:boolean;onClose:()=>void}){
 const router=useRouter();
 const [day,setDay]=useState(row?localDate(row.starts_at):date);
 const [start,setStart]=useState(row?localTime(row.starts_at):"09:00"),[end,setEnd]=useState(row?localTime(row.ends_at):"10:00");
 const [location,setLocation]=useState(row?.location??""),[purpose,setPurpose]=useState(row?.purpose??"");
 const [units,setUnits]=useState<string[]>(row?.resource_units??[]),[participants,setParticipants]=useState<string[]>(row?.person_ids??[me.id]);
 const [pending,setPending]=useState(false),[notice,setNotice]=useState("");const busy=useRef(false);
 const begin=bookingInstant(day,start),finish=bookingInstant(day,end);
 const conflicts=findBookingConflicts(items,begin,finish,units,participants,row?.id);
 const writable=operational&&(!row||canManageBooking(row,me)&&row.status==="booked");
 const editable=writable&&(!row||Date.parse(row.starts_at)>nowMs);
 const valid=day&&start&&end&&Date.parse(finish)>Date.parse(begin)&&location.trim()&&purpose.trim()&&participants.length>0;
 async function submit(status:BookingStatus){
  if(busy.current||!writable)return;
  busy.current=true;setPending(true);setNotice("");
  try{
   const result=await saveBooking({id:row?.id??null,expected:row?.updated_at??null,location,purpose,start:new Date(begin).toISOString(),end:new Date(finish).toISOString(),units,people:participants,status});
   if(!result.ok){setNotice(result.message);return;}
   onClose();router.push("/preview-dashboard/booking-v3?m="+day.slice(0,7)+(theme==="dark"?"&tema=gelap":""));router.refresh();
  }catch{setNotice("Status belum dapat dikonfirmasi. Muat ulang jadwal sebelum mencoba lagi.");}
  finally{busy.current=false;setPending(false);}
 }
 const toggle=(value:string,arr:string[],set:(xs:string[])=>void)=>set(arr.includes(value)?arr.filter(x=>x!==value):[...arr,value]);
 return <form className="space-y-4" onSubmit={e=>{e.preventDefault();if(editable&&valid&&!conflicts.length)void submit("booked");}}>
  <fieldset disabled={!editable||pending} className="space-y-3">
   <div className="grid grid-cols-3 gap-3"><label className="text-xs font-medium">Tanggal<Input type="date" required value={day} onChange={e=>setDay(e.target.value)}/></label><label className="text-xs font-medium">Mulai WIB<Input type="time" required value={start} onChange={e=>setStart(e.target.value)}/></label><label className="text-xs font-medium">Selesai WIB<Input type="time" required value={end} onChange={e=>setEnd(e.target.value)}/></label></div>
   <label className="block text-xs font-medium">Lokasi<Input required maxLength={120} placeholder="Studio, gedung kelas…" value={location} onChange={e=>setLocation(e.target.value)}/></label>
   <label className="block text-xs font-medium">Kebutuhan<Input required maxLength={160} placeholder="VO, iklan, Member in Action…" value={purpose} onChange={e=>setPurpose(e.target.value)}/></label>
   {["Camera","Mic","Phone"].map(category=><div key={category}><p className="mb-1 text-xs font-semibold">{category}</p><div className="flex flex-wrap gap-2">{BOOKING_UNITS.filter(x=>x.category===category).map(x=><label key={x.id} className={`flex items-center gap-2 rounded-lg border p-2 text-xs ${units.includes(x.id)?"border-[var(--s3-brand)] bg-[var(--s3-soft)]":"border-[var(--s3-border)]"}`}><input type="checkbox" checked={units.includes(x.id)} onChange={()=>toggle(x.id,units,setUnits)}/>{x.label}</label>)}</div></div>)}
   <div><p className="mb-1 text-xs font-semibold">Person</p><div className="flex flex-wrap gap-2">{people.map(x=><label key={x.id} className="flex items-center gap-2 rounded-lg border border-[var(--s3-border)] p-2 text-xs"><input type="checkbox" checked={participants.includes(x.id)} onChange={()=>toggle(x.id,participants,setParticipants)}/>{x.nickname}</label>)}</div></div>
  </fieldset>
  {!!conflicts.length&&<div role="alert" className="rounded-xl bg-[var(--s3-bad-soft)] p-3 text-xs text-[var(--s3-bad)]"><strong>Jadwal bertabrakan</strong>{conflicts.map(c=><p key={c.kind+c.id+c.booking.id}>{c.kind==="device"?unitName(c.id):names([c.id],people)} · {localTime(c.booking.starts_at)}–{localTime(c.booking.ends_at)} · {c.booking.purpose}</p>)}</div>}
  {notice&&<p role="alert" className="text-xs text-[var(--s3-bad)]">{notice}</p>}
  <div className="flex flex-wrap justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Tutup</Button>{editable&&<Button disabled={!valid||!!conflicts.length||pending}>Simpan jadwal</Button>}{row&&writable&&<><Button type="button" variant="secondary" disabled={pending||Date.parse(row.starts_at)>nowMs} onClick={()=>{if(window.confirm("Tandai jadwal selesai?"))void submit("done");}}>Selesai</Button><Button type="button" variant="secondary" disabled={pending} onClick={()=>{if(window.confirm("Batalkan jadwal dan lepaskan alat?"))void submit("cancelled");}}>Batalkan</Button></>}</div>
 </form>;
}
export function BookingView(props:Props){
 const {me,teamSlug,month,today,theme,items,people,available,operational}=props;
 const [view,setView]=useState<"table"|"calendar">("table"),[filter,setFilter]=useState<"today"|"month">(month===today.slice(0,7)?"today":"month");
 const [selected,setSelected]=useState<TakeBooking|null>(items.find(b=>b.id===props.initialBookingId)??null);
 const [open,setOpen]=useState(Boolean(selected)),[date,setDate]=useState(today);
 const base=month+"-01",first=addDays(base,-((new Date(base+"T00:00:00Z").getUTCDay()+6)%7));
 const next=shiftMonth(month,1)+"-01";
 const days=Array.from({length:42},(_,i)=>addDays(first,i));
 const list=items.filter(b=>filter==="today"?localDate(b.starts_at)===today:localDate(b.starts_at)>=base&&localDate(b.starts_at)<next);
 function create(day:string){setSelected(null);setDate(day);setOpen(true);}
 function select(b:TakeBooking){setSelected(b);setOpen(true);}
 const monthHref=(d:number)=>"/preview-dashboard/booking-v3?m="+shiftMonth(month,d)+(theme==="dark"?"&tema=gelap":"");
 const dayItems=(d:string)=>items.filter(b=>localDate(b.starts_at)===d);
 return <AppShell role={me.role} teamSlug={teamSlug} activeHref="/booking" initialTheme={theme}>
  <PageHeader title="Jadwal Take & Booking" date="Jadwal bersama tim Sosmed dan Marketing · WIB" action={<Button disabled={!available||!operational} onClick={()=>create(month===today.slice(0,7)?today:base)}><Plus className="size-4"/>Tambah jadwal</Button>}/>
  <div className="s3-surface flex flex-wrap items-center gap-3 p-3 text-xs">{BOOKING_UNITS.map(u=><span key={u.id} className="rounded-lg border border-[var(--s3-border)] px-3 py-2">{u.label}</span>)}</div>
  {!available?<div role="alert" className="s3-surface p-5 text-sm">Database booking belum tersedia. Pembuatan jadwal terkunci.</div>:<>
   <div className="s3-surface flex flex-wrap items-center gap-2 p-3"><Button size="sm" variant={view==="table"?"primary":"secondary"} onClick={()=>setView("table")}><List className="size-4"/>Table</Button><Button size="sm" variant={view==="calendar"?"primary":"secondary"} onClick={()=>setView("calendar")}><CalendarDays className="size-4"/>Calendar</Button><div className="ml-auto flex items-center gap-2"><Button asChild variant="ghost" size="sm"><Link href={monthHref(-1)} aria-label="Bulan sebelumnya"><ChevronLeft className="size-4"/></Link></Button><strong className="text-sm">{new Intl.DateTimeFormat("id-ID",{month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(base+"T00:00:00Z"))}</strong><Button asChild variant="ghost" size="sm"><Link href={monthHref(1)} aria-label="Bulan berikutnya"><ChevronRight className="size-4"/></Link></Button></div></div>
   {view==="table"?<section className="s3-surface overflow-hidden"><div className="flex gap-2 p-3"><Button size="sm" variant={filter==="today"?"primary":"secondary"} onClick={()=>setFilter("today")}>Today</Button><Button size="sm" variant={filter==="month"?"primary":"secondary"} onClick={()=>setFilter("month")}>Bulan ini</Button></div><div className="overflow-x-auto"><table className="w-full min-w-[920px] text-left text-[13px]"><thead className="bg-[var(--s3-nested)] text-xs text-[var(--s3-muted)]"><tr>{["Tanggal","Lokasi","Jam","Kebutuhan","Camera","Mic","Phone","Person","Status"].map(x=><th key={x} className="p-3 font-semibold">{x}</th>)}</tr></thead><tbody>{list.map(b=><tr key={b.id} className="border-b border-[var(--s3-border)] hover:bg-[var(--s3-nested)]"><td className="p-3">{formatLongDate(localDate(b.starts_at))}</td><td className="p-3"><button className="s3-focus text-left font-semibold text-[var(--s3-action-text)]" onClick={()=>select(b)}>{b.location}</button></td><td className="whitespace-nowrap p-3">{localTime(b.starts_at)}–{localTime(b.ends_at)}</td><td className="p-3">{b.purpose}</td>{["Camera","Mic","Phone"].map(c=><td key={c} className="p-3">{b.resource_units.filter(id=>BOOKING_UNITS.some(u=>u.id===id&&u.category===c)).map(unitName).join(", ")||"—"}</td>)}<td className="p-3">{names(b.person_ids,people)}</td><td className="p-3">{statusLabel[b.status]}</td></tr>)}</tbody></table>{!list.length&&<p className="p-5 text-center text-sm text-[var(--s3-muted)]">Belum ada jadwal pada pilihan ini.</p>}</div></section>:<section className="s3-surface overflow-hidden"><div className="grid grid-cols-7 text-xs text-[var(--s3-muted)]">{["Sen","Sel","Rab","Kam","Jum","Sab","Min"].map(d=><div key={d} className="p-3 text-center">{d}</div>)}</div><div className="grid grid-cols-7">{days.map(day=><div key={day} className={`min-h-28 min-w-0 border border-[var(--s3-border)] p-2 ${day.startsWith(month)?"":"bg-[var(--s3-nested)]"}`}><div className="mb-2 flex justify-between text-xs"><span className={day===today?"font-bold text-[var(--s3-action-text)]":""}>{Number(day.slice(-2))}</span>{operational&&<button className="s3-focus" aria-label={"Tambah jadwal "+day} onClick={()=>create(day)}><Plus className="size-3.5"/></button>}</div>{dayItems(day).map(b=><button key={b.id} onClick={()=>select(b)} className={`s3-focus mb-1 block w-full break-words rounded-lg bg-[var(--s3-nested)] p-2 text-left text-[11px] ${b.status==="cancelled"?"opacity-50 line-through":""}`}><strong className="block">{localTime(b.starts_at)}–{localTime(b.ends_at)}</strong><span className="block font-medium">{b.location}</span><span className="block">{b.purpose}</span><span className="block text-[var(--s3-muted)]">{b.resource_units.map(unitName).join(", ")}</span></button>)}</div>)}</div></section>}
  </>}
  <Dialog open={open} onOpenChange={setOpen}><DialogContent open={open} size="lg" className="lg:max-w-[680px]" title={selected?"Detail jadwal":"Tambah jadwal take"}><BookingForm key={(selected?.id??"new")+date} row={selected} items={items} people={people} me={me} date={date} nowMs={props.nowMs} theme={theme} operational={operational&&available} onClose={()=>setOpen(false)}/></DialogContent></Dialog>
 </AppShell>;
}
