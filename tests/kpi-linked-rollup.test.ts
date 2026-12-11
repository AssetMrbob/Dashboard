import { describe, expect, it } from "vitest";
import { linkedRollup, linkedRollupKind } from "@/lib/kpi-linked-rollup";
import type { KpiIndicator,KpiRealisasi,Profile } from "@/lib/types";
const person=(id:string,role:Profile["role"],team_id:string|null):Profile=>({id,role,team_id,active:true,nickname:id,full_name:id,email:"",job_title:"",avatar_url:null,fills_daily:true});
const staff=person("staff","member","marketing"),other=person("other","member","social"),leader=person("leader","leader","marketing"),spv=person("spv","super_admin",null);
const ind=(id:string,user_id:string,name:string,target=100):KpiIndicator=>({id,user_id,name,target,weight:100,source:"otomatis",unit:"%",direction:"max",rule:"",sort_order:1,period_id:"p"});
const val=(i:KpiIndicator,n:number,status:KpiRealisasi["status"]="valid"):KpiRealisasi=>({id:i.id,indicator_id:i.id,user_id:i.user_id,nilai:n,status,bukti_url:null,catatan:"",catatan_validasi:"",divalidasi_at:null});
describe("Linked KPI hierarchy",()=>{
  it("copies only a single validated lead source in the leader's own team",()=>{
    const a=ind("a",staff.id,"Lead campaign ≥200",200),b=ind("b",other.id,"Lead campaign ≥200",200);
    const data={people:[staff,other,leader,spv],indicators:[a,b],realisasi:[val(a,240),val(b,900)]};
    expect(linkedRollupKind("Lead campaign ≥200 per periode","leader")).toBe("lead");
    expect(linkedRollup("lead",leader,data)?.nilai).toBe(240);
    expect(linkedRollup("lead",leader,{...data,realisasi:[val(a,240,"diajukan")]})).toBeNull();
  });
  it("averages member and leader KPI score excluding SPV",()=>{
    const a=ind("a",staff.id,"A"),b=ind("b",other.id,"B"),c=ind("c",leader.id,"C"),d=ind("d",spv.id,"D");
    const data={people:[staff,other,leader,spv],indicators:[a,b,c,d],realisasi:[val(a,90),val(b,80),val(c,100),val(d,0)]};
    expect(linkedRollup("department",spv,data)?.nilai).toBe(90);
    expect(linkedRollup("department",spv,{...data,realisasi:[val(a,90)]})).toBeNull();
  });
  it("computes equal staff-weighted production achievement, not count pooling",()=>{
    const a=ind("a",staff.id,"Naskah dealdone",10),b=ind("b",other.id,"Video dealdone",20);
    expect(linkedRollup("production",spv,{people:[staff,other,leader,spv],indicators:[a,b],realisasi:[val(a,10),val(b,10)]})?.nilai).toBe(75);
  });
  it("does not report unknown ready count as zero",()=>{
    const data={people:[staff,leader],indicators:[],realisasi:[]};
    expect(linkedRollup("ready",leader,data)).toBeNull();
    expect(linkedRollup("ready",leader,{...data,readyCount:0})?.nilai).toBe(0);
  });
});
