"use server";
import { getMe } from "@/lib/auth";
import { workLinkKey } from "@/lib/work-link";
import { visibleMembers } from "@/lib/members";
import { usesLinkedKpi } from "@/lib/linked-kpi-rules";
import type { Period } from "@/lib/types";
import { revalidatePath } from "next/cache";
import { todayWib } from "@/lib/date";

type ReviewInput={periodId:string;url:string;date:string;creatorId:string;editorId:string;fresh:boolean;winning:boolean};
export async function saveFreshAdReview(input:ReviewInput):Promise<{ok:boolean;message:string}>{
  const {supabase,profile,team}=await getMe();
  if(profile.role!=="super_admin"&&(profile.role!=="leader"||team?.slug!=="marketing"))return {ok:false,message:"Hanya Leader Marketing atau SPV."};
  const key=workLinkKey(input.url);
  if(!key||input.url.length>1000||key.length>1000||!input.creatorId&&!input.editorId||input.winning&&!input.fresh)return {ok:false,message:"Isi link creative asli, PIC dan status validasi dengan benar."};
  const {data:period,error}=await supabase.from("periods").select("*").eq("id",input.periodId).single<Period>();
  if(error||!period||period.status!=="berjalan"||!usesLinkedKpi(period.start_date))return {ok:false,message:"Periode KPI tidak aktif."};
  const marketing=await supabase.from("teams").select("id").eq("slug","marketing").maybeSingle<{id:string}>();
  const people=(await visibleMembers(supabase,false)).filter(p=>p.team_id===marketing.data?.id&&p.role==="member");
  if(marketing.error||!marketing.data||[input.creatorId,input.editorId].filter(Boolean).some(id=>!people.some(p=>p.id===id)))return {ok:false,message:"PIC harus staff Marketing."};
  // Only actual publication timestamps qualify; never ad first delivery or planned schedule.
  const known=/^(ig|tt|yt):/.test(key)?key.split(":")[1]:null;
  const socialQuery=supabase.from("social_posts").select("post_url,published_at").not("published_at","is",null);
  const calQuery=supabase.from("content_items").select("post_url,published_at").not("published_at","is",null);
  const [exact,calendar]=await Promise.all([
    (known?socialQuery.ilike("post_url",`%${known}%`):socialQuery.eq("post_url",input.url.trim())).limit(100),
    (known?calQuery.ilike("post_url",`%${known}%`):calQuery.eq("post_url",input.url.trim())).limit(100)
  ]);
  if(exact.error||calendar.error)return {ok:false,message:"Tanggal publikasi belum dapat diverifikasi karena sumber sistem gagal dibaca."};
  const observations=[...(exact.data??[]),...(calendar.data??[])].filter(r=>r.published_at&&workLinkKey(r.post_url)===key).map(r=>todayWib(new Date(r.published_at))).sort();
  const observed=observations[0];
  const date=observed??input.date;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date+"T00:00:00Z"))||date>todayWib())return {ok:false,message:"Tanggal publikasi asli harus valid dan tidak boleh di masa depan."};
  const previous=await supabase.from("periods").select("start_date").lt("end_date",period.start_date).order("end_date",{ascending:false}).limit(1).maybeSingle<{start_date:string}>();
  if(previous.error)return {ok:false,message:"Periode sebelumnya belum dapat diverifikasi."};
  if(input.fresh&&(date<(previous.data?.start_date??period.start_date)||date>period.end_date))return {ok:false,message:"Tanggal publikasi asli di luar periode aktif dan satu periode sebelumnya."};
  const prior=await supabase.from("kpi_fresh_ads").select("id,period_id,content_url").eq("content_key",key).eq("period_id",period.id).maybeSingle<{id:string;period_id:string;content_url:string}>();
  if(prior.error)return {ok:false,message:"Penyimpanan validasi winning belum siap."};
  if(input.winning){
    const other=await supabase.from("kpi_fresh_ads").select("id").eq("content_key",key).neq("period_id",period.id).eq("leader_confirmed_fresh",true).eq("leader_marked_winning",true).limit(1).maybeSingle();
    if(other.error)return {ok:false,message:"Riwayat winning belum dapat diverifikasi."};
    if(other.data)return {ok:false,message:"Creative ini sudah dihitung winning pada periode lain."};
  }
  const record={original_published_date:date,date_source:observed?"social":"manual",creator_id:input.creatorId||null,editor_id:input.editorId||null,leader_confirmed_fresh:input.fresh,leader_marked_winning:input.winning};
  const saved=prior.data?await supabase.from("kpi_fresh_ads").update(record).eq("id",prior.data.id):await supabase.from("kpi_fresh_ads").insert({...record,period_id:period.id,content_key:key,content_url:input.url.trim()});
  if(saved.error)return {ok:false,message:"Validasi gagal disimpan. Periksa izin dan schema."};
  revalidatePath("/preview-dashboard/creative-v3");
  revalidatePath("/preview-dashboard/kpi-v3");
  return {ok:true,message:observed?"Tersimpan · tanggal publikasi dari sistem.":"Tersimpan · tanggal publikasi dikonfirmasi Leader."};
}
