"use client";
import {useState,useRef,useEffect} from "react";
import {useRouter} from "next/navigation";
import Link from "next/link";
import {CalendarDays,List,Plus,ChevronLeft,ChevronRight,Check,X,Pencil,Search,Lock} from "lucide-react";
import {AppShell} from "@/components/spv3/app-shell";
import {PageHeader} from "@/components/spv3/page-header";
import {Button} from "@/components/ui/button";
import {Popover,PopoverContent,PopoverTrigger} from "@/components/ui/popover";
import {BOOKING_UNITS,bookingInstant,canManageBooking,findBookingConflicts,localDate,localTime,unitName,type TakeBooking,type BookingPerson,type BookingStatus} from "@/lib/booking-v3";
import {addDays,formatLongDate} from "@/lib/date";
import type {Role} from "@/lib/types";
import {saveBooking} from "./actions";
import {DEMO_KEY,decodeDemoBookings,applyDemoBooking,type BookingDraft} from "@/lib/booking-demo-v3";
type Props={me:{id:string;role:Role;team_id:string|null};teamSlug?:string;month:string;today:string;nowMs:number;theme:"light"|"dark";initialBookingId:string|null;initialWeek?:string;items:TakeBooking[];people:BookingPerson[];available:boolean;operational:boolean;demo?:boolean};
type Field="date"|"location"|"time"|"purpose"|"Camera"|"Mic"|"Phone"|"Person"|"status";
type Edit={row:TakeBooking|null;date:string;field:Field};
const statusLabel={booked:"Terjadwal",done:"Selesai",cancelled:"Dibatalkan"};
const categories=["Camera","Mic","Phone"] as const;
const cols=[{label:"Tanggal",width:144},{label:"Lokasi",width:142},{label:"Jam (WIB)",width:140},{label:"Kebutuhan",width:168},{label:"Camera",width:106},{label:"Mic",width:134},{label:"Phone",width:108},{label:"Person",width:148},{label:"Status",width:94},{label:"",width:68}];
function shiftMonth(month:string,delta:number){const d=new Date(month+"-01T00:00:00Z");d.setUTCMonth(d.getUTCMonth()+delta);return d.toISOString().slice(0,7);}
function personName(id:string,people:BookingPerson[]){return people.find(p=>p.id===id)?.nickname??"Anggota nonaktif";}
function unitsByCategory(ids:string[],category:string){return ids.filter(id=>BOOKING_UNITS.some(u=>u.id===id&&u.category===category));}
const chipTone={Camera:"bg-[var(--s3-soft)] text-[var(--s3-action-text)]",Mic:"bg-[var(--s3-warn-soft)] text-[var(--s3-warn)]",Phone:"bg-[var(--s3-nested)] text-[var(--s3-text)]",Person:"bg-[var(--s3-nested)] text-[var(--s3-text)]"};
function Chip({label,tone,blocked=false}:{label:string;tone:keyof typeof chipTone;blocked?:boolean}){return <span className={`inline-flex max-w-full rounded-[5px] px-1.5 py-[3px] text-[12px] font-medium leading-tight ${blocked?"bg-[var(--s3-nested)] text-[var(--s3-muted)] line-through opacity-70":chipTone[tone]}`}>{label}</span>;}
function Status({value}:{value:BookingStatus}){return <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-1 text-[11px] font-medium ${value==="booked"?"bg-[var(--s3-soft)] text-[var(--s3-action-text)]":value==="done"?"bg-[var(--s3-nested)] text-[var(--s3-ok)]":"bg-[var(--s3-nested)] text-[var(--s3-muted)]"}`}><span className="size-1.5 rounded-full bg-current"/>{statusLabel[value]}</span>;}
const inputClass="min-w-0 w-full rounded-[4px] border-0 bg-[var(--s3-card)] px-1.5 py-1 text-[13px] text-[var(--s3-text)] outline-none ring-1 ring-[var(--s3-brand)] focus:ring-2";
const cellClass="border-r border-[var(--s3-border)] px-1 py-1 align-middle last:border-r-0";
const readCell="flex min-h-[30px] w-full items-center rounded-[4px] px-1.5 py-1 text-left text-[13px] leading-5 break-words";
type Conflict=ReturnType<typeof findBookingConflicts>[number];
function ConflictLabel(c:Conflict){return `${localTime(c.booking.starts_at)}–${localTime(c.booking.ends_at)} · ${c.booking.location} · ${c.booking.purpose}`;}
function MultiCell({label,tone,options,selected,onChange,conflicts,kind,disabled,validTime,open,onOpenChange}:{label:string;tone:keyof typeof chipTone;options:{id:string;label:string}[];selected:string[];onChange:(ids:string[])=>void;conflicts:Conflict[];kind:"device"|"person";disabled:boolean;validTime:boolean;open:boolean;onOpenChange:(open:boolean)=>void}){
 const [query,setQuery]=useState("");
 const blocked=(id:string)=>conflicts.filter(c=>c.kind===kind&&c.id===id);
 const filtered=options.filter(o=>o.label.toLowerCase().includes(query.toLowerCase().trim()));
 return <Popover open={open} onOpenChange={v=>{onOpenChange(v);if(!v)setQuery("");}}>
  <PopoverTrigger asChild><button type="button" disabled={disabled} aria-label={label} className={readCell+` s3-focus hover:bg-[var(--s3-nested)] ${open?"ring-1 ring-[var(--s3-brand)]":""}`}><span className="flex min-w-0 flex-wrap gap-1">{selected.length?selected.map(id=><Chip key={id} label={options.find(o=>o.id===id)?.label??"Anggota nonaktif"} tone={tone} blocked={!!blocked(id).length}/>):<span className="text-[var(--s3-muted)] opacity-60">—</span>}</span></button></PopoverTrigger>
  <PopoverContent align="start" className="w-[248px] max-w-[90vw] rounded-xl p-1.5 shadow-lg">
   <div className="flex items-center gap-2 border-b border-[var(--s3-border)] px-2 py-1.5"><Search className="size-3.5 text-[var(--s3-muted)]"/><input aria-label={"Cari "+label} placeholder={"Cari "+label.toLowerCase()+"…"} value={query} onChange={e=>setQuery(e.target.value)} className="min-w-0 flex-1 bg-transparent py-1 text-[13px] outline-none"/></div>
   <p className="px-2 pb-1 pt-2 text-[11px] text-[var(--s3-muted)]">{validTime?"Pilih satu atau lebih":"Isi jam mulai dan selesai dulu"}</p>
   <div className="max-h-[300px] overflow-y-auto">{filtered.map(o=>{const checked=selected.includes(o.id),busy=blocked(o.id),locked=(!validTime||busy.length>0)&&!checked;return <button type="button" key={o.id} aria-pressed={checked} disabled={disabled||locked} title={busy.map(ConflictLabel).join("\n")||undefined} onClick={()=>onChange(checked?selected.filter(x=>x!==o.id):[...selected,o.id])} className={`s3-focus flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left ${locked?"cursor-not-allowed opacity-45":"hover:bg-[var(--s3-nested)]"}`}>
     <span className="min-w-0 flex-1"><Chip label={o.label} tone={tone} blocked={locked||!!busy.length}/>{busy.length>0&&<span className="mt-0.5 block text-[10px] leading-4 text-[var(--s3-muted)]">{ConflictLabel(busy[0])}</span>}</span>{checked?<Check className="size-3.5 shrink-0 text-[var(--s3-action-text)]"/>:busy.length>0?<Lock className="size-3 shrink-0 text-[var(--s3-muted)]"/>:null}
   </button>;})}{!filtered.length&&<p className="px-2 py-3 text-xs text-[var(--s3-muted)]">Tidak ada pilihan.</p>}</div>
  </PopoverContent>
 </Popover>;
}
function InlineRow({edit,items,people,me,nowMs,demo,onSave,onClose,onSaved}:{edit:Edit;items:TakeBooking[];people:BookingPerson[];me:Props["me"];nowMs:number;demo:boolean;onSave:(draft:BookingDraft)=>Promise<{ok:boolean;message:string}>;onClose:()=>void;onSaved:(day:string)=>void}){
 const row=edit.row;
 const rowRef=useRef<HTMLTableRowElement>(null);
 useEffect(()=>{rowRef.current?.scrollIntoView({block:"nearest",behavior:"auto"});},[]);
 const [field,setField]=useState<Field|null>(edit.field);
 const [day,setDay]=useState(row?localDate(row.starts_at):edit.date);
 const [start,setStart]=useState(row?localTime(row.starts_at):"09:00"),[end,setEnd]=useState(row?localTime(row.ends_at):"10:00");
 const [location,setLocation]=useState(row?.location??""),[purpose,setPurpose]=useState(row?.purpose??"");
 const [units,setUnits]=useState<string[]>(row?.resource_units??[]),[participants,setParticipants]=useState<string[]>(row?.person_ids??[]);
 const [pending,setPending]=useState(false),[notice,setNotice]=useState("");const busy=useRef(false);
 const begin=bookingInstant(day,start),finish=bookingInstant(day,end);
 const validTime=!!day&&!!start&&!!end&&Number.isFinite(Date.parse(begin))&&Date.parse(finish)>Date.parse(begin);
 // Compare every option, not just selected ones, so busy choices are disabled before selection.
 const allConflicts=validTime?findBookingConflicts(items,begin,finish,BOOKING_UNITS.map(u=>u.id),people.map(p=>p.id),row?.id):[];
 const selectedConflicts=allConflicts.filter(c=>c.kind==="device"?units.includes(c.id):participants.includes(c.id));
 const canEdit=!row||((demo||Date.parse(row.starts_at)>nowMs)&&canManageBooking(row,me)&&row.status==="booked");
 const valid=validTime&&location.trim().length>0&&purpose.trim().length>0&&participants.length>0&&(demo||Date.parse(begin)>nowMs);
 async function submit(status:BookingStatus){
  if(busy.current)return;
  if(status==="booked"&&(!canEdit||!valid||selectedConflicts.length))return;
  if(status!=="booked"&&(!row||!canManageBooking(row,me)||row.status!=="booked"))return;
  busy.current=true;setPending(true);setNotice("");
  try{
   const draft:BookingDraft=status==="booked"?{id:row?.id??null,expected:row?.updated_at??null,location,purpose,start:new Date(begin).toISOString(),end:new Date(finish).toISOString(),units,people:participants,status}:{id:row!.id,expected:row!.updated_at,location:row!.location,purpose:row!.purpose,start:row!.starts_at,end:row!.ends_at,units:row!.resource_units,people:row!.person_ids,status};
   const result=await onSave(draft);if(!result.ok){setNotice(result.message);return;}onSaved(status==="booked"?day:localDate(row!.starts_at));
  }catch{setNotice("Status belum dapat dikonfirmasi. Muat ulang sebelum mencoba lagi.");}
  finally{busy.current=false;setPending(false);}
 }
 const disabled=pending||!canEdit;
 const active=(key:Field)=>field===key;
 const nextField=(key:Field)=>{const order:Field[]=["date","location","time","purpose","Camera","Mic","Phone","Person"];setField(order[order.indexOf(key)+1]??null);};
 const display=(key:Field,content:React.ReactNode)=> <button type="button" disabled={disabled} onClick={()=>setField(key)} className={readCell+" s3-focus hover:bg-[var(--s3-nested)]"}>{content}</button>;
 const empty=(label:string)=><span className="text-[var(--s3-muted)] opacity-65">{label}</span>;
 const textKeys=(key:Field)=>(e:React.KeyboardEvent<HTMLInputElement>)=>{if(e.key==="Enter"){e.preventDefault();nextField(key);}if(e.key==="Escape"){e.stopPropagation();setField(null);}};
 const invalid=validTime?(!demo&&Date.parse(begin)<=nowMs?"Waktu mulai harus di masa depan.":""):"Jam selesai harus lebih besar dari jam mulai.";
 return <>
  <tr ref={rowRef} className="border-b border-[var(--s3-border)]">
   <td className={cellClass}>{active("date")?<input aria-label="Tanggal" type="date" className={inputClass} value={day} disabled={disabled} onChange={e=>setDay(e.target.value)} autoFocus onBlur={()=>setField(v=>v==="date"?null:v)} onKeyDown={textKeys("date")}/>:display("date",day?formatLongDate(day):empty("Tanggal"))}</td>
   <td className={cellClass}>{active("location")?<input aria-label="Lokasi" placeholder="Lokasi" className={inputClass} maxLength={120} value={location} disabled={disabled} onChange={e=>setLocation(e.target.value)} autoFocus onBlur={()=>setField(v=>v==="location"?null:v)} onKeyDown={textKeys("location")}/>:display("location",location||empty("Lokasi"))}</td>
   <td className={cellClass}><Popover open={active("time")} onOpenChange={v=>setField(f=>v?"time":f==="time"?null:f)}><PopoverTrigger asChild><button type="button" aria-label="Jam (WIB)" disabled={disabled} className={readCell+` s3-focus hover:bg-[var(--s3-nested)] ${active("time")?"ring-1 ring-[var(--s3-brand)]":""}`}><span className="whitespace-nowrap tabular-nums">{start&&end?start+"–"+end:"—"}</span></button></PopoverTrigger><PopoverContent align="start" className="w-[244px] rounded-xl p-3"><div className="grid grid-cols-2 gap-2"><label className="text-[11px] text-[var(--s3-muted)]">Mulai WIB<input aria-label="Jam mulai WIB" type="time" className={inputClass+" mt-1"} value={start} disabled={disabled} onChange={e=>setStart(e.target.value)}/></label><label className="text-[11px] text-[var(--s3-muted)]">Selesai WIB<input aria-label="Jam selesai WIB" type="time" className={inputClass+" mt-1"} value={end} disabled={disabled} onChange={e=>setEnd(e.target.value)}/></label></div>{!validTime&&<p className="mt-2 text-[11px] text-[var(--s3-bad)]">Jam selesai harus lebih besar.</p>}<button type="button" onClick={()=>setField(null)} className="s3-focus mt-3 w-full rounded-md bg-[var(--s3-nested)] py-1.5 text-xs">Selesai</button></PopoverContent></Popover></td>
   <td className={cellClass}>{active("purpose")?<input aria-label="Kebutuhan" placeholder="Kebutuhan" className={inputClass} maxLength={160} value={purpose} disabled={disabled} onChange={e=>setPurpose(e.target.value)} autoFocus onBlur={()=>setField(v=>v==="purpose"?null:v)} onKeyDown={textKeys("purpose")}/>:display("purpose",purpose||empty("Kebutuhan"))}</td>
   {categories.map(category=><td key={category} className={cellClass}><MultiCell label={category} tone={category} options={BOOKING_UNITS.filter(u=>u.category===category)} selected={unitsByCategory(units,category)} onChange={ids=>setUnits([...units.filter(id=>!unitsByCategory([id],category).length),...ids])} conflicts={allConflicts} kind="device" disabled={disabled} validTime={validTime} open={active(category)} onOpenChange={v=>setField(f=>v?category:f===category?null:f)}/></td>)}
   <td className={cellClass}><MultiCell label="Person" tone="Person" options={people.map(p=>({id:p.id,label:p.nickname}))} selected={participants} onChange={setParticipants} conflicts={allConflicts} kind="person" disabled={disabled} validTime={validTime} open={active("Person")} onOpenChange={v=>setField(f=>v?"Person":f==="Person"?null:f)}/></td>
   <td className={cellClass}><Status value={row?.status??"booked"}/></td>
   <td className={cellClass}><div className="flex gap-1"><button type="button" aria-label="Simpan jadwal" title={!valid?"Lengkapi lokasi, kebutuhan, jam, dan person":selectedConflicts.length?"Selesaikan bentrok jadwal":"Simpan jadwal"} disabled={disabled||!valid||!!selectedConflicts.length} className="s3-focus grid size-7 place-items-center rounded-md text-[var(--s3-action-text)] hover:bg-[var(--s3-soft)] disabled:cursor-not-allowed disabled:opacity-30" onClick={()=>void submit("booked")}><Check className="size-4"/></button><button type="button" aria-label="Batal edit" title="Batal edit" disabled={pending} className="s3-focus grid size-7 place-items-center rounded-md text-[var(--s3-muted)] hover:bg-[var(--s3-nested)]" onClick={onClose}><X className="size-4"/></button></div></td>
  </tr>
  {(notice||selectedConflicts.length>0||invalid||row)&&<tr className="border-b border-[var(--s3-border)]"><td colSpan={cols.length} className="px-3 py-1.5"><div className="flex flex-wrap items-center justify-between gap-2 text-[11px]"><div className="min-w-0 flex-1">{notice?<p role="alert" className="text-[var(--s3-bad)]">{notice}</p>:selectedConflicts.length?<div role="alert" className="text-[var(--s3-bad)]"><strong>Pilihan bertabrakan — ubah jam atau lepaskan pilihan:</strong>{selectedConflicts.map(c=><p key={c.kind+c.id+c.booking.id}>{c.kind==="device"?unitName(c.id):personName(c.id,people)} · {ConflictLabel(c)}</p>)}</div>:<p className="text-[var(--s3-muted)]">{invalid||(!canEdit?"Jadwal sudah dimulai. Gunakan Selesai atau Batalkan.":!valid?"Lengkapi lokasi, kebutuhan dan person untuk menyimpan.":"")}</p>}</div>{row&&<div className="flex gap-2"><Button size="sm" variant="secondary" disabled={pending||(!demo&&Date.parse(row.starts_at)>nowMs)} onClick={()=>{if(window.confirm("Tandai jadwal asli selesai?"))void submit("done");}}>Selesai</Button><Button size="sm" variant="ghost" disabled={pending} onClick={()=>{if(window.confirm("Batalkan jadwal dan lepaskan alat?"))void submit("cancelled");}}>Batalkan jadwal</Button></div>}</div></td></tr>}
 </>;
}
export function BookingView(props:Props){
 const {me,teamSlug,month,today,theme,people}=props;const demo=props.demo===true;
 const [demoRows,setDemoRows]=useState<TakeBooking[]>([]),[demoReady,setDemoReady]=useState(false),[demoError,setDemoError]=useState("");
 useEffect(()=>{if(!demo)return;const load=()=>{try{setDemoRows(decodeDemoBookings(window.localStorage.getItem(DEMO_KEY)));setDemoError("");setDemoReady(true);}catch{setDemoReady(false);setDemoError("Data demo tidak dapat dibaca. Reset demo untuk mulai ulang.");}};load();const sync=(event:StorageEvent)=>{if(event.key===DEMO_KEY||event.key===null)load();};window.addEventListener("storage",sync);return()=>window.removeEventListener("storage",sync);},[demo]);
 const items=demo?demoRows:props.items,available=demo?demoReady:props.available,operational=demo?demoReady:props.operational;
 const router=useRouter();
 useEffect(()=>{if(demo)return;const refresh=()=>{if(document.visibilityState==="visible")router.refresh();};const timer=window.setInterval(refresh,30000);window.addEventListener("focus",refresh);document.addEventListener("visibilitychange",refresh);return()=>{window.clearInterval(timer);window.removeEventListener("focus",refresh);document.removeEventListener("visibilitychange",refresh);};},[demo,router]);
 const [filter,setFilter]=useState<"today"|"month">(month===today.slice(0,7)?"today":"month");
 const [edit,setEdit]=useState<Edit|null>(()=>{const row=props.items.find(b=>b.id===props.initialBookingId);return row&&props.operational&&row.status==="booked"&&canManageBooking(row,me)?{row,date:localDate(row.starts_at),field:"location"}:null;});
 const base=month+"-01",next=shiftMonth(month,1)+"-01";
 const monday=(day:string)=>addDays(day,-((new Date(day+"T00:00:00Z").getUTCDay()+6)%7));
 const [week,setWeek]=useState(()=>monday(props.initialWeek??(month===today.slice(0,7)?today:base)));
 const days=Array.from({length:7},(_,i)=>addDays(week,i));
 const list=items.filter(b=>filter==="today"?localDate(b.starts_at)===today:localDate(b.starts_at)>=base&&localDate(b.starts_at)<next).sort((a,b)=>Date.parse(a.starts_at)-Date.parse(b.starts_at));
 const editable=(b:TakeBooking)=>operational&&b.status==="booked"&&canManageBooking(b,me);
 const pageHref=(m:string)=>"/preview-dashboard/booking-v3?m="+m+(demo?"&mode=demo":props.operational?"&mode=operasional":"")+(theme==="dark"?"&tema=gelap":"");
 function beginEdit(row:TakeBooking|null,date:string,field:Field){if(!operational||!available||row&&!editable(row))return;if(edit&&!window.confirm("Tutup edit saat ini tanpa menyimpan?"))return;setEdit({row,date,field});if(date!==today)setFilter("month");}
 async function onSave(draft:BookingDraft){
  if(!demo)return saveBooking(draft);
  try{const current=decodeDemoBookings(window.localStorage.getItem(DEMO_KEY));const result=applyDemoBooking(current,draft,crypto.randomUUID(),new Date().toISOString());if(!result.ok){setDemoRows(current);return {ok:false,message:result.message};}window.localStorage.setItem(DEMO_KEY,JSON.stringify(result.rows));setDemoRows(result.rows);return {ok:true,message:"Jadwal demo tersimpan di browser."};}catch{return {ok:false,message:"Penyimpanan demo gagal. Periksa akses penyimpanan browser."};}
 }
 function saved(day:string){setEdit(null);setWeek(monday(day));if(day!==today)setFilter("month");if(day.slice(0,7)!==month)router.push(pageHref(day.slice(0,7))+"&w="+monday(day));else if(!demo)router.refresh();}
 function resetDemo(){if(!demo||!window.confirm("Hapus seluruh jadwal DEMO pada browser ini?"))return;try{window.localStorage.removeItem(DEMO_KEY);setDemoRows([]);setDemoReady(true);setDemoError("");setEdit(null);}catch{setDemoError("Reset demo gagal.");}}
 function moveWeek(day:string){const target=monday(day);if(!demo&&(target<addDays(base,-6)||addDays(target,6)>=addDays(next,14))){if(edit&&!window.confirm("Tutup edit tanpa menyimpan?"))return;router.push(pageHref(day.slice(0,7))+"&w="+target);return;}setWeek(target);}
 const shortDate=(day:string)=>new Intl.DateTimeFormat("id-ID",{day:"numeric",month:"short",timeZone:"UTC"}).format(new Date(day+"T00:00:00Z"));
 const dayItems=(d:string)=>items.filter(b=>localDate(b.starts_at)===d);
 const inline=edit?<InlineRow key={(edit.row?.id??"new")+edit.date+edit.field} edit={edit} items={items} people={people} me={me} nowMs={props.nowMs} demo={demo} onSave={onSave} onClose={()=>setEdit(null)} onSaved={saved}/>:null;
 function cell(b:TakeBooking,field:Field,content:React.ReactNode){return editable(b)?<button type="button" className={readCell+" s3-focus rounded-md hover:bg-[var(--s3-nested)]"} onClick={()=>beginEdit(b,localDate(b.starts_at),field)}>{content}</button>:<div className={readCell}>{content}</div>;}
 return <AppShell role={me.role} teamSlug={teamSlug} activeHref="/booking" initialTheme={theme} dataFixture={demo}>
  <PageHeader title="Jadwal Take & Booking" date="Jadwal bersama tim Sosmed dan Marketing · WIB" action={demo?<Button size="sm" variant="ghost" onClick={resetDemo} title="Reset data demo lokal, bukan data tim">Reset demo</Button>:undefined}/>
  {!available?<div role="alert" className="s3-surface p-5 text-sm">{demo?(demoError||"Memuat jadwal demo…"):"Database booking belum tersedia. Pembuatan jadwal terkunci."}</div>:<> <section className="s3-surface min-w-0 overflow-hidden">
   <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-3 pb-2"><div className="flex items-center gap-2"><List className="size-4 text-[var(--s3-muted)]"/><h2 className="text-[16px] font-semibold">Jadwal take</h2><span className="ml-2 rounded-md bg-[var(--s3-nested)] px-1.5 py-0.5 text-[11px] text-[var(--s3-muted)]">{list.length}</span></div><div className="flex items-center gap-1 text-xs"><Button asChild variant="ghost" size="sm"><Link href={pageHref(shiftMonth(month,-1))} onClick={e=>{if(edit&&!window.confirm("Tutup edit tanpa menyimpan?"))e.preventDefault();}} aria-label="Bulan sebelumnya"><ChevronLeft className="size-4"/></Link></Button><span className="font-medium">{new Intl.DateTimeFormat("id-ID",{month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(base+"T00:00:00Z"))}</span><Button asChild variant="ghost" size="sm"><Link href={pageHref(shiftMonth(month,1))} onClick={e=>{if(edit&&!window.confirm("Tutup edit tanpa menyimpan?"))e.preventDefault();}} aria-label="Bulan berikutnya"><ChevronRight className="size-4"/></Link></Button></div></div>
   <div className="flex items-center gap-1 border-b border-[var(--s3-border)] px-4 pb-2">{(["today","month"] as const).map(v=><button type="button" key={v} className={`s3-focus flex items-center gap-1.5 rounded-md px-2 py-1.5 text-[12px] font-medium ${filter===v?"bg-[var(--s3-nested)] text-[var(--s3-text)]":"text-[var(--s3-muted)] hover:bg-[var(--s3-nested)]"}`} onClick={()=>{if(edit&&!window.confirm("Tutup edit tanpa menyimpan?"))return;setEdit(null);setFilter(v);}}><List className="size-3.5"/>{v==="today"?"Today":"Table"}</button>)}</div>
   <div className="overflow-x-auto"><table className="w-full min-w-[1140px] table-fixed border-collapse text-left text-[13px]"><colgroup>{cols.map(c=><col key={c.label||"actions"} style={{width:c.width}}/>)}</colgroup><thead className="text-[var(--s3-muted)]"><tr>{cols.map(c=><th key={c.label||"actions"} className="border-b border-r border-[var(--s3-border)] px-2.5 py-2 text-[12px] font-normal last:border-r-0">{c.label}</th>)}</tr></thead><tbody>
   {list.map(b=>edit?.row?.id===b.id?inline:<tr key={b.id} className={`group border-b border-[var(--s3-border)] ${b.status==="cancelled"?"opacity-55":""}`}><td className={cellClass}>{cell(b,"date",formatLongDate(localDate(b.starts_at)))}</td><td className={cellClass}>{cell(b,"location",<strong className="font-semibold">{b.location}</strong>)}</td><td className={cellClass}>{cell(b,"time",<span className="whitespace-nowrap tabular-nums">{localTime(b.starts_at)}–{localTime(b.ends_at)}</span>)}</td><td className={cellClass}>{cell(b,"purpose",b.purpose)}</td>{categories.map(c=><td key={c} className={cellClass}>{cell(b,c,<span className="flex flex-wrap gap-1">{unitsByCategory(b.resource_units,c).length?unitsByCategory(b.resource_units,c).map(id=><Chip key={id} label={unitName(id)} tone={c}/>):<span className="text-[var(--s3-muted)]">—</span>}</span>)}</td>)}<td className={cellClass}>{cell(b,"Person",<span className="flex flex-wrap gap-1">{b.person_ids.map(id=><Chip key={id} label={personName(id,people)} tone="Person"/>)}</span>)}</td><td className={cellClass}>{cell(b,"status",<Status value={b.status}/>)}</td><td className={cellClass}>{editable(b)&&<button aria-label={"Edit "+b.purpose} className="s3-focus grid size-7 place-items-center rounded-md text-[var(--s3-muted)] opacity-60 hover:bg-[var(--s3-nested)] hover:opacity-100" onClick={()=>beginEdit(b,localDate(b.starts_at),"location")}><Pencil className="size-3.5"/></button>}</td></tr>)}
   {edit&&(!edit.row||!list.some(b=>b.id===edit.row?.id))&&inline}
   {operational&&<tr><td colSpan={cols.length}><button type="button" className="s3-focus flex w-full items-center gap-2 px-3 py-2.5 text-left text-[13px] font-normal text-[var(--s3-muted)] hover:bg-[var(--s3-nested)] hover:text-[var(--s3-text)]" onClick={()=>beginEdit(null,month===today.slice(0,7)?today:base,"location")}><Plus className="size-4"/>Tambah jadwal</button></td></tr>}
   {!list.length&&!edit&&!operational&&<tr><td colSpan={cols.length} className="p-5 text-center text-[var(--s3-muted)]">Belum ada jadwal.</td></tr>}
   </tbody></table></div>
  </section>
  <section className="s3-surface min-w-0 overflow-hidden">
   <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"><div className="flex items-center gap-2"><CalendarDays className="size-4 text-[var(--s3-muted)]"/><h2 className="text-[16px] font-semibold">Kalender mingguan</h2></div><div className="flex items-center gap-2 text-xs"><span className="font-medium text-[var(--s3-text)]">{shortDate(week)} – {shortDate(addDays(week,6))} {addDays(week,6).slice(0,4)}</span><button type="button" aria-label="Minggu sebelumnya" className="s3-focus grid size-7 place-items-center rounded-md hover:bg-[var(--s3-nested)]" onClick={()=>moveWeek(addDays(week,-7))}><ChevronLeft className="size-4"/></button><button type="button" className="s3-focus rounded-md px-2 py-1.5 font-medium hover:bg-[var(--s3-nested)]" onClick={()=>moveWeek(today)}>Today</button><button type="button" aria-label="Minggu berikutnya" className="s3-focus grid size-7 place-items-center rounded-md hover:bg-[var(--s3-nested)]" onClick={()=>moveWeek(addDays(week,7))}><ChevronRight className="size-4"/></button></div></div>
   <div className="overflow-x-auto"><div className="min-w-[900px]"><div className="grid grid-cols-7 border-y border-[var(--s3-border)] text-[12px] text-[var(--s3-muted)]">{["Sen","Sel","Rab","Kam","Jum","Sab","Min"].map((d,i)=><div key={d} className={`flex items-center justify-between border-r border-[var(--s3-border)] px-3 py-2 last:border-r-0 ${days[i]===today?"bg-[var(--s3-soft)] text-[var(--s3-action-text)]":""}`}><span>{d}</span><span className={`grid size-6 place-items-center rounded-full tabular-nums ${days[i]===today?"bg-[var(--s3-action)] font-bold text-[var(--s3-on-action)]":""}`}>{Number(days[i].slice(-2))}</span></div>)}</div>
   <div className="grid grid-cols-7">{days.map(day=><div key={day} className="group min-h-[188px] min-w-0 border-r border-[var(--s3-border)] p-1.5 last:border-r-0">{dayItems(day).slice().sort((a,b)=>Date.parse(a.starts_at)-Date.parse(b.starts_at)).map(b=><button key={b.id} disabled={!editable(b)} onClick={()=>beginEdit(b,day,"location")} className={`s3-focus mb-1.5 block w-full break-words rounded-lg border border-[var(--s3-border)] bg-[var(--s3-nested)] p-2.5 text-left hover:border-[var(--s3-brand-border)] ${b.status==="cancelled"?"opacity-45 line-through":""}`}><span className="block text-[12px] font-semibold leading-5">{b.location}</span><span className="block text-[11px] tabular-nums text-[var(--s3-muted)]">{localTime(b.starts_at)}–{localTime(b.ends_at)}</span><span className="mt-1 block text-[12px]">{b.purpose}</span><span className="mt-2 flex flex-wrap gap-1">{categories.flatMap(c=>unitsByCategory(b.resource_units,c).map(id=><Chip key={id} label={unitName(id)} tone={c}/>))}{b.person_ids.map(id=><Chip key={id} label={personName(id,people)} tone="Person"/>)}</span></button>)}{operational&&<button type="button" className="s3-focus flex w-full items-center gap-1.5 rounded-md px-2 py-1.5 text-left text-[11px] text-[var(--s3-muted)] opacity-60 hover:bg-[var(--s3-nested)] hover:opacity-100" aria-label={"Tambah jadwal "+day} onClick={()=>beginEdit(null,day,"location")}><Plus className="size-3.5"/>Tambah</button>}</div>)}</div></div></div>
  </section></>}
 </AppShell>;
}
