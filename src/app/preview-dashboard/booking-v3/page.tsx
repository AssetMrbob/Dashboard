import {getMe} from "@/lib/auth";
import {notFound} from "next/navigation";
import {DEMO_PEOPLE,DEMO_ME} from "@/lib/booking-demo-v3";
import {todoOperationalEnabled} from "@/lib/todo-operational";
import {bookingLocalWriteAllowed} from "@/lib/booking-local-safety";
import {todayWib,addDays,nowWib} from "@/lib/date";
import type {TakeBooking,BookingPerson} from "@/lib/booking-v3";
import {BookingView} from "./preview";
import "@/components/spv3/theme.css";
export const metadata={title:"Jadwal Take & Booking",robots:{index:false,follow:false}};
export default async function BookingPage({searchParams}:{searchParams:Promise<{m?:string;tema?:string;b?:string;mode?:string;w?:string}>}){
 const sp=await searchParams;const today=todayWib();
 const initialWeek=typeof sp.w==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(sp.w)&&Number.isFinite(Date.parse(sp.w+"T00:00:00Z"))?sp.w:undefined;
 const nowMs=Date.parse(today+"T00:00:00+07:00")+nowWib().minutes*60000;
 const month=/^\d{4}-(0[1-9]|1[0-2])$/.test(sp.m??"")?sp.m!:today.slice(0,7);
 // Demo is explicitly local-only and never reaches getMe or Supabase.
 if(sp.mode==="demo"){
  if(process.env.NODE_ENV!=="development")notFound();
  return <BookingView key={"demo:"+month+":"+(initialWeek??"")} demo me={DEMO_ME} month={month} today={today} nowMs={nowMs} initialWeek={initialWeek} theme={sp.tema==="gelap"?"dark":"light"} initialBookingId={null} items={[]} people={DEMO_PEOPLE} available operational/>;
 }
 const {supabase,profile,team}=await getMe();
 const first=month+"-01";
 const next=new Date(first+"T00:00:00Z");next.setUTCMonth(next.getUTCMonth()+1);
 const end=next.toISOString().slice(0,10);
 const [bookings,people,deletions]=await Promise.all([
  supabase.from("take_bookings").select("*").gte("starts_at",addDays(first,-6)+"T00:00:00+07:00").lt("starts_at",addDays(end,14)+"T00:00:00+07:00").order("starts_at").returns<TakeBooking[]>(),
  supabase.rpc("booking_people"),
  supabase.from("take_booking_deletions").select("id,booking_id,deleted_name,deleted_at").is("restored_at",null).order("deleted_at",{ascending:false}).limit(30).returns<{id:string;booking_id:string;deleted_name:string;deleted_at:string}[]>()
 ]);
 // Booking yang dihapus lewat halaman publik (status cancelled) untuk panel pemulihan.
 const deletedIds=(deletions.data??[]).map(d=>d.booking_id);
 const deletedRows=deletedIds.length?(await supabase.from("take_bookings").select("*").in("id",deletedIds).eq("status","cancelled").returns<TakeBooking[]>()).data??[]:[];
 const deleted=(deletions.data??[]).flatMap(d=>{const b=deletedRows.find(x=>x.id===d.booking_id);return b?[{...d,booking:b}]:[];});
 return <BookingView key={month+":"+sp.b+":"+(initialWeek??"")} me={{id:profile.id,role:profile.role,team_id:profile.team_id}} teamSlug={team?.slug} month={month} today={today} nowMs={nowMs} initialWeek={initialWeek} theme={sp.tema==="gelap"?"dark":"light"} initialBookingId={sp.b??null} items={bookings.data??[]} people={Array.isArray(people.data)?people.data as BookingPerson[]:[]} available={!bookings.error&&!people.error&&Array.isArray(people.data)} deleted={deleted} operational={bookingLocalWriteAllowed(process.env.NODE_ENV,process.env.NEXT_PUBLIC_SUPABASE_URL)&&todoOperationalEnabled(process.env.NODE_ENV,sp.mode)}/>;
}
