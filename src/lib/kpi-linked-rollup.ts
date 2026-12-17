import type { KpiIndicator, KpiRealisasi, Profile } from "@/lib/types";
import { skorIndikator, skorKpi } from "@/lib/skor";
import { meanScore } from "@/lib/linked-kpi-rules";
import type { Usulan } from "@/lib/kpi-otomatis";
import type { Bukti } from "@/lib/kpi-bukti";

export function linkedRollupKind(name:string, role:Profile["role"]): "lead" | "event" | "department" | "production" | "ready" | "script" | null {
  if (role==="leader" && /lead campaign/i.test(name)) return "lead";
  if (role==="leader" && /konten iklan siap upload/i.test(name)) return "ready";
  if (role==="leader" && /naskah konten marketing/i.test(name)) return "script";
  if (role==="super_admin" && /event marketing terlaksana/i.test(name)) return "event";
  if (role==="super_admin" && /rata-rata kpi seluruh divisi/i.test(name)) return "department";
  if (role==="super_admin" && /pemenuhan target produksi konten/i.test(name)) return "production";
  return null;
}

const production = (i:KpiIndicator) => /dealdone/i.test(i.name) && Number(i.target)>0;
type RollupData={people:Profile[];indicators:KpiIndicator[];realisasi:KpiRealisasi[];readyCount?:number|null;readyBukti?:Bukti[]};

export function linkedRollup(kind:NonNullable<ReturnType<typeof linkedRollupKind>>, owner:Profile, data:RollupData):Usulan|null {
  // Scope is based on database IDs and role, not display names.
  const people=data.people.filter(p=>p.active&&p.id!==owner.id&&p.role!=="super_admin"&&
    (owner.role==="super_admin" || (owner.role==="leader" && owner.team_id!==null && p.team_id===owner.team_id && p.role==="member")));
  const peopleIds=new Set(people.map(p=>p.id));
  const inds=data.indicators.filter(i=>peopleIds.has(i.user_id));
  const valid=new Map(data.realisasi.filter(r=>r.status==="valid"&&r.nilai!=null&&Number.isFinite(Number(r.nilai))).map(r=>[r.indicator_id,r]));
  const value=(i:KpiIndicator)=>{const row=valid.get(i.id);return row && row.user_id===i.user_id ? Number(row.nilai):null;};
  // Bukti Linked KPI: indikator sumber per orang, masing-masing membuka KPI pemiliknya.
  const sumber=(rows:KpiIndicator[]):Bukti[]=>rows.map(i=>{
    const n=value(i),p=people.find(x=>x.id===i.user_id);
    return {judul:`${p?.nickname??"Anggota"} · ${i.name}`,url:`/preview-dashboard/kpi-v3?u=${i.user_id}&p=${i.period_id}`,ket:n===null?"Belum tervalidasi":`Realisasi ${n}${i.unit==="%"?"%":""} dari target ${Number(i.target)}${i.unit==="%"?"%":""}`,dihitung:n!==null};
  });
  if(kind==="ready") return data.readyCount==null?null:{bukti:data.readyBukti,nilai:data.readyCount,info:"Video iklan To-do 100% dengan link; duplikat harus diverifikasi atasan, tanpa menghitung naskah."};
  if(kind==="script"){
    const scripts=inds.filter(i=>/naskah (iklan|youtube) dealdone/i.test(i.name)&&Number(i.target)>0&&i.unit==="angka");
    if(!scripts.length||scripts.some(i=>value(i)===null))return null;
    const actual=scripts.reduce((n,i)=>n+value(i)!,0),target=scripts.reduce((n,i)=>n+Number(i.target),0);
    return {bukti:sumber(scripts),nilai:Math.round(actual/target*1000)/10,info:`${actual}/${target} naskah Marketing dari KPI produksi tervalidasi`};
  }
  if(kind==="lead"||kind==="event"){
    const candidates=inds.filter(i=>kind==="lead" ? /lead campaign/i.test(i.name) : /event\/campaign marketing dieksekusi/i.test(i.name)&&people.some(p=>p.id===i.user_id&&p.role==="leader"));
    // A duplicate source is ambiguous, never silently summed.
    if(candidates.length!==1)return null;
    const n=value(candidates[0]);if(n===null)return null;
    const source=people.find(p=>p.id===candidates[0].user_id);
    return {nilai:n,bukti:sumber(candidates),info:`Linked KPI · ${source?.nickname??"sumber"} · ${candidates[0].name} · realisasi tervalidasi`};
  }
  const staff=people.filter(p=>kind==="department"||p.role==="member");
  const eligible=staff.map(p=>({p,rows:inds.filter(i=>i.user_id===p.id&&(kind==="department"||production(i)))})).filter(x=>x.rows.length);
  const scores=eligible.map(({rows})=>{
    if(kind==="department"){
      if(!rows.some(i=>Number(i.weight)>0&&value(i)!==null)||rows.some(i=>Number(i.weight)>0&&value(i)===null))return null;
      return skorKpi(rows.map(i=>({weight:Number(i.weight),target:Number(i.target),direction:i.direction,realisasi:value(i)})));
    }
    return meanScore(rows.map(i=>skorIndikator({weight:Number(i.weight),target:Number(i.target),direction:i.direction,realisasi:value(i)})));
  });
  const n=meanScore(scores);
  return n===null?null:{nilai:n,bukti:sumber(eligible.flatMap(x=>x.rows)),info:kind==="department"?`Rata-rata skor KPI tervalidasi ${eligible.length} staff & leader (tanpa SPV)`:`Rata-rata pencapaian produksi ${eligible.length} staff; masing-masing staff berbobot sama`};
}
