import { describe,it,expect } from "vitest";
import { prepareTargetItems,targetFingerprint,type TargetDraft } from "@/lib/kpi-target-operational";
import { effectiveFollowerTarget } from "@/lib/follower-target-yoy";
import type { KpiIndicator } from "@/lib/types";
const original:KpiIndicator[]=[
  {id:"a",user_id:"u",period_id:"p",sort_order:1,name:"Pertumbuhan follower Instagram",weight:40,target:100,unit:"angka",direction:"max",source:"otomatis",rule:""},
  {id:"b",user_id:"u",period_id:"p",sort_order:2,name:"Konten",weight:60,target:20,unit:"angka",direction:"max",source:"manual",rule:""}
];
const drafts=():TargetDraft[]=>original.map(r=>({...r,key:r.id}));
describe("KPI target operational payload",()=>{
  it("preserves stored manual target instead of derived YoY target",()=>{
    const effective=effectiveFollowerTarget(original[0],{start:"2025-12-01",end:"2025-12-31",net:200,target:220});
    expect(effective.target).toBe(220);
    const rows=drafts();
    rows[1].target=25;
    const result=prepareTargetItems(rows,original,[]);
    expect(result.items?.[0].target).toBe(100);
    expect(result.items?.[1].target).toBe(25);
    expect(result.items?.[0]).not.toHaveProperty("user_id");
    expect(result.items?.[0]).not.toHaveProperty("key");
  });
  it("omits existing IDs when copying a previous period",()=>{
    const result=prepareTargetItems(drafts().map((r,i)=>({...r,key:"copy-"+i})),[],[]);
    expect(result.items).toHaveLength(2);
    expect(result.items?.every(r=>!("id" in r))).toBe(true);
  });
  it("requires exactly 100 percent in hundredths",()=>{
    expect(prepareTargetItems(drafts().map((r,i)=>({...r,weight:i?66.67:33.33})),original,[]).items).toHaveLength(2);
    expect(prepareTargetItems(drafts().map(r=>({...r,weight:40})),original,[]).error).toBeTruthy();
  });
  it("rejects invalid numeric values, precision and duplicate names",()=>{
    for(const target of [NaN,Infinity,-1,1.001]){
      expect(prepareTargetItems(drafts().map(r=>({...r,target})),original,[]).error).toBeTruthy();
    }
    expect(prepareTargetItems(drafts().map(r=>({...r,name:"Same"})),original,[]).error).toBeTruthy();
  });
  it("allows editing indicators that have realizations but blocks deleting them",()=>{
    const edited=prepareTargetItems(drafts().map(r=>({...r,target:r.key==="a"?101:r.target})),original,["a"]);
    expect(edited.error).toBeUndefined();
    expect(edited.items?.find(r=>r.id==="a")?.target).toBe(101);
    expect(prepareTargetItems([{...drafts()[1],weight:100}],original,["a"]).error).toBeTruthy();
    expect(prepareTargetItems(drafts().map(r=>({...r,target:r.key==="b"?25:r.target})),original,["a"]).items).toHaveLength(2);
  });
  it("lets a new indicator be added by rebalancing weights of indicators with realizations",()=>{
    const rows:TargetDraft[]=[{...drafts()[0],weight:30},{...drafts()[1],weight:50},{...drafts()[1],key:"new",name:"Baru",weight:20}];
    const res=prepareTargetItems(rows,original,["a","b"]);
    expect(res.error).toBeUndefined();
    expect(res.items).toHaveLength(3);
  });
  it("fingerprint is order-independent but detects target changes",()=>{
    expect(targetFingerprint([...original].reverse())).toBe(targetFingerprint(original));
    const changed = original.map(r => ({ ...r, target: r.target + 1 }));
    expect(targetFingerprint(changed)).not.toBe(targetFingerprint(original));
  });
});
