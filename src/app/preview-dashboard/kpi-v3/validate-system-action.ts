"use server";
import { getMe } from "@/lib/auth";
import type { KpiIndicator,KpiRealisasi,Period,Profile } from "@/lib/types";
import { loadKpiProposals } from "@/lib/kpi-proposals";
import { isSystemKpi,activeSourceRules } from "@/lib/kpi-source-validation";
type Stored=KpiRealisasi&{updated_at?:string};
type Input={id:string;indicatorId:string;userId:string;periodId:string;version:string};
export async function validateSystemKpi(input:Input):Promise<{data:Stored|null;error:{message:string}|null}>{
 const fail=(message:string)=>({data:null,error:{message}});
 const {supabase,profile}=await getMe();
 if(profile.role==="member")return fail("Hanya atasan yang boleh memvalidasi.");
 const [u,p,i,r]=await Promise.all([
   supabase.from("profiles").select("*").eq("id",input.userId).single<Profile>(),
   supabase.from("periods").select("*").eq("id",input.periodId).single<Period>(),
   supabase.from("kpi_indicators").select("*").eq("id",input.indicatorId).eq("user_id",input.userId).eq("period_id",input.periodId).single<KpiIndicator>(),
   supabase.from("kpi_realisasi").select("*").eq("id",input.id).eq("indicator_id",input.indicatorId).eq("user_id",input.userId).eq("updated_at",input.version).eq("status","diajukan").single<Stored>()
 ]);
 if(u.error||p.error||i.error||r.error||!u.data||!p.data||!i.data||!r.data||p.data.status!=="berjalan"||!activeSourceRules(p.data)||!isSystemKpi(i.data,u.data.role))return fail("Pengajuan sudah berubah atau tidak dapat divalidasi.");
 if(profile.role!=="super_admin"&&(profile.id===u.data.id||profile.team_id===null||profile.team_id!==u.data.team_id))return fail("Tidak memiliki akses validasi.");
 const all=await supabase.from("kpi_indicators").select("*").eq("user_id",u.data.id).eq("period_id",p.data.id).returns<KpiIndicator[]>();
 if(all.error)return fail("Indikator sumber belum tersedia.");
 const {usulan}=await loadKpiProposals(supabase,u.data,p.data,all.data??[],false);
 const current=usulan[i.data.id]?.nilai;
 if(current===undefined||!Number.isFinite(current)||Math.abs(current-Number(r.data.nilai))>=0.005)return fail("Nilai sumber terbaru berbeda atau belum tersedia. Tolak pengajuan lama dan ajukan kembali.");
 const saved=await supabase.from("kpi_realisasi").update({status:"valid",catatan_validasi:""}).eq("id",input.id).eq("indicator_id",input.indicatorId).eq("user_id",input.userId).eq("status","diajukan").eq("updated_at",input.version).select().single<Stored>();
 return saved.error||!saved.data?fail("Validasi gagal; muat ulang data."): {data:saved.data,error:null};
}
