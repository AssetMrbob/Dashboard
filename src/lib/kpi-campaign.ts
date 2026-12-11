import type { KpiIndicator, Period, Profile } from "@/lib/types";
import type { Usulan } from "@/lib/kpi-otomatis";
import { usesLinkedKpi } from "@/lib/linked-kpi-rules";
export type KpiCampaign={id:string;period_id:string;title:string;creator_id:string|null;approved:boolean;executed:boolean;cross_division:boolean};
export function isCampaignKpi(name:string){return /creative campaign lolos approval|ide kreatif tim|ide campaign lintas divisi dieksekusi/i.test(name);}
export function campaignProposal(i:Pick<KpiIndicator,"name">,user:Pick<Profile,"id"|"role">,period:Period,rows:KpiCampaign[]|null):Usulan|null{
 if(!usesLinkedKpi(period.start_date)||period.status==="arsip"||!rows||!isCampaignKpi(i.name))return null;
 const scope=rows.filter(r=>r.period_id===period.id);
 if(!scope.length)return null;
 if(/creative campaign lolos approval/i.test(i.name))return {nilai:scope.filter(r=>r.creator_id===user.id&&r.approved).length,info:"Campaign yang dicatat dan di-ACC Leader Sosmed, sesuai PIC."};
 if(/ide kreatif tim/i.test(i.name)){
   const ideas=scope.length,executed=scope.filter(r=>r.approved&&r.executed).length;
   return {nilai:executed?ideas:Math.min(1,ideas),info:`${ideas} ide, ${executed} dieksekusi. Target 2 ide dan minimal 1 eksekusi.`};
 }
 return {nilai:scope.filter(r=>r.approved&&r.executed&&r.cross_division).length,info:"Campaign lintas divisi dieksekusi, bersumber dari catatan Dewi."};
}
