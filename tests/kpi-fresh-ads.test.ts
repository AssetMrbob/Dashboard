import { describe, expect, it } from "vitest";
import { freshAdProposal,type FreshAdReview } from "@/lib/kpi-fresh-ads";
import type { Period } from "@/lib/types";
const period:Period={id:"p",start_date:"2026-12-08",end_date:"2027-01-04",status:"berjalan"};
const a:FreshAdReview={id:"1",period_id:"p",content_key:"ig:A",content_url:"https://instagram.com/p/A",original_published_date:"2026-12-09",date_source:"social",creator_id:"reni",editor_id:"amar",leader_confirmed_fresh:true,leader_marked_winning:true};
const i={name:"Winning content marketing (iklan)"};
describe("Fresh ads KPI proposal",()=>{
  it("shares one winning creative across credited team members, leader and supervisor",()=>{
    for(const u of [{id:"reni",role:"member"},{id:"amar",role:"member"},{id:"leader",role:"leader"},{id:"spv",role:"super_admin"}] as const)expect(freshAdProposal(i,u,period,[a,{...a,id:"duplicate"}],period.start_date,new Map([[a.content_key,1.1]]))?.nilai).toBe(1);
  });
  it("excludes previous period, old publication, unapproved and uncredited creative",()=>{
    const u={id:"reni",role:"member" as const};
    expect(freshAdProposal(i,u,period,[{...a,period_id:"old"}])).toBeNull();
    expect(freshAdProposal(i,u,period,[{...a,original_published_date:"2026-12-01"}],period.start_date,new Map([[a.content_key,1.1]]))?.nilai).toBe(0);
    expect(freshAdProposal(i,u,period,[{...a,leader_marked_winning:false}])?.nilai).toBe(0);
    expect(freshAdProposal(i,u,period,[{...a,creator_id:"other"}])?.nilai).toBe(0);
  });
  it("leaves archived data and no review unavailable",()=>{
    expect(freshAdProposal(i,{id:"leader",role:"leader"},{...period,status:"arsip"},[a])).toBeNull();
    expect(freshAdProposal(i,{id:"leader",role:"leader"},period,[])).toBeNull();
  });
});

it("accepts prior-period publication once, requires measured CTR >1 for staff only",()=>{
  const old={...a,original_published_date:"2026-11-20"};
  const staff={id:"reni",role:"member" as const};
  expect(freshAdProposal(i,staff,period,[old],"2026-11-10",new Map([[a.content_key,1.01]]))?.nilai).toBe(1);
  expect(freshAdProposal(i,staff,period,[old],"2026-11-10",new Map([[a.content_key,1]]))?.nilai).toBe(0);
  expect(freshAdProposal(i,staff,period,[old],"2026-11-10")).toBeNull();
  expect(freshAdProposal(i,{id:"leader",role:"leader"},period,[old],"2026-11-10")?.nilai).toBe(1);
});
