import type { KpiIndicator } from "@/lib/types";

export type TargetDraft = Omit<KpiIndicator,"id"|"user_id"|"period_id"> & {key:string};
export type TargetItem = Omit<TargetDraft,"key"> & {id?:string};

export function targetFields(r: Omit<TargetDraft,"key">) {
  return {name:r.name.trim(),weight:Number(r.weight),target:Number(r.target),unit:r.unit,direction:r.direction,source:r.source,rule:r.rule};
}
export function targetFingerprint(rows: KpiIndicator[]) {
  return JSON.stringify([...rows].sort((a,b)=>a.id.localeCompare(b.id)).map(r=>[r.id,r.sort_order,...Object.values(targetFields(r))]));
}
export function prepareTargetItems(rows: TargetDraft[], original: KpiIndicator[], linked: string[]): {items:TargetItem[];error?:never}|{error:string;items?:never} {
  const ids=new Set(original.map(r=>r.id));
  if(new Set(rows.map(r=>r.key)).size!==rows.length) return {error:"Indikator duplikat."};
  const validNumber=(v:number,max:number)=>Number.isFinite(v)&&v>=0&&v<=max&&Math.abs(v*100-Math.round(v*100))<0.0001;
  if(rows.some(r=>!validNumber(r.weight,100)||!validNumber(r.target,999999999999.99))) return {error:"Bobot dan target harus valid, nonnegatif, maksimal dua desimal."};
  if(rows.reduce((s,r)=>s+Math.round(r.weight*100),0)!==10000) return {error:"Total bobot harus 100%."};
  const items=rows.map((r,i)=>({...targetFields(r),sort_order:i+1,...(ids.has(r.key)?{id:r.key}:{})}));
  if(items.some(r=>!r.name||r.name.length>300||r.rule.length>2000||r.unit.length>20||!["max","min"].includes(r.direction)||!["manual","otomatis","semi_otomatis","dikosongkan"].includes(r.source))) return {error:"Periksa nama, aturan, satuan, arah dan sumber indikator."};
  if(new Set(items.map(r=>r.name.toLocaleLowerCase())).size!==items.length) return {error:"Ada nama indikator yang dobel."};
  for(const id of linked) {
    const old=original.find(r=>r.id===id), next=items.find(r=>r.id===id);
    if(!old||!next||JSON.stringify(targetFields(old))!==JSON.stringify(targetFields(next))) return {error:"Indikator yang memiliki realisasi tidak boleh diubah atau dihapus dalam mode operasional ini."};
  }
  return {items};
}
