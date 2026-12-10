"use server";
import {getMe} from "@/lib/auth";
import {todoOperationalEnabled} from "@/lib/todo-operational";
import {revalidatePath} from "next/cache";
import {z} from "zod";
import {BOOKING_UNITS} from "@/lib/booking-v3";
import {bookingLocalWriteAllowed} from "@/lib/booking-local-safety";
const input=z.object({
 id:z.string().uuid().nullable(),expected:z.string().max(80).nullable(),
 location:z.string().trim().min(1).max(120),purpose:z.string().trim().min(1).max(160),
 start:z.string().datetime({offset:true}),end:z.string().datetime({offset:true}),
 units:z.array(z.string().refine(x=>BOOKING_UNITS.some(u=>u.id===x))).max(7),
 people:z.array(z.string().uuid()).max(30),
 status:z.enum(["booked","done","cancelled"])
}).refine(x=>(x.people.length>0||(x.id!==null&&x.status==="cancelled"))&&Date.parse(x.end)>Date.parse(x.start)&&new Set(x.units).size===x.units.length&&new Set(x.people).size===x.people.length);
export async function saveBooking(raw:unknown){
 if(!bookingLocalWriteAllowed(process.env.NODE_ENV,process.env.NEXT_PUBLIC_SUPABASE_URL))return {ok:false,message:"QA lokal hanya boleh menulis ke Supabase lokal."};
 if(!todoOperationalEnabled(process.env.NODE_ENV,"operasional"))return {ok:false,message:"Mode operasional tidak aktif."};
 const parsed=input.safeParse(raw);if(!parsed.success)return {ok:false,message:"Data jadwal tidak valid."};
 const {supabase}=await getMe(),v=parsed.data;
 const {error}=await supabase.rpc("save_take_booking",{p_id:v.id,p_expected:v.expected,p_location:v.location,p_purpose:v.purpose,p_start:v.start,p_end:v.end,p_units:v.units,p_people:v.people,p_status:v.status});
 if(error)return {ok:false,message:error.code==="23P01"?"Alat atau person sudah dibooking pada waktu yang bertabrakan. Muat ulang jadwal dan pilih waktu lain.":error.code==="40001"?"Jadwal telah berubah. Muat ulang.":error.code==="42501"?"Akses ditolak.":"Jadwal tidak tersimpan. Periksa tanggal, status, dan peserta."};
 revalidatePath("/preview-dashboard/booking-v3");return {ok:true,message:"Jadwal tersimpan."};
}

/** Pulihkan booking yang dihapus dari halaman publik (riwayat take_booking_deletions). */
export async function restoreBooking(id:unknown){
 if(!bookingLocalWriteAllowed(process.env.NODE_ENV,process.env.NEXT_PUBLIC_SUPABASE_URL))return {ok:false,message:"QA lokal hanya boleh menulis ke Supabase lokal."};
 if(!todoOperationalEnabled(process.env.NODE_ENV,"operasional"))return {ok:false,message:"Mode operasional tidak aktif."};
 const parsed=z.string().uuid().safeParse(id);if(!parsed.success)return {ok:false,message:"Data tidak valid."};
 const {supabase}=await getMe();
 const {error}=await supabase.rpc("restore_take_booking",{p_id:parsed.data});
 if(error)return {ok:false,message:error.code==="23P01"?"Alat atau person sudah dipakai booking lain di jam itu, jadi belum bisa dipulihkan.":error.code==="42501"?"Kamu tidak punya akses memulihkan booking ini.":"Booking belum bisa dipulihkan (mungkin jadwalnya sudah lewat)."};
 revalidatePath("/preview-dashboard/booking-v3");return {ok:true,message:"Booking dipulihkan."};
}
