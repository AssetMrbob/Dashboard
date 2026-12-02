import {getMe} from "@/lib/auth";
import {todoOperationalEnabled} from "@/lib/todo-operational";
import {todayWib,addDays} from "@/lib/date";
import type {TakeBooking,BookingPerson} from "@/lib/booking-v3";
import {BookingView} from "./preview";
import "@/components/spv3/theme.css";
export const metadata={title:"Jadwal Take & Booking",robots:{index:false,follow:false}};
export default async function BookingPage({searchParams}:{searchParams:Promise<{m?:string;tema?:string;b?:string;mode?:string}>}){
 const {supabase,profile,team}=await getMe();
 const sp=await searchParams;const today=todayWib();
 const month=/^\d{4}-(0[1-9]|1[0-2])$/.test(sp.m??"")?sp.m!:today.slice(0,7);
 const first=month+"-01";
 const next=new Date(first+"T00:00:00Z");next.setUTCMonth(next.getUTCMonth()+1);
 const end=next.toISOString().slice(0,10);
 const [bookings,people]=await Promise.all([
  supabase.from("take_bookings").select("*").gte("starts_at",addDays(first,-6)+"T00:00:00+07:00").lt("starts_at",addDays(end,6)+"T00:00:00+07:00").order("starts_at").returns<TakeBooking[]>(),
  supabase.rpc("booking_people").returns<BookingPerson[]>()
 ]);
 return <BookingView me={{id:profile.id,role:profile.role,team_id:profile.team_id}} teamSlug={team?.slug} month={month} today={today} theme={sp.tema==="gelap"?"dark":"light"} initialBookingId={sp.b??null} items={bookings.data??[]} people={people.data??[]} available={!bookings.error&&!people.error} operational={todoOperationalEnabled(process.env.NODE_ENV,sp.mode)}/>;
}
