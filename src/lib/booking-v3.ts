import type { Role } from "@/lib/types";
export const BOOKING_UNITS=[
  {id:"sony",label:"Sony",category:"Camera"},
  {id:"canon",label:"Canon",category:"Camera"},
  {id:"saramonic-1",label:"Saramonic 1",category:"Mic"},
  {id:"saramonic-2",label:"Saramonic 2",category:"Mic"},
  {id:"hollyland",label:"Hollyland",category:"Mic"},
  {id:"iphone-15",label:"iPhone 15",category:"Phone"},
  {id:"iphone-13-pro",label:"iPhone 13 Pro",category:"Phone"},
  {id:"iphone-13-sosmed",label:"iPhone 13 Sosmed",category:"Phone"},
] as const;
export type BookingStatus="booked"|"done"|"cancelled";
export type TakeBooking={id:string;created_by:string|null;team_id:string|null;location:string;purpose:string;starts_at:string;ends_at:string;resource_units:string[];person_ids:string[];status:BookingStatus;updated_at:string};
export type BookingPerson={id:string;nickname:string};
export function overlap(aStart:string,aEnd:string,bStart:string,bEnd:string){
 return Date.parse(aStart)<Date.parse(bEnd)&&Date.parse(bStart)<Date.parse(aEnd);
}
export function findBookingConflicts(items:TakeBooking[],start:string,end:string,units:string[],people:string[],exclude?:string){
 return items.filter(b=>b.id!==exclude&&b.status!=="cancelled"&&overlap(start,end,b.starts_at,b.ends_at))
 .flatMap(b=>[...units.filter(x=>b.resource_units.includes(x)).map(id=>({id,kind:"device" as const,booking:b})),...people.filter(x=>b.person_ids.includes(x)).map(id=>({id,kind:"person" as const,booking:b}))]);
}
export function canManageBooking(row:TakeBooking,me:{id:string;role:Role;team_id:string|null}){
 return me.role==="super_admin"||row.created_by===me.id||(me.role==="leader"&&!!me.team_id&&row.team_id===me.team_id);
}
export const localDate=(iso:string)=>new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Jakarta"}).format(new Date(iso));
export const localTime=(iso:string)=>new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Jakarta",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(new Date(iso));
export const bookingInstant=(date:string,time:string)=>date+"T"+time+":00+07:00";
export const unitName=(id:string)=>BOOKING_UNITS.find(x=>x.id===id)?.label??id;

export type BookingPeriod="today"|"week"|"month";
export function bookingWeekStart(day:string){
 const d=new Date(day+"T00:00:00Z");
 d.setUTCDate(d.getUTCDate()-((d.getUTCDay()+6)%7));
 return d.toISOString().slice(0,10);
}
export function bookingRowsForPeriod(items:TakeBooking[],period:BookingPeriod,today:string,week:string,month:string){
 const end=new Date(week+"T00:00:00Z");
 end.setUTCDate(end.getUTCDate()+7);
 const weekEnd=end.toISOString().slice(0,10);
 return items.filter(b=>{
  const day=localDate(b.starts_at);
  return period==="today"?day===today:period==="week"?day>=week&&day<weekEnd:day.slice(0,7)===month;
 }).sort((a,b)=>Date.parse(a.starts_at)-Date.parse(b.starts_at));
}
