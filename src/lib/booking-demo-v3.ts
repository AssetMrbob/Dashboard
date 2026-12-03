import {z} from "zod";
import {BOOKING_UNITS,findBookingConflicts,type TakeBooking,type BookingStatus} from "@/lib/booking-v3";
export const DEMO_KEY="mrbob:booking-demo:v1";
export const DEMO_ME={id:"demo-spv",role:"super_admin" as const,team_id:null};
export const DEMO_PEOPLE=[{id:DEMO_ME.id,nickname:"SPV (demo)"},...Array.from({length:8},(_,i)=>({id:"demo-"+(i+1),nickname:"Anggota "+(i+1)}))];
const unit=z.string().refine(x=>BOOKING_UNITS.some(u=>u.id===x));
const person=z.string().refine(x=>DEMO_PEOPLE.some(p=>p.id===x));
const instant=z.string().datetime({offset:true});
const status=z.enum(["booked","done","cancelled"]);
const stored=z.object({id:z.string().uuid(),created_by:z.literal(DEMO_ME.id),team_id:z.null(),location:z.string().trim().min(1).max(120),purpose:z.string().trim().min(1).max(160),starts_at:instant,ends_at:instant,resource_units:z.array(unit).max(7),person_ids:z.array(person).min(1),status,updated_at:instant}).refine(x=>Date.parse(x.ends_at)>Date.parse(x.starts_at));
const draft=z.object({id:z.string().uuid().nullable(),expected:z.string().nullable(),location:z.string().trim().min(1).max(120),purpose:z.string().trim().min(1).max(160),start:instant,end:instant,units:z.array(unit).max(7),people:z.array(person).min(1),status}).refine(x=>Date.parse(x.end)>Date.parse(x.start)&&new Set(x.units).size===x.units.length&&new Set(x.people).size===x.people.length);
export type BookingDraft={id:string|null;expected:string|null;location:string;purpose:string;start:string;end:string;units:string[];people:string[];status:BookingStatus};
export function decodeDemoBookings(raw:string|null):TakeBooking[]{return raw===null?[]:z.array(stored).parse(JSON.parse(raw));}
export function applyDemoBooking(rows:TakeBooking[],raw:BookingDraft,newId:string,now:string):{ok:true;rows:TakeBooking[]}|{ok:false;message:string}{
 const check=draft.safeParse(raw);if(!check.success)return {ok:false,message:"Data jadwal tidak valid."};
 const d=check.data;const old=rows.find(x=>x.id===d.id);
 if(d.id&&(!old||old.updated_at!==d.expected||old.status!=="booked"))return {ok:false,message:"Jadwal berubah. Tutup detail dan muat ulang."};
 if(!old&&d.status!=="booked")return {ok:false,message:"Status awal tidak valid."};
 if(d.status==="booked"&&findBookingConflicts(rows,d.start,d.end,d.units,d.people,d.id??undefined).length)return {ok:false,message:"Alat atau anggota sudah digunakan pada jam tersebut."};
 const next:TakeBooking={id:old?.id??newId,created_by:DEMO_ME.id,team_id:null,location:d.location,purpose:d.purpose,starts_at:d.start,ends_at:d.end,resource_units:d.units,person_ids:d.people,status:d.status,updated_at:now};
 return {ok:true,rows:[...rows.filter(x=>x.id!==next.id),next].sort((a,b)=>Date.parse(a.starts_at)-Date.parse(b.starts_at))};
}
